INSERT INTO forum_topics(slug, title, question, position) VALUES
    ('budget', 'School budget goals for FY 2028', 'Which school budget priorities would you like to discuss?', 4),
    ('main-street', 'Exterior alterations on Main Street', 'What questions do you have about the proposed exterior alterations?', 5);

ALTER TABLE forum_posts
    ADD COLUMN passage text,
    ADD COLUMN quote text CHECK (quote IS NULL OR (char_length(quote) BETWEEN 1 AND 500 AND passage IS NOT NULL)),
    ADD COLUMN parent_id integer REFERENCES forum_posts(id),
    ADD COLUMN resolved boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT forum_posts_root_resolution CHECK (parent_id IS NULL OR NOT resolved);
CREATE INDEX forum_posts_children ON forum_posts(parent_id) WHERE parent_id IS NOT NULL AND body IS NOT NULL;
CREATE INDEX forum_posts_section_page ON forum_posts(topic, passage, id DESC);

-- Retain the thread position when an administrator deletes the account that opened it.
ALTER TABLE forum_posts DROP CONSTRAINT forum_posts_author_id_fkey,
    ALTER COLUMN author_id DROP NOT NULL,
    ADD FOREIGN KEY (author_id) REFERENCES forum_profiles(user_id) ON DELETE SET NULL;
CREATE FUNCTION redact_forum_account_posts() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE forum_posts SET body=NULL WHERE author_id=OLD.user_id;
    RETURN OLD;
END
$$;
CREATE TRIGGER forum_account_redaction BEFORE DELETE ON forum_profiles
    FOR EACH ROW EXECUTE FUNCTION redact_forum_account_posts();
