-- Durable in-app events only. No older rows are backfilled; no external transport.
BEGIN;
CREATE SCHEMA notifications;
REVOKE ALL ON SCHEMA notifications FROM PUBLIC;
GRANT USAGE ON SCHEMA notifications TO evolve_runtime;
CREATE TABLE notifications.items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 recipient uuid NOT NULL REFERENCES identity.accounts(id),
 thread_id uuid NOT NULL REFERENCES link.threads(id),
 event_type text NOT NULL CHECK(event_type IN('link_request','link_accepted','link_message')),
 event_id uuid NOT NULL,
 created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
 read_at timestamptz(3),
 dismissed_at timestamptz(3),
 UNIQUE(recipient,event_type,event_id)
);
CREATE INDEX notifications_recent ON notifications.items(recipient,created_at DESC,id DESC) WHERE dismissed_at IS NULL;
CREATE INDEX notifications_unread ON notifications.items(recipient,thread_id) WHERE read_at IS NULL AND dismissed_at IS NULL;
CREATE INDEX notifications_thread ON notifications.items(thread_id) WHERE dismissed_at IS NULL;
ALTER TABLE notifications.items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA notifications FROM PUBLIC,evolve_runtime;

-- Link is the sole producer for this packet. The durable row commits with the authoritative write.
CREATE FUNCTION notifications.capture_thread() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.scope='direct' AND NEW.state='pending' THEN
   INSERT INTO notifications.items(recipient,thread_id,event_type,event_id)
    VALUES(NEW.recipient,NEW.id,'link_request',NEW.id) ON CONFLICT DO NOTHING;
  END IF;
 ELSIF OLD.state='pending' AND NEW.state<>'pending' AND NEW.scope='direct' THEN
  UPDATE notifications.items SET dismissed_at=clock_timestamp()
   WHERE thread_id=NEW.id AND event_type='link_request' AND dismissed_at IS NULL;
  IF NEW.state='accepted' THEN
   INSERT INTO notifications.items(recipient,thread_id,event_type,event_id)
    VALUES(NEW.requester,NEW.id,'link_accepted',NEW.id) ON CONFLICT DO NOTHING;
  END IF;
 END IF;
 RETURN NEW;
END
$$;
CREATE TRIGGER link_notification_thread AFTER INSERT OR UPDATE OF state ON link.threads
 FOR EACH ROW EXECUTE FUNCTION notifications.capture_thread();

CREATE FUNCTION notifications.capture_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO notifications.items(recipient,thread_id,event_type,event_id)
 SELECT CASE WHEN NEW.sender=t.requester THEN t.recipient ELSE t.requester END,t.id,'link_message',NEW.id
 FROM link.threads t WHERE t.id=NEW.thread_id AND t.scope='direct' AND t.state='accepted'
 AND NEW.sender IN(t.requester,t.recipient) ON CONFLICT DO NOTHING;
 RETURN NEW;
END
$$;
CREATE TRIGGER link_notification_message AFTER INSERT ON link.messages
 FOR EACH ROW EXECUTE FUNCTION notifications.capture_message();

CREATE FUNCTION notifications.dismiss_blocked_thread() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE notifications.items n SET dismissed_at=clock_timestamp() FROM link.threads t
 WHERE t.id=n.thread_id AND t.low_actor=LEAST(NEW.actor_id,NEW.peer_id)
 AND t.high_actor=GREATEST(NEW.actor_id,NEW.peer_id) AND n.dismissed_at IS NULL;
 RETURN NEW;
END
$$;
CREATE TRIGGER link_notification_block AFTER INSERT ON social.blocks
 FOR EACH ROW EXECUTE FUNCTION notifications.dismiss_blocked_thread();

-- Reuse current Link participant/eligibility policy; no other producer or arbitrary URL is exposed.
CREATE FUNCTION notifications.visible_state(p_thread uuid,p_kind text) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT COALESCE((link.read('thread',p_thread,NULL,NULL)->>'state')=
  CASE WHEN p_kind='link_request' THEN 'pending' ELSE 'accepted' END,false)
$$;

CREATE FUNCTION notifications.read(p_op text,p_time timestamptz,p_cursor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=link.actor(); result jsonb;
BEGIN
 IF NOT link.active(a) THEN RETURN NULL; END IF;
 IF p_op='count' THEN
  SELECT jsonb_build_object('unread',count(*)) INTO result
   FROM notifications.items n WHERE n.recipient=a AND n.read_at IS NULL AND n.dismissed_at IS NULL
    AND notifications.visible_state(n.thread_id,n.event_type);
  RETURN result;
 END IF;
 IF p_op<>'list' THEN RETURN NULL; END IF;
 SELECT COALESCE(jsonb_agg(jsonb_build_object(
  'id',q.id,'kind',q.event_type,'createdAt',q.created_at,'readAt',q.read_at,
  'destination',jsonb_build_object('kind','link','id',q.thread_id)
 ) ORDER BY q.created_at DESC,q.id DESC),'[]') INTO result FROM (
  SELECT n.id,n.event_type,n.created_at,n.read_at,n.thread_id FROM notifications.items n
   WHERE n.recipient=a AND n.dismissed_at IS NULL
    AND (p_time IS NULL OR (n.created_at,n.id)<(p_time,p_cursor))
    AND notifications.visible_state(n.thread_id,n.event_type)
   ORDER BY n.created_at DESC,n.id DESC LIMIT 26
 ) q;
 RETURN result;
END
$$;
CREATE FUNCTION notifications.mark_read(p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=link.actor(); done_at timestamptz;
BEGIN
 IF NOT link.active(a) THEN RETURN NULL; END IF;
 UPDATE notifications.items n SET read_at=COALESCE(n.read_at,clock_timestamp())
  WHERE n.id=p_id AND n.recipient=a AND n.dismissed_at IS NULL
   AND notifications.visible_state(n.thread_id,n.event_type)
  RETURNING n.read_at INTO done_at;
 RETURN CASE WHEN FOUND THEN jsonb_build_object('readAt',done_at) ELSE NULL END;
END
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA notifications FROM PUBLIC,evolve_runtime;
DO $$
DECLARE role_name text;
BEGIN
 FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
   EXECUTE format('REVOKE ALL ON SCHEMA notifications FROM %I',role_name);
   EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA notifications FROM %I',role_name);
   EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA notifications FROM %I',role_name);
  END IF;
 END LOOP;
END
$$;
GRANT EXECUTE ON FUNCTION notifications.read(text,timestamptz,uuid),notifications.mark_read(uuid) TO evolve_runtime;
COMMIT;
