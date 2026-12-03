-- EVOLVE P1a. Not applied to a hosted database.
BEGIN;

CREATE SCHEMA identity;
CREATE SCHEMA forge;

CREATE TABLE identity.accounts (
    id uuid PRIMARY KEY,
    state text NOT NULL DEFAULT 'active'
        CHECK (state IN ('active', 'suspended', 'closed')),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE TABLE identity.external_identities (
    account_id uuid NOT NULL REFERENCES identity.accounts (id) ON DELETE RESTRICT,
    issuer text NOT NULL CHECK (char_length(issuer) BETWEEN 1 AND 256),
    subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 256),
    linked_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    PRIMARY KEY (issuer, subject)
);
CREATE INDEX external_identities_account ON identity.external_identities (account_id);

CREATE TABLE forge.projects (
    id uuid PRIMARY KEY,
    owner_account_id uuid NOT NULL REFERENCES identity.accounts (id) ON DELETE RESTRICT,
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
    summary text CHECK (summary IS NULL OR char_length(summary) <= 2000),
    state text NOT NULL DEFAULT 'draft' CHECK (state = 'draft'),
    revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
    created_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
    updated_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
    CHECK (updated_at >= created_at)
);
CREATE INDEX projects_owner_recent ON forge.projects (owner_account_id, updated_at DESC, id DESC);

REVOKE ALL ON SCHEMA identity, forge FROM PUBLIC;
REVOKE ALL ON TABLE identity.accounts, identity.external_identities, forge.projects FROM PUBLIC;
ALTER TABLE identity.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.external_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE forge.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE forge.projects FORCE ROW LEVEL SECURITY;

-- Only the trusted, non-BYPASSRLS backend repository establishes this context
-- with a transaction-local value after server-side authentication. No Data API
-- exposure and no client/runtime-role credentials for browser access.
CREATE POLICY projects_select_owner ON forge.projects FOR SELECT USING (
    owner_account_id = NULLIF(current_setting('evolve.actor_id', true), '')::uuid
);
CREATE POLICY projects_insert_owner ON forge.projects FOR INSERT WITH CHECK (
    owner_account_id = NULLIF(current_setting('evolve.actor_id', true), '')::uuid
);
CREATE POLICY projects_update_owner ON forge.projects FOR UPDATE USING (
    owner_account_id = NULLIF(current_setting('evolve.actor_id', true), '')::uuid
) WITH CHECK (
    owner_account_id = NULLIF(current_setting('evolve.actor_id', true), '')::uuid
);

-- Runtime grants and the Identity access mechanism require the auth packet.
-- No DELETE policy: deletion is deliberately not part of this slice.
COMMIT;
