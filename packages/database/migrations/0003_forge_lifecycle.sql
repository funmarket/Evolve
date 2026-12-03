-- Extend the existing owner-only Forge aggregate. No public access or membership.
BEGIN;
ALTER TABLE forge.projects
  DROP CONSTRAINT projects_state_check,
  ADD COLUMN close_reason text,
  ADD COLUMN objectives jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN team jsonb NOT NULL DEFAULT '[]',
  ADD CONSTRAINT forge_lifecycle CHECK (
    (state = 'draft' AND close_reason IS NULL) OR
    (state = 'closed' AND close_reason IS NOT NULL AND close_reason IN ('copied','abandoned','unsuccessful','withdrawn')) OR
    (state = 'archived' AND (close_reason IS NULL OR close_reason IN ('copied','abandoned','unsuccessful','withdrawn')))
  ),
  ADD CONSTRAINT forge_objectives_bound CHECK (
    jsonb_typeof(objectives) = 'array' AND jsonb_array_length(objectives) <= 8 AND octet_length(objectives::text) <= 4096
  ),
  ADD CONSTRAINT forge_team_bound CHECK (
    jsonb_typeof(team) = 'array' AND jsonb_array_length(team) <= 6 AND octet_length(team::text) <= 4096
  );

CREATE TABLE forge.project_versions (
  project_id uuid NOT NULL REFERENCES forge.projects(id) ON DELETE RESTRICT,
  owner_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
  revision integer NOT NULL CHECK (revision > 0),
  title text NOT NULL,
  summary text,
  state text NOT NULL,
  close_reason text,
  objectives jsonb NOT NULL,
  team jsonb NOT NULL,
  created_at timestamptz(3) NOT NULL,
  updated_at timestamptz(3) NOT NULL,
  PRIMARY KEY (project_id, revision)
);
REVOKE ALL ON TABLE forge.project_versions FROM PUBLIC;
ALTER TABLE forge.project_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE forge.project_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY forge_read_own_versions ON forge.project_versions FOR SELECT TO evolve_runtime
  USING (owner_account_id = NULLIF(current_setting('evolve.actor_id', true), '')::uuid);

-- Existing drafts receive only their real current revision, never reconstructed history.
INSERT INTO forge.project_versions
  (project_id, owner_account_id, revision, title, summary, state, close_reason, objectives, team, created_at, updated_at)
SELECT id, owner_account_id, revision, title, summary, state, close_reason, objectives, team, created_at, updated_at
FROM forge.projects;

-- No application actor (including the owner) gets history write privileges.
CREATE FUNCTION forge.snapshot_project() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.owner_account_id <> OLD.owner_account_id OR NEW.id <> OLD.id
      OR NEW.revision <> OLD.revision + 1 OR NEW.updated_at < OLD.updated_at THEN
      RAISE EXCEPTION 'invalid Forge revision' USING ERRCODE = 'check_violation';
    END IF;
    IF OLD.state = 'archived' OR (OLD.state = 'closed' AND
        (NEW.state <> 'archived' OR NEW.close_reason IS DISTINCT FROM OLD.close_reason))
       OR (OLD.state = 'draft' AND NEW.state = 'archived' AND NEW.close_reason IS NOT NULL)
       OR (NEW.state <> 'draft' AND (NEW.title,NEW.summary,NEW.objectives,NEW.team)
           IS DISTINCT FROM (OLD.title,OLD.summary,OLD.objectives,OLD.team)) THEN
      RAISE EXCEPTION 'invalid Forge lifecycle transition' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  INSERT INTO forge.project_versions
    (project_id, owner_account_id, revision, title, summary, state, close_reason, objectives, team, created_at, updated_at)
  VALUES
    (NEW.id, NEW.owner_account_id, NEW.revision, NEW.title, NEW.summary, NEW.state, NEW.close_reason, NEW.objectives, NEW.team, NEW.created_at, NEW.updated_at);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION forge.snapshot_project() FROM PUBLIC;
CREATE TRIGGER forge_snapshots AFTER INSERT OR UPDATE ON forge.projects
  FOR EACH ROW EXECUTE FUNCTION forge.snapshot_project();

GRANT SELECT ON forge.project_versions TO evolve_runtime;
GRANT INSERT (objectives,team) ON forge.projects TO evolve_runtime;
GRANT UPDATE (objectives,team,state,close_reason) ON forge.projects TO evolve_runtime;
COMMIT;
