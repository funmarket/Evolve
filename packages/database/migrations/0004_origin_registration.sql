-- Lock owns evidence registration; not a public index or a Forge write.
BEGIN;
CREATE SCHEMA origin_lock;
REVOKE ALL ON SCHEMA origin_lock FROM PUBLIC;

CREATE TABLE origin_lock.receipts (
  certificate_id uuid PRIMARY KEY,
  project_id uuid NOT NULL,
  forge_revision integer NOT NULL,
  owner_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  issued_at timestamptz(3) NOT NULL,
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  salt text NOT NULL CHECK (salt ~ '^[0-9a-f]{64}$'),
  certificate jsonb NOT NULL CHECK (jsonb_typeof(certificate)='object' AND octet_length(certificate::text)<=4096),
  FOREIGN KEY (project_id, forge_revision) REFERENCES forge.project_versions(project_id, revision) ON DELETE RESTRICT,
  UNIQUE (project_id, version)
);
ALTER TABLE origin_lock.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE origin_lock.receipts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE origin_lock.receipts FROM PUBLIC;
CREATE POLICY owner_receipt_select ON origin_lock.receipts FOR SELECT TO evolve_runtime
  USING (owner_account_id = NULLIF(current_setting('evolve.actor_id', true),'')::uuid);
CREATE POLICY owner_receipt_insert ON origin_lock.receipts FOR INSERT TO evolve_runtime
  WITH CHECK (
    owner_account_id = NULLIF(current_setting('evolve.actor_id', true),'')::uuid
    AND EXISTS (SELECT 1 FROM forge.project_versions v
       WHERE v.project_id=receipts.project_id AND v.revision=receipts.forge_revision
         AND v.owner_account_id=receipts.owner_account_id)
  );
GRANT USAGE ON SCHEMA origin_lock TO evolve_runtime;
GRANT SELECT (certificate_id,project_id,owner_account_id,version,certificate) ON origin_lock.receipts TO evolve_runtime;
GRANT INSERT ON origin_lock.receipts TO evolve_runtime;
COMMIT;
