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
        ("PATCH", "/api/forum/posts/1/resolution", 401),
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
    assert_eq!(
        request(&app, "POST", path, Some(&other_cookie), input.clone())
            .await
            .0,
        401
    );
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

#[tokio::test]
#[ignore = "requires a disposable PostgreSQL database"]
async fn meeting_comments_keep_section_context_across_threads_and_pages() {
    let pool = PgPoolOptions::new()
        .connect(&std::env::var("DATABASE_URL").unwrap())
        .await
        .unwrap();
    sqlx::migrate!().run(&pool).await.unwrap();
    let (id, cookie) = actor(&pool, "user").await;
    let app = app(pool.clone());
    let path = "/api/forum/topics/budget/posts";
    let post = |text: &str| json!({"profile_id":id,"alias":format!("Reader-{}",&id.simple().to_string()[..8]),"body":text,"request_id":Uuid::new_v4()});
    let mut root = post("What happens next?");
    root["passage"] = json!("agenda");
    root["quote"] = json!("school division’s budget goals");
    let (status, response) = request(&app, "POST", path, Some(&cookie), root.clone()).await;
    assert_eq!(status, 201, "{response}");
    let root_id = response["id"].clone();
    assert_eq!(response["passage"], "agenda");
    let mut reply = post("I had the same question.");
    reply["parent_id"] = root_id.clone();
    let (status, res) = request(&app, "POST", path, Some(&cookie), reply.clone()).await;
    assert_eq!(status, 201, "{res}");
    assert_eq!(res["passage"], "agenda");
    let reply_id = res["id"].clone();
    assert_eq!(res["quote"], root["quote"]);
    let resolution = format!("/api/forum/posts/{root_id}/resolution");
    let (other_id, other_cookie) = actor(&pool, "user").await;
    let (admin_id, admin_cookie) = actor(&pool, "admin").await;
    assert_eq!(
        request(
            &app,
            "PATCH",
            &resolution,
            Some(&other_cookie),
            json!({"resolved":true})
        )
        .await
        .0,
        404
    );
    for _ in 0..2 {
        let (status, state) = request(
            &app,
            "PATCH",
            &resolution,
            Some(&cookie),
            json!({"resolved":true}),
        )
        .await;
        assert_eq!(status, 200);
        assert_eq!(state["resolved"], true);
    }
    let mut later_reply = reply.clone();
    later_reply["request_id"] = json!(Uuid::new_v4());
    assert_eq!(
        request(&app, "POST", path, Some(&cookie), later_reply)
            .await
            .0,
        409
    );
    assert_eq!(
        request(&app, "POST", path, Some(&cookie), reply.clone())
            .await
            .0,
        200
    );
    let (_, page) = request(
        &app,
        "GET",
        &format!("{path}?passage=agenda"),
        None,
        Value::Null,
    )
    .await;
    assert!(
        page["posts"]
            .as_array()
            .unwrap()
            .iter()
            .any(|p| p["id"] == root_id && p["resolved"] == true)
    );
    assert_eq!(
        request(
            &app,
            "PATCH",
            &format!("/api/forum/posts/{reply_id}/resolution"),
            Some(&admin_cookie),
            json!({"resolved":true})
        )
        .await
        .0,
        404
    );
    assert_eq!(
        request(
            &app,
            "PATCH",
            &resolution,
            Some(&admin_cookie),
            json!({"resolved":false})
        )
        .await
        .0,
        200
    );
    let counts_path = "/api/forum/topics/budget/passages";
    let (_, counts) = request(&app, "GET", counts_path, None, Value::Null).await;
    assert!(counts["counts"]["agenda"].as_i64().unwrap() >= 2);
    assert_eq!(counts["counts"]["participation"], 0);
    assert_eq!(counts["counts"]["general"], 0);
    assert_eq!(
        counts["quotes"]["agenda"],
        json!(["school division’s budget goals"])
    );
    assert_eq!(counts["quotes"]["participation"], json!([]));
    let mut altered = root.clone();
    altered["quote"] = json!("school division’s");
    assert_eq!(
        request(&app, "POST", path, Some(&cookie), altered).await.0,
        409
    );

    for (key, value) in [
        ("passage", json!("participation")),
        ("quote", json!("new quotation")),
    ] {
        let mut mismatch = reply.clone();
        mismatch[key] = value;
        assert!(
            request(&app, "POST", path, Some(&cookie), mismatch)
                .await
                .0
                .is_client_error()
        );
    }
    let mut nested = post("Second level");
    nested["parent_id"] = reply_id.clone();
    assert!(
        request(&app, "POST", path, Some(&cookie), nested)
            .await
            .0
            .is_client_error()
    );
    assert!(
        request(
            &app,
            "POST",
            "/api/forum/topics/main-street/posts",
            Some(&cookie),
            reply.clone()
        )
        .await
        .0
        .is_client_error()
    );
    let mut unknown = post("Wrong passage");
    unknown["passage"] = json!("council");
    assert_eq!(
        request(&app, "POST", path, Some(&cookie), unknown).await.0,
        400
    );
    let mut invented = post("Quote must exist");
    invented["passage"] = json!("agenda");
    invented["quote"] = json!("invented record quotation");
    assert_eq!(
        request(&app, "POST", path, Some(&cookie), invented).await.0,
        400
    );
    let (_, general) = request(
        &app,
        "GET",
        &format!("{path}?passage=general"),
        None,
        Value::Null,
    )
    .await;
    assert!(
        general["posts"]
            .as_array()
            .unwrap()
            .iter()
            .all(|p| p["passage"].is_null())
    );

    // Fill the first page so a child and its root end up on different pages.
    sqlx::query("INSERT INTO forum_posts(topic,author_id,request_id,body,passage,parent_id)
        SELECT 'budget',$1,gen_random_uuid(),'Another thought','agenda',$2 FROM generate_series(1,25)")
        .bind(id).bind(root_id.as_i64().unwrap() as i32).execute(&pool).await.unwrap();
    let (_, page) = request(
        &app,
        "GET",
        &format!("{path}?passage=agenda"),
        None,
        Value::Null,
    )
    .await;
    assert_eq!(page["posts"].as_array().unwrap().len(), 25);
    let (_, exact) = request(
        &app,
        "GET",
        &format!("{path}?passage=agenda&quote=school%20division%E2%80%99s%20budget%20goals"),
        None,
        Value::Null,
    )
    .await;
    assert_eq!(exact["posts"].as_array().unwrap().len(), 2);
    assert!(
        exact["posts"]
            .as_array()
            .unwrap()
            .iter()
            .all(|p| p["quote"] == root["quote"])
    );
    let (_,older_exact)=request(&app,"GET",&format!("{path}?passage=agenda&quote=school%20division%E2%80%99s%20budget%20goals&before={reply_id}"),None,Value::Null).await;
    assert_eq!(older_exact["posts"][0]["id"], root_id);
    let (_, no_partial) = request(
        &app,
        "GET",
        &format!("{path}?passage=agenda&quote=school"),
        None,
        Value::Null,
    )
    .await;
    assert_eq!(no_partial["posts"], json!([]));
    sqlx::query("UPDATE forum_posts SET quote='Text from the previous document' WHERE id=$1")
        .bind(reply_id.as_i64().unwrap() as i32)
        .execute(&pool)
        .await
        .unwrap();
    let (_, historic) = request(
        &app,
        "GET",
        &format!("{path}?passage=agenda&quote=Text%20from%20the%20previous%20document"),
        None,
        Value::Null,
    )
    .await;
    assert_eq!(historic["posts"][0]["id"], reply_id);
    assert_eq!(historic["parents"][0]["id"], root_id);
    sqlx::query("UPDATE forum_posts SET quote=$1 WHERE id=$2")
        .bind(root["quote"].as_str().unwrap())
        .bind(reply_id.as_i64().unwrap() as i32)
        .execute(&pool)
        .await
        .unwrap();
    assert_eq!(page["parents"][0]["id"], root_id);
    let before = page["next_before"].as_i64().unwrap();
    let (_, older) = request(
        &app,
        "GET",
        &format!("{path}?passage=agenda&before={before}"),
        None,
        Value::Null,
    )
    .await;
    assert!(
        older["posts"]
            .as_array()
            .unwrap()
            .iter()
            .any(|p| p["id"] == root_id)
    );

    assert_eq!(
        request(
            &app,
            "DELETE",
            &format!("/api/forum/posts/{root_id}"),
            Some(&cookie),
            Value::Null
        )
        .await
        .0,
        204
    );
    let (_, page) = request(
        &app,
        "GET",
        &format!("{path}?passage=agenda"),
        None,
        Value::Null,
    )
    .await;
    let placeholder = &page["parents"][0];
    assert_eq!(placeholder["id"], root_id);
    assert_eq!(placeholder["deleted"], true);
    assert_eq!(placeholder["alias"], "");
    assert_eq!(placeholder["body"], "");
    let (_, counts) = request(&app, "GET", counts_path, None, Value::Null).await;
    assert_eq!(counts["counts"]["agenda"], 26);
    assert_eq!(counts["quotes"]["agenda"], json!([]));
    let (status, retried) = request(&app, "POST", path, Some(&cookie), reply.clone()).await;
    assert_eq!(status, 200);
    assert_eq!(retried["id"], reply_id);
    reply["request_id"] = json!(Uuid::new_v4());
    assert!(
        request(&app, "POST", path, Some(&cookie), reply)
            .await
            .0
            .is_client_error()
    );
    sqlx::query("DELETE FROM users WHERE id=ANY($1)")
        .bind(vec![id, other_id, admin_id])
        .execute(&pool)
        .await
        .unwrap();
}

#[tokio::test]
#[ignore = "requires a disposable PostgreSQL database"]
async fn deleting_an_account_redacts_its_comment_but_keeps_another_members_reply() {
    let pool = PgPoolOptions::new()
        .connect(&std::env::var("DATABASE_URL").unwrap())
        .await
        .unwrap();
    sqlx::migrate!().run(&pool).await.unwrap();
    let (owner, owner_cookie) = actor(&pool, "user").await;
    let (replier, replier_cookie) = actor(&pool, "user").await;
    let app = app(pool.clone());
    let path = "/api/forum/topics/main-street/posts";
    let root = json!({"profile_id":owner,"alias":format!("North-{}",&owner.simple().to_string()[..8]),
        "body":"Comment to be removed","request_id":Uuid::new_v4(),"passage":"participation"});
    let (status, saved) = request(&app, "POST", path, Some(&owner_cookie), root).await;
    assert_eq!(status, 201);
    let reply = json!({"profile_id":replier,"alias":format!("South-{}",&replier.simple().to_string()[..8]),
        "body":"My response","request_id":Uuid::new_v4(),"parent_id":saved["id"]});
    let (status, response) = request(&app, "POST", path, Some(&replier_cookie), reply).await;
    assert_eq!(status, 201);
    sqlx::query("DELETE FROM users WHERE id=$1")
        .bind(owner)
        .execute(&pool)
        .await
        .unwrap();
    let (_, page) = request(&app, "GET", path, None, Value::Null).await;
    let root = page["posts"]
        .as_array()
        .unwrap()
        .iter()
        .find(|p| p["id"] == saved["id"])
        .unwrap();
    let child = page["posts"]
        .as_array()
        .unwrap()
        .iter()
        .find(|p| p["id"] == response["id"])
        .unwrap();
    assert_eq!(root["deleted"], true);
    assert_eq!(root["body"], "");
    assert_eq!(root["alias"], "");
    assert_eq!(child["body"], "My response");
    assert_eq!(child["parent_id"], root["id"]);
    sqlx::query("DELETE FROM users WHERE id=$1")
        .bind(replier)
        .execute(&pool)
        .await
        .unwrap();
    let (_, page) = request(&app, "GET", path, None, Value::Null).await;
    assert!(
        !page["posts"]
            .as_array()
            .unwrap()
            .iter()
            .any(|p| p["id"] == saved["id"])
    );
}
