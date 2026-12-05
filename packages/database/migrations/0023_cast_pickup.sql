-- Cast owns eligibility and the one-time claim, not the Link conversation.
BEGIN;

ALTER TABLE cast_pool.bottles
 ADD COLUMN claimed_by uuid REFERENCES identity.accounts(id),
 ADD COLUMN chat_id uuid UNIQUE REFERENCES link.cast_chats(id),
 ADD CONSTRAINT cast_claim_complete CHECK (
  (claimed_by IS NULL AND chat_id IS NULL)
  OR (claimed_by IS NOT NULL AND chat_id IS NOT NULL AND claimed_by<>caster_id)
 );

CREATE OR REPLACE FUNCTION cast_pool.availability() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH actor AS (SELECT link.actor() AS id)
 SELECT (
  SELECT jsonb_build_object('count',count(*),'nextExpiry',min(b.expires_at))
  FROM cast_pool.bottles b
  WHERE b.chat_id IS NULL AND b.expires_at>statement_timestamp() AND b.caster_id<>a.id
   AND link.active(b.caster_id) AND NOT social.blocked(a.id,b.caster_id)
 )
 FROM actor a WHERE link.active(a.id)
$$;

CREATE FUNCTION cast_pool.pick_up(p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 a uuid:=link.actor();
 bottle cast_pool.bottles%ROWTYPE;
 chat uuid;
 picked_at timestamptz(3);
BEGIN
 IF p_id IS NULL OR NOT link.active(a) THEN RETURN NULL; END IF;
 SELECT * INTO bottle FROM cast_pool.bottles WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR bottle.caster_id=a THEN RETURN NULL; END IF;
 IF bottle.chat_id IS NOT NULL THEN
  IF bottle.claimed_by<>a THEN RETURN NULL; END IF;
  RETURN link.read_cast_chat(bottle.chat_id);
 END IF;

 -- Recheck eligibility after row and pair locks; canonical block writes take
 -- the same pair lock. No visible claim can precede Link's first message.
 PERFORM link.pair_lock(a,bottle.caster_id);
 IF NOT link.active(a) OR NOT link.active(bottle.caster_id)
  OR social.blocked(a,bottle.caster_id) THEN RETURN NULL; END IF;
 IF bottle.expires_at<=clock_timestamp() THEN RETURN NULL; END IF;
 picked_at:=clock_timestamp();
 chat:=link.open_cast_chat(bottle.caster_id,a,bottle.id,bottle.body,picked_at);
 UPDATE cast_pool.bottles SET claimed_by=a,chat_id=chat WHERE id=bottle.id;
 RETURN link.read_cast_chat(chat);
END
$$;
REVOKE ALL ON FUNCTION cast_pool.pick_up(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cast_pool.pick_up(uuid) TO evolve_runtime;
COMMIT;
