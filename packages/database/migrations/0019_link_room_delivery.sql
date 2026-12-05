-- Internal Link delivery for room conversations. No room is provisioned or enabled by this migration.
BEGIN;

CREATE TABLE link.rooms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);

-- The feature owner decides when to issue or revoke a delivery grant.
-- No browser or runtime role can issue grants by writing this table.
CREATE TABLE link.room_access (
 room_id uuid NOT NULL REFERENCES link.rooms(id),
 account_id uuid NOT NULL REFERENCES identity.accounts(id),
 alias text NOT NULL CHECK (alias ~ '^[A-Za-z0-9_]{2,32}$'),
 expires_at timestamptz(3) NOT NULL,
 PRIMARY KEY (room_id, account_id)
);

ALTER TABLE link.messages
 ALTER COLUMN thread_id DROP NOT NULL,
 ADD COLUMN room_id uuid REFERENCES link.rooms(id),
 ADD COLUMN room_alias text,
 ADD COLUMN expires_at timestamptz(3),
 ADD CONSTRAINT link_message_destination CHECK (
  (thread_id IS NOT NULL AND room_id IS NULL AND room_alias IS NULL AND expires_at IS NULL)
  OR (thread_id IS NULL AND room_id IS NOT NULL AND room_alias IS NOT NULL AND expires_at IS NOT NULL)
 );
CREATE UNIQUE INDEX link_room_message_nonce ON link.messages(room_id,sender,nonce) WHERE room_id IS NOT NULL;
CREATE INDEX link_room_message_recent ON link.messages(room_id,created_at DESC,id DESC) WHERE room_id IS NOT NULL;
CREATE INDEX link_room_sender_recent ON link.messages(room_id,sender,created_at DESC) WHERE room_id IS NOT NULL;
ALTER TABLE link.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE link.room_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON link.rooms,link.room_access FROM PUBLIC,evolve_runtime;

CREATE FUNCTION link.room_card(m link.messages,a uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',m.id,'body',m.body,'alias',m.room_alias,
  'isMine',m.sender=a,'createdAt',m.created_at,'expiresAt',m.expires_at)
$$;

CREATE FUNCTION link.room_read(p_room uuid,p_time timestamptz,p_cursor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=link.actor(); result jsonb;
BEGIN
 IF NOT link.active(a) OR NOT EXISTS (
  SELECT 1 FROM link.room_access WHERE room_id=p_room AND account_id=a AND expires_at>statement_timestamp()
 ) THEN RETURN NULL; END IF;
 IF (p_time IS NULL) <> (p_cursor IS NULL) THEN RETURN NULL; END IF;
 SELECT COALESCE(jsonb_agg(link.room_card(q,a) ORDER BY q.created_at DESC,q.id DESC),'[]') INTO result
 FROM (
  SELECT m.* FROM link.messages m
  WHERE m.room_id=p_room AND m.expires_at>statement_timestamp()
   AND link.active(m.sender) AND NOT social.blocked(a,m.sender)
   AND (p_time IS NULL OR (m.created_at,m.id)<(p_time,p_cursor))
  ORDER BY m.created_at DESC,m.id DESC LIMIT 26
 ) q;
 RETURN result;
END
$$;

CREATE FUNCTION link.room_send(p_room uuid,p_body text,p_nonce uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=link.actor(); g link.room_access%ROWTYPE; m link.messages%ROWTYPE; now_at timestamptz;
BEGIN
 IF NOT link.active(a) OR p_room IS NULL OR p_body IS NULL OR p_nonce IS NULL
  OR char_length(p_body) NOT BETWEEN 1 AND 2000 OR p_body !~ '[^[:space:]]'
  OR translate(p_body,E'\n\t','') ~ '[[:cntrl:]]' THEN RETURN NULL; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('link:room:'||p_room::text||':'||a::text,0));
 SELECT * INTO g FROM link.room_access WHERE room_id=p_room AND account_id=a FOR SHARE;
 now_at := clock_timestamp();
 IF NOT FOUND OR g.expires_at<=now_at OR NOT link.active(a) THEN RETURN NULL; END IF;
 SELECT * INTO m FROM link.messages WHERE room_id=p_room AND sender=a AND nonce=p_nonce;
 IF FOUND THEN
  IF m.expires_at<=now_at THEN RETURN NULL; END IF;
  IF m.body<>p_body THEN RETURN jsonb_build_object('conflict',true); END IF;
  RETURN link.room_card(m,a);
 END IF;
 IF (SELECT count(*) FROM link.messages WHERE room_id=p_room AND sender=a AND created_at>now_at-interval '1 minute')>=30
 THEN RETURN jsonb_build_object('limit',true); END IF;
 INSERT INTO link.messages(room_id,sender,nonce,body,room_alias,created_at,expires_at)
 VALUES(p_room,a,p_nonce,p_body,g.alias,now_at,now_at+interval '3 hours')
 RETURNING * INTO m;
 RETURN link.room_card(m,a);
END
$$;

REVOKE ALL ON FUNCTION link.room_card(link.messages,uuid),link.room_read(uuid,timestamptz,uuid),
 link.room_send(uuid,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION link.room_read(uuid,timestamptz,uuid),link.room_send(uuid,text,uuid) TO evolve_runtime;
COMMIT;
