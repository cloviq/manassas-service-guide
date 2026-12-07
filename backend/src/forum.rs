use crate::{api::ApiError, auth::User};
use axum::{
    Extension, Json, Router,
    extract::{DefaultBodyLimit, Path, Query, State},
    http::StatusCode,
    routing::{delete, get, post},
};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgPool};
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
}

#[derive(Serialize)]
struct Page {
    posts: Vec<Post>,
    next_before: Option<i32>,
}

#[derive(Deserialize)]
struct Cursor {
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
}

const FIELDS: &str = "p.id, a.alias, p.body,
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
    const PAGE_SIZE: usize = 25;
    let mut posts: Vec<Post> = sqlx::query_as(&format!(
        "SELECT {FIELDS} FROM forum_posts p JOIN forum_profiles a ON a.user_id=p.author_id
         WHERE p.topic=$1 AND p.body IS NOT NULL AND ($2::int IS NULL OR p.id < $2)
         ORDER BY p.id DESC LIMIT $3"
    ))
    .bind(slug)
    .bind(cursor.before)
    .bind((PAGE_SIZE + 1) as i64)
    .fetch_all(&pool)
    .await?;
    let next_before = if posts.len() > PAGE_SIZE {
        posts.truncate(PAGE_SIZE);
        posts.last().map(|post| post.id)
    } else {
        None
    };
    Ok(Json(Page { posts, next_before }))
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

async fn publish(
    State(pool): State<PgPool>,
    Extension(user): Extension<User>,
    Path(topic): Path<String>,
    Json(input): Json<NewPost>,
) -> Result<(StatusCode, Json<Post>), ApiError> {
    if input.profile_id != user.id {
        return Err(ApiError(StatusCode::UNAUTHORIZED, "Sign in again to continue this draft."));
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
    let alias = match current {
        Some(alias) => {
            if supplied.is_some_and(|name| name != alias) {
                return Err(ApiError(
                    StatusCode::CONFLICT,
                    "Use the public name already on your account.",
                ));
            }
            alias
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
            alias.to_owned()
        }
    };
    let previous: Option<(i32, String, Option<String>)> = sqlx::query_as(
        "SELECT id,topic,body FROM forum_posts WHERE author_id=$1 AND request_id=$2",
    )
    .bind(user.id)
    .bind(input.request_id)
    .fetch_optional(&mut *tx)
    .await?;
    let (id, status) = if let Some((id, old_topic, old_body)) = previous {
        if old_topic != topic || old_body.as_deref() != Some(body) {
            return Err(ApiError(
                StatusCode::CONFLICT,
                "This submission has already been processed.",
            ));
        }
        (id, StatusCode::OK)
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
            "INSERT INTO forum_posts(topic,author_id,request_id,body) VALUES($1,$2,$3,$4) RETURNING id",
        )
        .bind(&topic)
        .bind(user.id)
        .bind(input.request_id)
        .bind(body)
        .fetch_one(&mut *tx)
        .await?;
        (id, StatusCode::CREATED)
    };
    let created_at = sqlx::query_scalar(
        r#"SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
           FROM forum_posts WHERE id=$1"#,
    )
    .bind(id)
    .fetch_one(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok((
        status,
        Json(Post {
            id,
            alias,
            body: body.to_owned(),
            created_at,
        }),
    ))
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
        .route("/api/forum/topics/{slug}/posts", get(posts))
}

pub(crate) fn member_routes(pool: PgPool) -> Router {
    Router::new()
        .route("/api/forum/profile", get(profile))
        .route("/api/forum/topics/{slug}/posts", post(publish))
        .route("/api/forum/posts/{id}", delete(remove))
        .layer(DefaultBodyLimit::max(16384))
        .with_state(pool)
}
