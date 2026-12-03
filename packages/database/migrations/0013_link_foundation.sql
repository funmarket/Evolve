-- Canonical direct conversations; all browser access is through authenticated API projections.
BEGIN;
CREATE SCHEMA social;
CREATE SCHEMA link;
REVOKE ALL ON SCHEMA social,link FROM PUBLIC;
GRANT USAGE ON SCHEMA link TO evolve_runtime;
CREATE TABLE social.blocks (
 actor_id uuid NOT NULL REFERENCES identity.accounts(id),
 peer_id uuid NOT NULL REFERENCES identity.accounts(id),
 created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor_id,peer_id), CHECK(actor_id<>peer_id)
);
CREATE TABLE link.contact_references (
 actor_id uuid PRIMARY KEY REFERENCES identity.accounts(id),
 reference uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()
);
CREATE TABLE link.threads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 scope text NOT NULL DEFAULT 'direct' CHECK(scope='direct'),
 requester uuid NOT NULL REFERENCES identity.accounts(id),
 recipient uuid NOT NULL REFERENCES identity.accounts(id),
 low_actor uuid GENERATED ALWAYS AS(LEAST(requester,recipient)) STORED,
 high_actor uuid GENERATED ALWAYS AS(GREATEST(requester,recipient)) STORED,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','accepted','declined')),
 created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(low_actor,high_actor),CHECK(requester<>recipient)
);
CREATE INDEX link_requester_recent ON link.threads(requester,updated_at DESC,id DESC);
CREATE INDEX link_recipient_recent ON link.threads(recipient,updated_at DESC,id DESC);
CREATE TABLE link.messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 thread_id uuid NOT NULL REFERENCES link.threads(id),
 sender uuid NOT NULL REFERENCES identity.accounts(id),
 nonce uuid NOT NULL,
 body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 2000 AND body ~ '[^[:space:]]'),
 created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(thread_id,sender,nonce)
);
CREATE INDEX link_message_recent ON link.messages(thread_id,created_at DESC,id DESC);
ALTER TABLE link.contact_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE link.threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE link.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE social.blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA social,link FROM PUBLIC,evolve_runtime;

CREATE FUNCTION link.actor() RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT NULLIF(current_setting('evolve.actor_id',true),'')::uuid
$$;
CREATE FUNCTION link.active(a uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM identity.accounts WHERE id=a AND state='active')
$$;
CREATE FUNCTION social.blocked(a uuid,b uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM social.blocks WHERE (actor_id=a AND peer_id=b) OR (actor_id=b AND peer_id=a))
$$;
CREATE FUNCTION link.pair_lock(a uuid,b uuid) RETURNS void LANGUAGE sql VOLATILE SET search_path='' AS $$
 SELECT pg_advisory_xact_lock(hashtextextended('link:'||LEAST(a,b)::text||':'||GREATEST(a,b)::text,0))
$$;
CREATE FUNCTION link.thread_card(t link.threads,a uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',t.id,'state',t.state,'incoming',t.recipient=a,'createdAt',t.created_at,'updatedAt',t.updated_at)
$$;
CREATE FUNCTION link.message_card(m link.messages,a uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',m.id,'body',m.body,'isMine',m.sender=a,'createdAt',m.created_at)
$$;

CREATE FUNCTION link.read(p_op text,p_id uuid,p_time timestamptz,p_cursor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=link.actor(); t link.threads%ROWTYPE; result jsonb;
BEGIN
 IF NOT link.active(a) THEN RETURN NULL; END IF;
 IF p_op='reference' THEN
  RETURN jsonb_build_object('reference',(SELECT reference FROM link.contact_references WHERE actor_id=a));
 END IF;
 IF p_op='blocks' THEN
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id',q.id,'createdAt',q.created_at) ORDER BY q.created_at DESC,q.id DESC),'[]') INTO result
  FROM (
   SELECT th.id,bl.created_at FROM social.blocks bl JOIN link.threads th
    ON th.low_actor=LEAST(bl.actor_id,bl.peer_id) AND th.high_actor=GREATEST(bl.actor_id,bl.peer_id)
   WHERE bl.actor_id=a AND (p_time IS NULL OR (bl.created_at,th.id)<(p_time,p_cursor))
   ORDER BY bl.created_at DESC,th.id DESC LIMIT 26
  ) q;
  RETURN result;
 END IF;
 IF p_op='list' THEN
  SELECT COALESCE(jsonb_agg(link.thread_card(q,a) ORDER BY q.updated_at DESC,q.id DESC),'[]') INTO result
  FROM (
   SELECT th.* FROM link.threads th
   WHERE a IN(th.requester,th.recipient)
     AND link.active(CASE WHEN a=th.requester THEN th.recipient ELSE th.requester END)
     AND NOT social.blocked(th.requester,th.recipient)
     AND (p_time IS NULL OR (th.updated_at,th.id)<(p_time,p_cursor))
   ORDER BY th.updated_at DESC,th.id DESC LIMIT 26
  ) q;
  RETURN result;
 END IF;
 SELECT * INTO t FROM link.threads th WHERE th.id=p_id AND a IN(th.requester,th.recipient)
  AND link.active(CASE WHEN a=th.requester THEN th.recipient ELSE th.requester END)
  AND NOT social.blocked(th.requester,th.recipient);
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF p_op='thread' THEN RETURN link.thread_card(t,a); END IF;
 IF p_op<>'messages' OR t.state<>'accepted' THEN RETURN NULL; END IF;
 SELECT COALESCE(jsonb_agg(link.message_card(q,a) ORDER BY q.created_at DESC,q.id DESC),'[]') INTO result
 FROM (
  SELECT m.* FROM link.messages m WHERE m.thread_id=t.id
   AND (p_time IS NULL OR (m.created_at,m.id)<(p_time,p_cursor))
  ORDER BY m.created_at DESC,m.id DESC LIMIT 26
 ) q;
 RETURN result;
END
$$;

CREATE FUNCTION link.write(p_op text,p_id uuid,p_accept boolean,p_body text,p_nonce uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=link.actor(); b uuid; t link.threads%ROWTYPE; m link.messages%ROWTYPE;
BEGIN
 IF NOT link.active(a) THEN RETURN NULL; END IF;
 IF p_op='reference' THEN
  INSERT INTO link.contact_references(actor_id) VALUES(a) ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('reference',(SELECT reference FROM link.contact_references WHERE actor_id=a));
 ELSIF p_op='revoke_reference' THEN
  DELETE FROM link.contact_references WHERE actor_id=a;
  RETURN jsonb_build_object('reference',NULL);
 ELSIF p_op='request' THEN
  SELECT actor_id INTO b FROM link.contact_references WHERE reference=p_id FOR SHARE;
  IF NOT FOUND OR b=a OR NOT link.active(b) THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('link:requests:'||a::text,0));
  PERFORM link.pair_lock(a,b);
  IF social.blocked(a,b) THEN RETURN NULL; END IF;
  SELECT * INTO t FROM link.threads WHERE low_actor=LEAST(a,b) AND high_actor=GREATEST(a,b);
  IF NOT FOUND THEN
   IF (SELECT count(*) FROM link.threads WHERE requester=a AND created_at>clock_timestamp()-interval '24 hours')>=10 THEN
    RETURN jsonb_build_object('limit',true);
   END IF;
   INSERT INTO link.threads(requester,recipient) VALUES(a,b) RETURNING * INTO t;
  END IF;
  RETURN link.thread_card(t,a);
 END IF;

 SELECT * INTO t FROM link.threads WHERE id=p_id AND a IN(requester,recipient);
 IF NOT FOUND THEN RETURN NULL; END IF;
 b:=CASE WHEN a=t.requester THEN t.recipient ELSE t.requester END;
 PERFORM link.pair_lock(a,b);
 SELECT * INTO t FROM link.threads WHERE id=p_id;
 IF p_op='block' THEN
  INSERT INTO social.blocks(actor_id,peer_id) VALUES(a,b) ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('blocked',true);
 ELSIF p_op='unblock' THEN
  DELETE FROM social.blocks WHERE actor_id=a AND peer_id=b;
  RETURN jsonb_build_object('blocked',false);
 END IF;
 IF NOT link.active(b) OR social.blocked(a,b) THEN RETURN NULL; END IF;
 IF p_op='decision' THEN
  IF a<>t.recipient OR p_accept IS NULL THEN RETURN NULL; END IF;
  IF t.state='pending' THEN
   UPDATE link.threads SET state=CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END,updated_at=clock_timestamp()
    WHERE id=p_id RETURNING * INTO t;
  ELSIF (p_accept AND t.state<>'accepted') OR (NOT p_accept AND t.state<>'declined') THEN RETURN NULL;
  END IF;
  RETURN link.thread_card(t,a);
 ELSIF p_op='send' AND t.state='accepted' AND p_nonce IS NOT NULL AND p_body IS NOT NULL THEN
  SELECT * INTO m FROM link.messages WHERE thread_id=p_id AND sender=a AND nonce=p_nonce;
  IF FOUND THEN
   IF m.body<>p_body THEN RETURN jsonb_build_object('conflict',true); END IF;
   RETURN link.message_card(m,a);
  END IF;
  IF (SELECT count(*) FROM link.messages WHERE thread_id=p_id AND sender=a AND created_at>clock_timestamp()-interval '1 minute')>=30 THEN
   RETURN jsonb_build_object('limit',true);
  END IF;
  INSERT INTO link.messages(thread_id,sender,nonce,body) VALUES(p_id,a,p_nonce,p_body) RETURNING * INTO m;
  UPDATE link.threads SET updated_at=m.created_at WHERE id=p_id;
  RETURN link.message_card(m,a);
 END IF;
 RETURN NULL;
END
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA social,link FROM PUBLIC,evolve_runtime;
-- Supabase browser roles receive no schema/table/operation privileges even if defaults change.
DO $$
DECLARE role_name text;
BEGIN
 FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
   EXECUTE format('REVOKE ALL ON SCHEMA social,link FROM %I',role_name);
   EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA social,link FROM %I',role_name);
   EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA social,link FROM %I',role_name);
  END IF;
 END LOOP;
END
$$;
GRANT EXECUTE ON FUNCTION link.read(text,uuid,timestamptz,uuid),link.write(text,uuid,boolean,text,uuid) TO evolve_runtime;
COMMIT;
