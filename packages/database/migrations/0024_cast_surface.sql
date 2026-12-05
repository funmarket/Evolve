-- Shared private availability and bounded eligible preview, with no content or source metadata.
BEGIN;
CREATE FUNCTION cast_pool.eligible(p_actor uuid) RETURNS TABLE(id uuid,expires_at timestamptz)
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT b.id,b.expires_at FROM cast_pool.bottles b
 WHERE link.active(p_actor) AND b.chat_id IS NULL AND b.expires_at>statement_timestamp()
  AND b.caster_id<>p_actor AND link.active(b.caster_id) AND NOT social.blocked(p_actor,b.caster_id)
$$;

CREATE OR REPLACE FUNCTION cast_pool.availability() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH actor AS (SELECT link.actor() AS id)
 SELECT (SELECT jsonb_build_object('count',count(*),'nextExpiry',min(b.expires_at))
  FROM cast_pool.eligible(a.id) b)
 FROM actor a WHERE link.active(a.id)
$$;

CREATE FUNCTION cast_pool.floating() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH actor AS (SELECT link.actor() AS id)
 SELECT (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',b.id,'expiresAt',b.expires_at)
  ORDER BY b.expires_at,b.id),'[]') FROM (
   SELECT x.id,x.expires_at FROM cast_pool.eligible(a.id) x ORDER BY x.expires_at,x.id LIMIT 25
  ) b)
 FROM actor a WHERE link.active(a.id)
$$;

REVOKE ALL ON FUNCTION cast_pool.eligible(uuid),cast_pool.floating() FROM PUBLIC,evolve_runtime;
GRANT EXECUTE ON FUNCTION cast_pool.floating() TO evolve_runtime;
COMMIT;
