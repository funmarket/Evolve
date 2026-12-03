-- Global Media owns storage lifecycle; Passport owns its avatar reference.
BEGIN;
CREATE SCHEMA media;
REVOKE ALL ON SCHEMA media FROM PUBLIC;
CREATE TABLE media.assets(
 id uuid PRIMARY KEY,
 owner_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 namespace text NOT NULL CHECK(namespace='passport-avatar'),
 visibility text NOT NULL DEFAULT 'restricted' CHECK(visibility IN ('restricted','public')),
 status text NOT NULL DEFAULT 'staging' CHECK(status IN ('staging','ready','retired')),
 created_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 cleanup_at timestamptz(3),
 deletion_lease uuid,
 UNIQUE(id,owner_account_id),
 CHECK((status='retired')=(cleanup_at IS NOT NULL)),
 CHECK(deletion_lease IS NULL OR status='retired')
);
CREATE INDEX media_stale_reservations ON media.assets(created_at) WHERE status='staging';
CREATE INDEX media_pending_cleanup ON media.assets(cleanup_at) WHERE status='retired';
CREATE INDEX media_owner_assets ON media.assets(owner_account_id,status);
ALTER TABLE media.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE media.assets FORCE ROW LEVEL SECURITY;
REVOKE ALL ON media.assets FROM PUBLIC;
CREATE POLICY media_read_owner ON media.assets FOR SELECT TO evolve_runtime
 USING(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid);
CREATE POLICY media_create_owner ON media.assets FOR INSERT TO evolve_runtime
 WITH CHECK(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND status='staging' AND visibility='restricted');
CREATE POLICY media_update_owner ON media.assets FOR UPDATE TO evolve_runtime
 USING(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND status IN ('staging','ready'))
 WITH CHECK(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND status IN ('ready','retired'));
GRANT USAGE ON SCHEMA media TO evolve_runtime;
GRANT SELECT ON media.assets TO evolve_runtime;
GRANT INSERT(id,owner_account_id,namespace) ON media.assets TO evolve_runtime;
GRANT UPDATE(status,cleanup_at) ON media.assets TO evolve_runtime;

ALTER TABLE passport.profiles ADD COLUMN avatar_asset_id uuid,
 ADD CONSTRAINT passport_avatar_owner_fk FOREIGN KEY(avatar_asset_id,account_id) REFERENCES media.assets(id,owner_account_id) ON DELETE RESTRICT;
GRANT UPDATE(avatar_asset_id) ON passport.profiles TO evolve_runtime;

-- Only abandoned reservations and unreferenced retired assets are claimable.
-- A lease allows retries after partial deletes or process failure.
CREATE FUNCTION media.claim_cleanup() RETURNS TABLE(asset_id uuid,owner_id uuid,lease uuid)
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH candidates AS (
  SELECT a.id FROM media.assets a
   WHERE a.namespace='passport-avatar'
    AND ((a.status='staging' AND a.created_at<statement_timestamp()-interval '30 minutes')
      OR (a.status='retired' AND a.cleanup_at<=statement_timestamp()))
    AND NOT EXISTS(SELECT 1 FROM passport.profiles p WHERE p.avatar_asset_id=a.id)
   ORDER BY COALESCE(a.cleanup_at,a.created_at),a.id LIMIT 12 FOR UPDATE OF a SKIP LOCKED
 )
 UPDATE media.assets a SET status='retired',cleanup_at=statement_timestamp()+interval '2 minutes',deletion_lease=pg_catalog.gen_random_uuid()
 FROM candidates c WHERE a.id=c.id
 RETURNING a.id,a.owner_account_id,a.deletion_lease
$$;
CREATE FUNCTION media.finish_cleanup(asset_key uuid,lease_key uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH removed AS (
  DELETE FROM media.assets WHERE id=asset_key AND deletion_lease=lease_key AND status='retired'
   AND NOT EXISTS(SELECT 1 FROM passport.profiles p WHERE p.avatar_asset_id=asset_key)
  RETURNING id
 ) SELECT EXISTS(SELECT 1 FROM removed)
$$;
REVOKE ALL ON FUNCTION media.claim_cleanup(), media.finish_cleanup(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION media.claim_cleanup(), media.finish_cleanup(uuid,uuid) TO evolve_runtime;
COMMIT;
