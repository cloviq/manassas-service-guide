use crate::{api::ApiError, auth::User};
use axum::{
    Extension, Json, Router,
    extract::{DefaultBodyLimit, Path, Query, State},
    http::StatusCode,
    routing::{delete, get, patch, post},
};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgPool, Postgres, Transaction};
use std::{
    collections::{BTreeMap, HashSet},
    sync::LazyLock,
};
use uuid::Uuid;

#[derive(Serialize, FromRow)]
struct Topic {
    slug: String,
    title: String,
    question: String,
    post_count: i64,
}

#[derive(Serialize, FromRow)]
struct Post {
    id: i32,
    alias: String,
    body: String,
    created_at: String,
    passage: Option<String>,
    quote: Option<String>,
    parent_id: Option<i32>,
    deleted: bool,
    resolved: bool,
}

#[derive(Serialize)]
struct Page {
    posts: Vec<Post>,
    parents: Vec<Post>,
    next_before: Option<i32>,
}

#[derive(Deserialize)]
struct Cursor {
    quote: Option<String>,
    passage: Option<String>,
    before: Option<i32>,
}

#[derive(Serialize)]
struct Profile {
    id: Uuid,
    alias: Option<String>,
    can_moderate: bool,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct NewPost {
    profile_id: Uuid,
    alias: Option<String>,
    body: String,
    request_id: Uuid,
    passage: Option<String>,
    quote: Option<String>,
    parent_id: Option<i32>,
}

type Passages = BTreeMap<String, BTreeMap<String, String>>;
static PASSAGES: LazyLock<Passages> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../catalog/meeting-passages.json"))
        .expect("valid meeting passages")
});

const FIELDS: &str = "p.id, CASE WHEN p.body IS NULL THEN '' ELSE a.alias END AS alias,
    coalesce(p.body, '') AS body, p.passage, p.quote, p.parent_id, p.resolved, p.body IS NULL AS deleted,
    to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at";

fn missing_topic() -> ApiError {
    ApiError(StatusCode::NOT_FOUND, "Discussion not found.")
}

async fn topics(State(pool): State<PgPool>) -> Result<Json<Vec<Topic>>, ApiError> {
    let topics = sqlx::query_as(
        "SELECT t.slug, t.title, t.question, count(p.id) AS post_count
         FROM forum_topics t LEFT JOIN forum_posts p ON p.topic=t.slug AND p.body IS NOT NULL
         GROUP BY t.slug ORDER BY t.position",
    )
    .fetch_all(&pool)
    .await?;
    Ok(Json(topics))
}

async fn posts(
    State(pool): State<PgPool>,
    Path(slug): Path<String>,
    Query(cursor): Query<Cursor>,
) -> Result<Json<Page>, ApiError> {
    let exists: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM forum_topics WHERE slug=$1)")
            .bind(&slug)
            .fetch_one(&pool)
            .await?;
    if !exists {
        return Err(missing_topic());
    }
    if let Some(key) = cursor.passage.as_deref() {
        if key != "general"
            && !PASSAGES
                .get(&slug)
                .is_some_and(|sections| sections.contains_key(key))
        {
            return Err(ApiError(
                StatusCode::BAD_REQUEST,
                "Unknown document section.",
            ));
        }
    }
    if let Some(quote) = &cursor.quote {
        if cursor.passage.as_deref().is_none_or(|key| key == "general")
            || !(1..=500).contains(&quote.chars().count())
            || quote.trim().is_empty()
        {
            return Err(ApiError(
                StatusCode::BAD_REQUEST,
                "Select a quotation within a document section.",
            ));
        }
    }
    const PAGE_SIZE: usize = 25;
    let mut tx = pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        .execute(&mut *tx)
        .await?;
    let mut posts: Vec<Post> = sqlx::query_as(&format!(
        "SELECT {FIELDS} FROM forum_posts p LEFT JOIN forum_profiles a ON a.user_id=p.author_id
         WHERE p.topic=$1 AND ($2::int IS NULL OR p.id < $2)
           AND ($3::text IS NULL OR coalesce(p.passage,'general')=$3)
           AND ($4::text IS NULL OR p.quote=$4)
           AND (p.body IS NOT NULL OR EXISTS
             (SELECT 1 FROM forum_posts r WHERE r.parent_id=p.id AND r.body IS NOT NULL))
         ORDER BY p.id DESC LIMIT $5"
    ))
    .bind(&slug)
    .bind(cursor.before)
    .bind(cursor.passage)
    .bind(cursor.quote)
    .bind((PAGE_SIZE + 1) as i64)
    .fetch_all(&mut *tx)
    .await?;
    let next_before = if posts.len() > PAGE_SIZE {
        posts.truncate(PAGE_SIZE);
        posts.last().map(|post| post.id)
    } else {
        None
    };

    // A reply can arrive many pages after its root. Include off-page roots separately
    // so the cursor still tracks exactly the posts in this page.
    let ids: HashSet<_> = posts.iter().map(|p| p.id).collect();
    let missing: Vec<_> = posts
        .iter()
        .filter_map(|p| p.parent_id)
        .filter(|id| !ids.contains(id))
        .collect();
    let parents = if missing.is_empty() {
        Vec::new()
    } else {
        sqlx::query_as(&format!(
            "SELECT {FIELDS} FROM forum_posts p
             LEFT JOIN forum_profiles a ON a.user_id=p.author_id
             WHERE p.topic=$1 AND p.id=ANY($2) ORDER BY p.id DESC"
        ))
        .bind(slug)
        .bind(missing)
        .fetch_all(&mut *tx)
        .await?
    };
    tx.commit().await?;
    Ok(Json(Page {
        posts,
        parents,
        next_before,
    }))
}

#[derive(Serialize)]
struct SectionCounts {
    counts: BTreeMap<String, i64>,
    quotes: BTreeMap<String, Vec<String>>,
}

async fn passage_counts(
    State(pool): State<PgPool>,
    Path(topic): Path<String>,
) -> Result<Json<SectionCounts>, ApiError> {
    let sections = PASSAGES.get(&topic).ok_or_else(missing_topic)?;
    let mut counts: BTreeMap<_, _> = sections.keys().cloned().map(|key| (key, 0)).collect();
    counts.insert("general".into(), 0);
    let mut quotes: BTreeMap<_, _> = counts
        .keys()
        .cloned()
        .map(|key| (key, Vec::new()))
        .collect();
    let active: Vec<(String, i64, Vec<String>)> = sqlx::query_as(
        "WITH visible AS (
            SELECT coalesce(passage,'general') AS section, quote, parent_id, id FROM forum_posts
            WHERE topic=$1 AND body IS NOT NULL
         ), totals AS (
            SELECT section, count(*) AS amount FROM visible GROUP BY section
         ), distinct_quotes AS (
            SELECT section, quote, max(id) AS latest FROM visible
            WHERE parent_id IS NULL AND quote IS NOT NULL GROUP BY section, quote
         )
         SELECT totals.section, amount, ARRAY(
            SELECT quote FROM distinct_quotes q WHERE q.section=totals.section
            ORDER BY latest DESC LIMIT 30
         )
         FROM totals",
    )
    .bind(topic)
    .fetch_all(&pool)
    .await?;
    for (section, amount, excerpts) in active {
        counts.insert(section.clone(), amount);
        quotes.insert(section, excerpts);
    }
    Ok(Json(SectionCounts { counts, quotes }))
}

async fn profile(
    State(pool): State<PgPool>,
    Extension(user): Extension<User>,
) -> Result<Json<Profile>, ApiError> {
    let alias = sqlx::query_scalar("SELECT alias FROM forum_profiles WHERE user_id=$1")
        .bind(user.id)
        .fetch_optional(&pool)
        .await?;
    Ok(Json(Profile {
        id: user.id,
        alias,
        can_moderate: user.role == "admin",
    }))
}

fn validate_alias(raw: &str, username: &str) -> Result<(), ApiError> {
    if !(2..=32).contains(&raw.len())
        || !raw
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, ' ' | '-' | '_'))
        || !raw.chars().any(|c| c.is_ascii_alphabetic())
    {
        return Err(ApiError(
            StatusCode::BAD_REQUEST,
            "Use 2–32 letters, numbers, spaces, dashes, or underscores for your public name.",
        ));
    }
    if raw.eq_ignore_ascii_case(username) {
        return Err(ApiError(
            StatusCode::BAD_REQUEST,
            "Choose a public name different from your sign-in name.",
        ));
    }
    Ok(())
}

#[derive(FromRow)]
struct Previous {
    id: i32,
    topic: String,
    body: Option<String>,
    parent_id: Option<i32>,
    passage: Option<String>,
    quote: Option<String>,
}

type Anchor = (Option<String>, Option<String>);

async fn anchor_for_post(
    tx: &mut Transaction<'_, Postgres>,
    topic: &str,
    input: &NewPost,
    previous: Option<&Previous>,
) -> Result<Anchor, ApiError> {
    let passage = input.passage.as_deref().filter(|s| *s != "general");
    let quote = input.quote.as_deref().map(str::trim);
    if let Some(parent_id) = input.parent_id {
        if !PASSAGES.contains_key(topic) {
            return Err(ApiError(
                StatusCode::BAD_REQUEST,
                "Replies belong to a meeting discussion.",
            ));
        }
        let parent: Option<(Option<String>, Option<String>, bool, bool)> = sqlx::query_as(
            "SELECT passage, quote, body IS NULL, resolved FROM forum_posts
             WHERE id=$1 AND topic=$2 AND parent_id IS NULL FOR SHARE",
        )
        .bind(parent_id)
        .bind(topic)
        .fetch_optional(&mut **tx)
        .await?;
        let (root_passage, root_quote, removed, resolved) =
            parent.ok_or(ApiError(StatusCode::NOT_FOUND, "Comment not found."))?;
        let replay = previous.is_some_and(|p| p.parent_id == Some(parent_id));
        if !replay && (removed || resolved) {
            let message = if removed {
                "This comment was removed."
            } else {
                "Reopen this thread before replying."
            };
            return Err(ApiError(StatusCode::CONFLICT, message));
        }
        if (input.passage.is_some() && passage != root_passage.as_deref())
            || (quote.is_some() && quote != root_quote.as_deref())
        {
            return Err(ApiError(
                StatusCode::BAD_REQUEST,
                "Replies must use the original comment's passage.",
            ));
        }
        return Ok((root_passage, root_quote));
    }
    let source = passage
        .map(|key| {
            PASSAGES
                .get(topic)
                .and_then(|sections| sections.get(key))
                .ok_or(ApiError(
                    StatusCode::BAD_REQUEST,
                    "Unknown document section.",
                ))
        })
        .transpose()?;
    if let Some(text) = quote {
        if !(1..=500).contains(&text.chars().count()) || !source.is_some_and(|s| s.contains(text)) {
            return Err(ApiError(
                StatusCode::BAD_REQUEST,
                "Select up to 500 characters from this document section.",
            ));
        }
    }
    Ok((passage.map(str::to_owned), quote.map(str::to_owned)))
}

async fn publish(
    State(pool): State<PgPool>,
    Extension(user): Extension<User>,
    Path(topic): Path<String>,
    Json(input): Json<NewPost>,
) -> Result<(StatusCode, Json<Post>), ApiError> {
    if input.profile_id != user.id {
        return Err(ApiError(
            StatusCode::UNAUTHORIZED,
            "Sign in again to continue this draft.",
        ));
    }
    let body = input.body.trim();
    if !(1..=2000).contains(&body.chars().count())
        || body
            .chars()
            .any(|c| c.is_control() && !matches!(c, '\n' | '\r' | '\t'))
    {
        return Err(ApiError(
            StatusCode::BAD_REQUEST,
            "Enter a message of up to 2,000 characters.",
        ));
    }
    let mut tx = pool.begin().await?;
    let exists: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM forum_topics WHERE slug=$1)")
            .bind(&topic)
            .fetch_one(&mut *tx)
            .await?;
    if !exists {
        return Err(missing_topic());
    }
    // Serialize submissions from the same account, including the initial public name choice.
    sqlx::query("SELECT id FROM users WHERE id=$1 FOR UPDATE")
        .bind(user.id)
        .fetch_one(&mut *tx)
        .await?;
    let current: Option<String> =
        sqlx::query_scalar("SELECT alias FROM forum_profiles WHERE user_id=$1")
            .bind(user.id)
            .fetch_optional(&mut *tx)
            .await?;
    let supplied = input.alias.as_deref().map(str::trim);
    match current {
        Some(alias) => {
            if supplied.is_some_and(|name| name != alias) {
                return Err(ApiError(
                    StatusCode::CONFLICT,
                    "Use the public name already on your account.",
                ));
            }
        }
        None => {
            let alias = supplied.unwrap_or_default();
            validate_alias(alias, &user.username)?;
            let claimed = sqlx::query(
                "INSERT INTO forum_profiles(user_id,alias) VALUES($1,$2) ON CONFLICT DO NOTHING",
            )
            .bind(user.id)
            .bind(alias)
            .execute(&mut *tx)
            .await?
            .rows_affected();
            if claimed == 0 {
                return Err(ApiError(
                    StatusCode::CONFLICT,
                    "That public name is taken. Choose another.",
                ));
            }
        }
    };
    let previous: Option<Previous> = sqlx::query_as(
        "SELECT id,topic,body,parent_id,passage,quote FROM forum_posts WHERE author_id=$1 AND request_id=$2",
    )
    .bind(user.id)
    .bind(input.request_id)
    .fetch_optional(&mut *tx)
    .await?;
    let (passage, quote) = anchor_for_post(&mut tx, &topic, &input, previous.as_ref()).await?;
    let (id, status) = if let Some(existing) = previous {
        if existing.topic != topic
            || existing.body.as_deref() != Some(body)
            || existing.passage != passage
            || existing.quote != quote
            || existing.parent_id != input.parent_id
        {
            return Err(ApiError(
                StatusCode::CONFLICT,
                "This submission has already been processed.",
            ));
        }
        (existing.id, StatusCode::OK)
    } else {
        let recent: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM forum_posts
             WHERE author_id=$1 AND created_at>now()-interval '5 minutes'",
        )
        .bind(user.id)
        .fetch_one(&mut *tx)
        .await?;
        if recent >= 20 {
            return Err(ApiError(
                StatusCode::TOO_MANY_REQUESTS,
                "Please wait a few minutes before posting again.",
            ));
        }
        let id: i32 = sqlx::query_scalar(
            "INSERT INTO forum_posts(topic,author_id,request_id,body,passage,quote,parent_id)
             VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
        )
        .bind(&topic)
        .bind(user.id)
        .bind(input.request_id)
        .bind(body)
        .bind(passage)
        .bind(quote)
        .bind(input.parent_id)
        .fetch_one(&mut *tx)
        .await?;
        (id, StatusCode::CREATED)
    };
    let posted: Post = sqlx::query_as(&format!(
        "SELECT {FIELDS} FROM forum_posts p JOIN forum_profiles a ON a.user_id=p.author_id WHERE p.id=$1"
    )).bind(id).fetch_one(&mut *tx).await?;
    tx.commit().await?;
    Ok((status, Json(posted)))
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Resolution {
    resolved: bool,
}

async fn resolve(
    State(pool): State<PgPool>,
    Extension(user): Extension<User>,
    Path(id): Path<i32>,
    Json(change): Json<Resolution>,
) -> Result<Json<Resolution>, ApiError> {
    let meetings: Vec<&str> = PASSAGES.keys().map(String::as_str).collect();
    let updated = sqlx::query(
        "UPDATE forum_posts SET resolved=$1
        WHERE id=$2 AND body IS NOT NULL AND parent_id IS NULL AND topic=ANY($3)
          AND (author_id=$4 OR $5)",
    )
    .bind(change.resolved)
    .bind(id)
    .bind(meetings)
    .bind(user.id)
    .bind(user.role == "admin")
    .execute(&pool)
    .await?
    .rows_affected();
    if updated == 0 {
        return Err(ApiError(StatusCode::NOT_FOUND, "Comment not found."));
    }
    Ok(Json(change))
}

async fn remove(
    State(pool): State<PgPool>,
    Extension(user): Extension<User>,
    Path(id): Path<i32>,
) -> Result<StatusCode, ApiError> {
    let deleted = sqlx::query(
        "UPDATE forum_posts SET body=NULL
         WHERE id=$1 AND body IS NOT NULL AND (author_id=$2 OR $3)",
    )
    .bind(id)
    .bind(user.id)
    .bind(user.role == "admin")
    .execute(&pool)
    .await?
    .rows_affected();
    if deleted == 0 {
        return Err(ApiError(StatusCode::NOT_FOUND, "Post not found."));
    }
    Ok(StatusCode::NO_CONTENT)
}

pub(crate) fn public_routes() -> Router<PgPool> {
    Router::new()
        .route("/api/forum/topics", get(topics))
        .route("/api/forum/topics/{slug}/passages", get(passage_counts))
        .route("/api/forum/topics/{slug}/posts", get(posts))
}

pub(crate) fn member_routes(pool: PgPool) -> Router {
    Router::new()
        .route("/api/forum/profile", get(profile))
        .route("/api/forum/topics/{slug}/posts", post(publish))
        .route("/api/forum/posts/{id}", delete(remove))
        .route("/api/forum/posts/{id}/resolution", patch(resolve))
        .layer(DefaultBodyLimit::max(16384))
        .with_state(pool)
}
