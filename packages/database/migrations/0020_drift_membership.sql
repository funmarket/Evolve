-- Internal membership for the one standing Drift room. No HTTP or realtime exposure.
BEGIN;

CREATE SCHEMA drift;
REVOKE ALL ON SCHEMA drift FROM PUBLIC;
GRANT USAGE ON SCHEMA drift TO evolve_runtime;

CREATE TABLE drift.standing_room (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 link_room_id uuid NOT NULL UNIQUE REFERENCES link.rooms(id)
);
ALTER TABLE drift.standing_room ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON drift.standing_room FROM PUBLIC,evolve_runtime;
WITH room AS (INSERT INTO link.rooms DEFAULT VALUES RETURNING id)
INSERT INTO drift.standing_room(link_room_id) SELECT id FROM room;

CREATE INDEX link_room_active_alias_lookup
 ON link.room_access(room_id,lower(alias),expires_at);
CREATE INDEX link_room_message_alias_lookup
 ON link.messages(room_id,lower(room_alias),expires_at) WHERE room_id IS NOT NULL;

-- Link owns its grant storage and synchronization. Only trusted feature-owner
-- functions can call this contract, inside the same database transaction.
CREATE FUNCTION link.room_grant_change(
 p_room uuid,p_actor uuid,p_action text,p_alias text,p_join_lifetime interval
) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 g link.room_access%ROWTYPE;
 at_time timestamptz;
 has_access boolean;
BEGIN
 IF NOT link.active(p_actor) OR p_room IS NULL OR p_action IS NULL
  OR p_action NOT IN ('current','join','rename','leave') THEN RETURN NULL; END IF;

 -- Serialize membership mutations so simultaneous claims cannot assign the
 -- same visible name. A read never takes the room-wide mutation lock.
 IF p_action <> 'current' THEN
  PERFORM 1 FROM link.rooms WHERE id=p_room FOR NO KEY UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO g FROM link.room_access WHERE room_id=p_room AND account_id=p_actor FOR UPDATE;
 ELSE
  SELECT * INTO g FROM link.room_access WHERE room_id=p_room AND account_id=p_actor;
 END IF;
 at_time := clock_timestamp();
 has_access := g.room_id IS NOT NULL AND g.expires_at>at_time;
 IF NOT link.active(p_actor) THEN RETURN NULL; END IF;

 IF p_action='leave' THEN
  DELETE FROM link.room_access WHERE room_id=p_room AND account_id=p_actor;
  RETURN jsonb_build_object('left',true);
 END IF;
 IF p_action='current' OR (p_action='join' AND has_access) THEN
  IF NOT has_access THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('roomId',p_room,'alias',g.alias,'expiresAt',g.expires_at);
 END IF;
 IF p_action='rename' AND NOT has_access THEN RETURN NULL; END IF;
 IF p_alias IS NULL OR p_alias !~ '^[A-Za-z0-9_]{2,32}$' THEN
  RETURN jsonb_build_object('invalidAlias',true);
 END IF;
 IF EXISTS (
  SELECT 1 FROM link.room_access x WHERE x.room_id=p_room AND x.account_id<>p_actor
   AND x.expires_at>at_time AND lower(x.alias)=lower(p_alias)
 ) OR EXISTS (
  SELECT 1 FROM link.messages m WHERE m.room_id=p_room AND m.sender<>p_actor
   AND m.expires_at>at_time AND lower(m.room_alias)=lower(p_alias)
 ) THEN RETURN jsonb_build_object('aliasTaken',true); END IF;

 IF p_action='rename' THEN
  UPDATE link.room_access SET alias=p_alias WHERE room_id=p_room AND account_id=p_actor
   RETURNING * INTO g;
 ELSE
  INSERT INTO link.room_access(room_id,account_id,alias,expires_at)
   VALUES(p_room,p_actor,p_alias,at_time+p_join_lifetime)
   ON CONFLICT(room_id,account_id) DO UPDATE SET alias=EXCLUDED.alias,expires_at=EXCLUDED.expires_at
   RETURNING * INTO g;
 END IF;
 RETURN jsonb_build_object('roomId',p_room,'alias',g.alias,'expiresAt',g.expires_at);
END
$$;

CREATE FUNCTION drift.membership(p_action text,p_alias text) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT link.room_grant_change(r.link_room_id,link.actor(),p_action,p_alias,interval '3 hours')
 FROM drift.standing_room r
$$;

REVOKE ALL ON FUNCTION link.room_grant_change(uuid,uuid,text,text,interval) FROM PUBLIC,evolve_runtime;
REVOKE ALL ON FUNCTION drift.membership(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION drift.membership(text,text) TO evolve_runtime;
COMMIT;
