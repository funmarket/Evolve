-- Internal Cast pool only. No HTTP routes or claim writer in this migration.
BEGIN;

CREATE SCHEMA cast_pool;
REVOKE ALL ON SCHEMA cast_pool FROM PUBLIC;
GRANT USAGE ON SCHEMA cast_pool TO evolve_runtime;

CREATE TABLE cast_pool.bottles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 caster_id uuid NOT NULL REFERENCES identity.accounts(id),
 nonce uuid NOT NULL,
 body text NOT NULL CHECK (
  char_length(body) BETWEEN 1 AND 240 AND body ~ '[^[:space:]]'
  AND translate(body,E'\n\t','') !~ '[[:cntrl:]]'
 ),
 created_at timestamptz(3) NOT NULL,
 expires_at timestamptz(3) NOT NULL,
 UNIQUE(caster_id,nonce),
 CHECK(expires_at=created_at+interval '12 hours')
);
CREATE INDEX cast_bottles_expiry ON cast_pool.bottles(expires_at);
CREATE INDEX cast_bottles_recent_caster ON cast_pool.bottles(caster_id,created_at DESC);
ALTER TABLE cast_pool.bottles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON cast_pool.bottles FROM PUBLIC,evolve_runtime;

-- Only the authenticated actor is used; no room, account or source parameters.
CREATE FUNCTION cast_pool.availability() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH actor AS (SELECT link.actor() AS id)
 SELECT (
  SELECT jsonb_build_object('count',count(*),'nextExpiry',min(b.expires_at))
  FROM cast_pool.bottles b
  WHERE b.expires_at>statement_timestamp() AND b.caster_id<>a.id
   AND link.active(b.caster_id) AND NOT social.blocked(a.id,b.caster_id)
 )
 FROM actor a WHERE link.active(a.id)
$$;

CREATE FUNCTION cast_pool.launch(p_body text,p_nonce uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 a uuid:=link.actor();
 line text:=btrim(replace(replace(p_body,E'\r\n',E'\n'),E'\r',E'\n'),E' \n\t');
 b cast_pool.bottles%ROWTYPE;
 sent_at timestamptz(3);
BEGIN
 IF NOT link.active(a) OR p_nonce IS NULL OR line IS NULL
  OR char_length(line) NOT BETWEEN 1 AND 240 OR line !~ '[^[:space:]]'
  OR translate(line,E'\n\t','') ~ '[[:cntrl:]]' THEN RETURN NULL; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cast:launch:'||a::text,0));
 IF NOT link.active(a) THEN RETURN NULL; END IF;
 SELECT * INTO b FROM cast_pool.bottles WHERE caster_id=a AND nonce=p_nonce;
 IF FOUND THEN
  IF b.body<>line THEN RETURN jsonb_build_object('conflict',true); END IF;
 ELSE
  sent_at:=clock_timestamp();
  IF (SELECT count(*) FROM cast_pool.bottles WHERE caster_id=a AND created_at>sent_at-interval '1 hour')>=6
  THEN RETURN jsonb_build_object('limit',true); END IF;
  INSERT INTO cast_pool.bottles(caster_id,nonce,body,created_at,expires_at)
  VALUES(a,p_nonce,line,sent_at,sent_at+interval '12 hours') RETURNING * INTO b;
 END IF;
 RETURN jsonb_build_object('id',b.id,'createdAt',b.created_at,'expiresAt',b.expires_at);
END
$$;

REVOKE ALL ON FUNCTION cast_pool.availability(),cast_pool.launch(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cast_pool.availability(),cast_pool.launch(text,uuid) TO evolve_runtime;
COMMIT;
