-- Additive Pulse text feed only. No profile, community, follow, media or Forge records are copied.
BEGIN;

CREATE SCHEMA pulse;
REVOKE ALL ON SCHEMA pulse FROM PUBLIC;
GRANT USAGE ON SCHEMA pulse TO evolve_runtime;

CREATE TABLE pulse.posts (
 id uuid PRIMARY KEY,
 author_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000 AND body ~ '[^[:space:]]'),
 created_at timestamptz(3) NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX pulse_posts_recent ON pulse.posts (created_at DESC,id DESC);

CREATE TABLE pulse.comments (
 id uuid PRIMARY KEY,
 post_id uuid NOT NULL REFERENCES pulse.posts(id) ON DELETE CASCADE,
 author_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000 AND body ~ '[^[:space:]]'),
 created_at timestamptz(3) NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX pulse_comments_recent ON pulse.comments (post_id,created_at DESC,id DESC);

CREATE TABLE pulse.reactions (
 post_id uuid NOT NULL REFERENCES pulse.posts(id) ON DELETE CASCADE,
 account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 PRIMARY KEY (post_id,account_id)
);
CREATE TABLE pulse.bookmarks (
 post_id uuid NOT NULL REFERENCES pulse.posts(id) ON DELETE CASCADE,
 account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 PRIMARY KEY (post_id,account_id)
);
REVOKE ALL ON pulse.posts,pulse.comments,pulse.reactions,pulse.bookmarks FROM PUBLIC;

CREATE FUNCTION pulse.actor() RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT NULLIF(current_setting('evolve.actor_id',true),'')::uuid
$$;
CREATE FUNCTION pulse.active(account_key uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM identity.accounts WHERE id=account_key AND state='active')
$$;
REVOKE ALL ON FUNCTION pulse.actor(),pulse.active(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pulse.actor(),pulse.active(uuid) TO evolve_runtime;

ALTER TABLE pulse.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE pulse.posts FORCE ROW LEVEL SECURITY;
ALTER TABLE pulse.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE pulse.comments FORCE ROW LEVEL SECURITY;
ALTER TABLE pulse.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE pulse.reactions FORCE ROW LEVEL SECURITY;
ALTER TABLE pulse.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE pulse.bookmarks FORCE ROW LEVEL SECURITY;

CREATE POLICY pulse_post_read ON pulse.posts FOR SELECT TO evolve_runtime
 USING(pulse.active(pulse.actor()) AND pulse.active(author_account_id));
CREATE POLICY pulse_post_create ON pulse.posts FOR INSERT TO evolve_runtime
 WITH CHECK(author_account_id=pulse.actor() AND pulse.active(pulse.actor()));
CREATE POLICY pulse_post_remove ON pulse.posts FOR DELETE TO evolve_runtime
 USING(author_account_id=pulse.actor() AND pulse.active(pulse.actor()));

CREATE POLICY pulse_comment_read ON pulse.comments FOR SELECT TO evolve_runtime
 USING(pulse.active(author_account_id) AND EXISTS(SELECT 1 FROM pulse.posts p WHERE p.id=post_id));
CREATE POLICY pulse_comment_create ON pulse.comments FOR INSERT TO evolve_runtime
 WITH CHECK(author_account_id=pulse.actor() AND EXISTS(SELECT 1 FROM pulse.posts p WHERE p.id=post_id));
CREATE POLICY pulse_comment_remove ON pulse.comments FOR DELETE TO evolve_runtime
 USING(author_account_id=pulse.actor() AND EXISTS(SELECT 1 FROM pulse.posts p WHERE p.id=post_id));

CREATE POLICY pulse_reaction_own ON pulse.reactions FOR ALL TO evolve_runtime
 USING(account_id=pulse.actor() AND EXISTS(SELECT 1 FROM pulse.posts p WHERE p.id=post_id))
 WITH CHECK(account_id=pulse.actor() AND EXISTS(SELECT 1 FROM pulse.posts p WHERE p.id=post_id));
CREATE POLICY pulse_bookmark_own ON pulse.bookmarks FOR ALL TO evolve_runtime
 USING(account_id=pulse.actor() AND EXISTS(SELECT 1 FROM pulse.posts p WHERE p.id=post_id))
 WITH CHECK(account_id=pulse.actor() AND EXISTS(SELECT 1 FROM pulse.posts p WHERE p.id=post_id));

-- Runtime policy permits viewing exactly one aggregate, never cross-account reaction rows.
CREATE FUNCTION pulse.reaction_count(target_post uuid) RETURNS integer
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT count(*)::integer
 FROM pulse.reactions r
 JOIN pulse.posts p ON p.id=r.post_id
 WHERE p.id=target_post AND pulse.active(pulse.actor()) AND pulse.active(p.author_account_id)
   AND pulse.active(r.account_id)
$$;
REVOKE ALL ON FUNCTION pulse.reaction_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pulse.reaction_count(uuid) TO evolve_runtime;

GRANT SELECT,DELETE ON pulse.posts,pulse.comments,pulse.reactions,pulse.bookmarks TO evolve_runtime;
GRANT INSERT (id,author_account_id,body) ON pulse.posts TO evolve_runtime;
GRANT INSERT (id,post_id,author_account_id,body) ON pulse.comments TO evolve_runtime;
GRANT INSERT (post_id,account_id) ON pulse.reactions,pulse.bookmarks TO evolve_runtime;
COMMIT;
