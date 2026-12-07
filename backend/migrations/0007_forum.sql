CREATE TABLE forum_topics (
    slug text PRIMARY KEY,
    title text NOT NULL,
    question text NOT NULL,
    position integer NOT NULL UNIQUE
);

INSERT INTO forum_topics (slug, title, question, position) VALUES
    ('center-street', 'Center Street apartments and parking', 'What would you like to know about the proposed apartments, parking garage, or access to nearby shops?', 1),
    ('city-services', 'Getting around city services', 'What have you learned about collection days, utilities, or finding the right city service?', 2),
    ('public-meetings', 'Following public meetings', 'Which local agenda items are you following, and what questions do you have for your neighbors?', 3);

CREATE TABLE forum_profiles (
    user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    alias text NOT NULL CHECK (char_length(alias) BETWEEN 2 AND 32)
);
CREATE UNIQUE INDEX forum_profiles_alias ON forum_profiles(lower(alias));

CREATE TABLE forum_posts (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    topic text NOT NULL REFERENCES forum_topics(slug),
    author_id uuid NOT NULL REFERENCES forum_profiles(user_id) ON DELETE CASCADE,
    request_id uuid NOT NULL,
    body text CHECK (char_length(body) BETWEEN 1 AND 2000),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (author_id, request_id)
);
CREATE INDEX forum_posts_topic_page ON forum_posts(topic, id DESC) WHERE body IS NOT NULL;
CREATE INDEX forum_posts_author_time ON forum_posts(author_id, created_at);
