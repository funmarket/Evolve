-- No profile is backfilled or published. Existing private avatars retain their namespace and references.
BEGIN;
ALTER TABLE media.assets DROP CONSTRAINT assets_namespace_check,
 ADD CONSTRAINT assets_namespace_check CHECK(namespace IN ('passport-avatar','passport-cover')),
 ADD CONSTRAINT media_asset_owner_namespace_key UNIQUE(id,owner_account_id,namespace);
ALTER TABLE passport.profiles ADD COLUMN cover_asset_id uuid,
 ADD COLUMN cover_asset_namespace text NOT NULL DEFAULT 'passport-cover' CHECK(cover_asset_namespace='passport-cover'),
 ADD CONSTRAINT passport_cover_owner_namespace_fk FOREIGN KEY(cover_asset_id,account_id,cover_asset_namespace)
  REFERENCES media.assets(id,owner_account_id,namespace) ON DELETE RESTRICT;
GRANT UPDATE(cover_asset_id) ON passport.profiles TO evolve_runtime;

CREATE FUNCTION media.claim_image_cleanup(slot_namespace text) RETURNS TABLE(asset_id uuid,owner_id uuid,lease uuid)
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH candidates AS (
  SELECT a.id FROM media.assets a
   WHERE slot_namespace IN ('passport-avatar','passport-cover') AND a.namespace=slot_namespace
    AND ((a.status='staging' AND a.created_at<statement_timestamp()-interval '30 minutes')
      OR (a.status='retired' AND a.cleanup_at<=statement_timestamp()))
    AND NOT EXISTS(SELECT 1 FROM passport.profiles p WHERE p.avatar_asset_id=a.id OR p.cover_asset_id=a.id)
   ORDER BY COALESCE(a.cleanup_at,a.created_at),a.id LIMIT 12 FOR UPDATE OF a SKIP LOCKED
 )
 UPDATE media.assets a SET status='retired',cleanup_at=statement_timestamp()+interval '2 minutes',deletion_lease=pg_catalog.gen_random_uuid()
 FROM candidates c WHERE a.id=c.id
 RETURNING a.id,a.owner_account_id,a.deletion_lease
$$;
REVOKE ALL ON FUNCTION media.claim_image_cleanup(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION media.claim_image_cleanup(text) TO evolve_runtime;
CREATE OR REPLACE FUNCTION media.claim_cleanup() RETURNS TABLE(asset_id uuid,owner_id uuid,lease uuid)
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT * FROM media.claim_image_cleanup('passport-avatar')
$$;
CREATE OR REPLACE FUNCTION media.finish_cleanup(asset_key uuid,lease_key uuid) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH removed AS (
  DELETE FROM media.assets WHERE id=asset_key AND deletion_lease=lease_key AND status='retired'
   AND NOT EXISTS(SELECT 1 FROM passport.profiles p WHERE p.avatar_asset_id=asset_key OR p.cover_asset_id=asset_key)
  RETURNING id
 ) SELECT EXISTS(SELECT 1 FROM removed)
$$;
COMMIT;
