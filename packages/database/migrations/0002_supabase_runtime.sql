-- Private API role only. No LOGIN, no grants to browser/API platform roles.
-- Apply under explicit migration approval; separately grant to a dedicated API login.
BEGIN;
CREATE ROLE evolve_runtime NOLOGIN NOBYPASSRLS;

GRANT USAGE ON SCHEMA identity, forge TO evolve_runtime;
GRANT SELECT (id, state), INSERT (id) ON identity.accounts TO evolve_runtime;
GRANT SELECT (account_id, issuer, subject), INSERT (account_id, issuer, subject)
    ON identity.external_identities TO evolve_runtime;
CREATE POLICY api_lookup_accounts ON identity.accounts FOR SELECT TO evolve_runtime USING (true);
CREATE POLICY api_create_active_account ON identity.accounts FOR INSERT TO evolve_runtime
    WITH CHECK (state = 'active');
CREATE POLICY api_lookup_identity ON identity.external_identities FOR SELECT TO evolve_runtime USING (true);
CREATE POLICY api_link_verified_subject ON identity.external_identities FOR INSERT TO evolve_runtime
    WITH CHECK (true);

GRANT SELECT ON forge.projects TO evolve_runtime;
GRANT INSERT (id, owner_account_id, title, summary) ON forge.projects TO evolve_runtime;
GRANT UPDATE (title, summary, revision, updated_at) ON forge.projects TO evolve_runtime;
COMMIT;
