-- Worlds storage only: community identity, membership and single-use invitation state.
BEGIN;
CREATE SCHEMA worlds;
REVOKE ALL ON SCHEMA worlds FROM PUBLIC;
GRANT USAGE ON SCHEMA worlds TO evolve_runtime;

CREATE TABLE worlds.communities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL REFERENCES identity.accounts(id),
 name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 80 AND name ~ '[^[:space:]]'),
 summary text NOT NULL DEFAULT '' CHECK(char_length(summary)<=600),
 visibility text NOT NULL CHECK(visibility IN('public','private')),
 created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX worlds_public_catalog ON worlds.communities(created_at DESC,id DESC) WHERE visibility='public';
CREATE INDEX worlds_by_owner ON worlds.communities(owner,created_at DESC);

CREATE TABLE worlds.memberships (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 world_id uuid NOT NULL REFERENCES worlds.communities(id),
 applicant uuid NOT NULL REFERENCES identity.accounts(id),
 note text NOT NULL DEFAULT '' CHECK(char_length(note)<=160),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','active','declined','revoked')),
 created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
 decided_at timestamptz(3),
 UNIQUE(world_id,applicant)
);
CREATE INDEX worlds_membership_applicant ON worlds.memberships(applicant,created_at DESC,id DESC);
CREATE INDEX worlds_membership_review ON worlds.memberships(world_id,created_at DESC,id DESC);

CREATE TABLE worlds.invites (
 world_id uuid PRIMARY KEY REFERENCES worlds.communities(id),
 code uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 expires_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()+interval '24 hours',
 used_by uuid REFERENCES identity.accounts(id)
);
CREATE TABLE worlds.membership_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 membership_id uuid NOT NULL REFERENCES worlds.memberships(id),
 actor uuid NOT NULL REFERENCES identity.accounts(id),
 decision text NOT NULL CHECK(decision IN('approved','declined','revoked')),
 created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE worlds.communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE worlds.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE worlds.invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE worlds.membership_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA worlds FROM PUBLIC,evolve_runtime;
DO $$
DECLARE r text;
BEGIN
 FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN
   EXECUTE format('REVOKE ALL ON SCHEMA worlds FROM %I',r);
   EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA worlds FROM %I',r);
  END IF;
 END LOOP;
END $$;
COMMIT;
