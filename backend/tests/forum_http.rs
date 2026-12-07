use axum::{
    Router,
    body::Body,
    http::{Request, StatusCode},
};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use sqlx::{PgPool, postgres::PgPoolOptions};
use tower::ServiceExt;
use uuid::Uuid;

async fn request(
    app: &Router,
    method: &str,
    path: &str,
    cookie: Option<&str>,
    data: Value,
) -> (StatusCode, Value) {
    let mut builder = Request::builder()
        .method(method)
        .uri(path)
        .header("content-type", "application/json");
    if let Some(cookie) = cookie {
        builder = builder.header("cookie", cookie);
    }
    let response = app
        .clone()
        .oneshot(builder.body(Body::from(data.to_string())).unwrap())
        .await
        .unwrap();
    let status = response.status();
    let bytes = response.into_body().collect().await.unwrap().to_bytes();
    (status, serde_json::from_slice(&bytes).unwrap_or_default())
}

fn app(pool: PgPool) -> Router {
    service_guide::auth::with_auth(pool.clone(), service_guide::app(pool))
}

#[tokio::test]
async fn signed_out_visitors_can_read_but_cannot_publish_or_delete() {
    let pool = PgPoolOptions::new()
        .acquire_timeout(std::time::Duration::from_millis(10))
        .connect_lazy("postgres://unused@127.0.0.1:1/unused")
        .unwrap();
    let app = app(pool);
    for (method, path, status) in [
        ("GET", "/api/forum/topics", 503), // Anonymous reads reach the database.
        ("GET", "/api/forum/topics/center-street/posts", 503),
        ("GET", "/api/forum/profile", 401),
        ("POST", "/api/forum/topics/center-street/posts", 401),
        ("DELETE", "/api/forum/posts/1", 401),
    ] {
        assert_eq!(
            request(&app, method, path, None, Value::Null)
                .await
                .0
                .as_u16(),
            status,
            "{method} {path}"
        );
    }
}

async fn actor(pool: &PgPool, role: &str) -> (Uuid, String) {
    let id = Uuid::new_v4();
    let token = format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple());
    sqlx::query("INSERT INTO users(id,username,password_hash,role) VALUES ($1,$2,'unused',$3)")
        .bind(id)
        .bind(format!("private-{id}"))
        .bind(role)
        .execute(pool)
        .await
        .unwrap();
    sqlx::query("INSERT INTO sessions(user_id,token_hash,expires_at) VALUES ($1,sha256($2),now()+interval '1 hour')")
        .bind(id).bind(token.as_bytes()).execute(pool).await.unwrap();
    (id, format!("session={token}"))
}

#[tokio::test]
#[ignore = "requires a disposable PostgreSQL database"]
async fn posts_persist_under_a_unique_alias_and_only_author_or_admin_can_remove_them() {
    let pool = PgPoolOptions::new()
        .connect(&std::env::var("DATABASE_URL").unwrap())
        .await
        .unwrap();
    sqlx::migrate!().run(&pool).await.unwrap();
    let (author_id, author_cookie) = actor(&pool, "user").await;
    let (other_id, other_cookie) = actor(&pool, "user").await;
    let (admin_id, admin_cookie) = actor(&pool, "admin").await;
    let app = app(pool.clone());
    let path = "/api/forum/topics/center-street/posts";
    let alias = format!("Neighbor-{}", &author_id.simple().to_string()[..8]);
    let input = json!({"profile_id":author_id,"alias":alias,"body":"Where can we read the parking plans?","request_id":Uuid::new_v4()});
    let (status, created) = request(&app, "POST", path, Some(&author_cookie), input.clone()).await;
    assert_eq!(status, 201, "{created}");
    let (_, retried) = request(&app, "POST", path, Some(&author_cookie), input.clone()).await;
    assert_eq!(created["id"], retried["id"]);
    let (_, page) = request(&app, "GET", path, None, Value::Null).await;
    let matches: Vec<_> = page["posts"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|p| p["id"] == created["id"])
        .collect();
    assert_eq!(matches.len(), 1);
    assert_eq!(matches[0]["alias"], alias);
    assert_eq!(matches[0]["body"], input["body"]);
    assert!(!page.to_string().contains(&author_id.to_string()));
    assert_eq!(request(&app, "POST", path, Some(&other_cookie), input.clone()).await.0, 401);
    let mut other_input = input.clone();
    other_input["profile_id"] = json!(other_id);
    assert_eq!(
        request(&app, "POST", path, Some(&other_cookie), other_input)
            .await
            .0,
        409
    );
    let delete_path = format!("/api/forum/posts/{}", created["id"]);
    assert_eq!(
        request(
            &app,
            "DELETE",
            &delete_path,
            Some(&other_cookie),
            Value::Null
        )
        .await
        .0,
        404
    );
    assert_eq!(
        request(
            &app,
            "DELETE",
            &delete_path,
            Some(&admin_cookie),
            Value::Null
        )
        .await
        .0,
        204
    );
    let (_, page) = request(&app, "GET", path, None, Value::Null).await;
    assert!(
        !page["posts"]
            .as_array()
            .unwrap()
            .iter()
            .any(|p| p["id"] == created["id"])
    );
    let second = json!({"profile_id":author_id,"body":"I found the latest agenda.","request_id":Uuid::new_v4()});
    let (status, post) = request(&app, "POST", path, Some(&author_cookie), second).await;
    assert_eq!(status, 201);
    assert_eq!(post["alias"], alias);
    assert_eq!(
        request(
            &app,
            "DELETE",
            &format!("/api/forum/posts/{}", post["id"]),
            Some(&author_cookie),
            Value::Null
        )
        .await
        .0,
        204
    );
    sqlx::query("DELETE FROM users WHERE id=ANY($1)")
        .bind(vec![author_id, other_id, admin_id])
        .execute(&pool)
        .await
        .unwrap();
}
