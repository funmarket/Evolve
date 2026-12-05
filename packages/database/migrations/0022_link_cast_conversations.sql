-- Link owns the anonymous Cast conversation scope and its messages.
BEGIN;

CREATE TABLE link.cast_chats (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 caster uuid NOT NULL REFERENCES identity.accounts(id),
 finder uuid NOT NULL REFERENCES identity.accounts(id),
 created_at timestamptz(3) NOT NULL,
 expires_at timestamptz(3) NOT NULL,
 CHECK(caster<>finder),
 CHECK(expires_at=created_at+interval '3 hours')
);
ALTER TABLE link.cast_chats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON link.cast_chats FROM PUBLIC,evolve_runtime;

-- Existing direct and room destinations are unchanged; each message still has
-- exactly one destination. Direct uniqueness and inbox queries are untouched.
ALTER TABLE link.messages
 ADD COLUMN cast_chat_id uuid REFERENCES link.cast_chats(id),
 DROP CONSTRAINT link_message_destination,
 ADD CONSTRAINT link_message_destination CHECK (
  (thread_id IS NOT NULL AND room_id IS NULL AND cast_chat_id IS NULL AND room_alias IS NULL AND expires_at IS NULL)
  OR (thread_id IS NULL AND room_id IS NOT NULL AND cast_chat_id IS NULL AND room_alias IS NOT NULL AND expires_at IS NOT NULL)
  OR (thread_id IS NULL AND room_id IS NULL AND cast_chat_id IS NOT NULL AND room_alias IS NULL AND expires_at IS NULL)
 );
CREATE UNIQUE INDEX link_cast_message_nonce ON link.messages(cast_chat_id,sender,nonce) WHERE cast_chat_id IS NOT NULL;
CREATE INDEX link_cast_message_order ON link.messages(cast_chat_id,created_at,id) WHERE cast_chat_id IS NOT NULL;

-- Trusted feature-owner transaction only. No runtime or browser grants.
CREATE FUNCTION link.open_cast_chat(
 p_caster uuid,p_finder uuid,p_nonce uuid,p_body text,p_at timestamptz
) RETURNS uuid LANGUAGE plpgsql SET search_path='' AS $$
DECLARE chat uuid;
BEGIN
 INSERT INTO link.cast_chats(caster,finder,created_at,expires_at)
 VALUES(p_caster,p_finder,p_at,p_at+interval '3 hours') RETURNING id INTO chat;
 INSERT INTO link.messages(cast_chat_id,sender,nonce,body,created_at)
 VALUES(chat,p_caster,p_nonce,p_body,p_at);
 RETURN chat;
END
$$;

CREATE FUNCTION link.read_cast_chat(p_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH actor AS (SELECT link.actor() AS id)
 SELECT jsonb_build_object('id',chat.id,'expiresAt',chat.expires_at,
  'peerAlias',CASE WHEN a.id=chat.caster THEN 'BottleFinder' ELSE 'BottleCaster' END,
  'firstMessage',jsonb_build_object('id',m.id,'body',m.body,'createdAt',m.created_at,'isMine',m.sender=a.id))
 FROM link.cast_chats chat
 CROSS JOIN actor a
 CROSS JOIN LATERAL (
  SELECT x.id,x.body,x.created_at,x.sender FROM link.messages x
  WHERE x.cast_chat_id=chat.id ORDER BY x.created_at,x.id LIMIT 1
 ) m
 WHERE chat.id=p_id AND a.id IN(chat.caster,chat.finder)
  AND chat.expires_at>statement_timestamp()
  AND link.active(chat.caster) AND link.active(chat.finder)
  AND NOT social.blocked(chat.caster,chat.finder)
$$;

REVOKE ALL ON FUNCTION link.open_cast_chat(uuid,uuid,uuid,text,timestamptz) FROM PUBLIC,evolve_runtime;
REVOKE ALL ON FUNCTION link.read_cast_chat(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION link.read_cast_chat(uuid) TO evolve_runtime;
COMMIT;
