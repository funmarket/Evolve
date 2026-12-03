-- Narrow database entry points. The API supplies the verified actor transaction context.
BEGIN;
CREATE FUNCTION worlds.actor() RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT NULLIF(current_setting('evolve.actor_id',true),'')::uuid
$$;
CREATE FUNCTION worlds.active(a uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM identity.accounts WHERE id=a AND state='active')
$$;
CREATE FUNCTION worlds.role_of(w worlds.communities,a uuid) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE
  WHEN NOT worlds.active(a) OR NOT worlds.active(w.owner) OR social.blocked(a,w.owner) THEN NULL
  WHEN a=w.owner THEN 'owner'
  WHEN EXISTS(SELECT 1 FROM worlds.memberships m WHERE m.world_id=w.id AND m.applicant=a AND m.state='active') THEN 'member'
  WHEN w.visibility='public' THEN 'visitor'
  ELSE NULL END
$$;
CREATE FUNCTION worlds.card(w worlds.communities,a uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',w.id,'name',w.name,'summary',w.summary,'visibility',w.visibility,'role',worlds.role_of(w,a),'createdAt',w.created_at)
$$;
CREATE FUNCTION worlds.application_card(m worlds.memberships) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',m.id,'state',m.state,'createdAt',m.created_at)
$$;

CREATE FUNCTION worlds.read(p_view text,p_world uuid,p_time timestamptz,p_cursor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=worlds.actor(); w worlds.communities%ROWTYPE; result jsonb;
BEGIN
 IF NOT worlds.active(a) THEN RETURN NULL; END IF;
 IF p_view IN('catalog','mine') THEN
  SELECT COALESCE(jsonb_agg(worlds.card(q,a) ORDER BY q.created_at DESC,q.id DESC),'[]') INTO result
  FROM (
   SELECT c.* FROM worlds.communities c WHERE
    ((p_view='catalog' AND c.visibility='public') OR (p_view='mine' AND worlds.role_of(c,a) IN('owner','member')))
    AND worlds.role_of(c,a) IS NOT NULL AND (p_time IS NULL OR (c.created_at,c.id)<(p_time,p_cursor))
   ORDER BY c.created_at DESC,c.id DESC LIMIT 26
  ) q;
  RETURN result;
 END IF;
 IF p_view='applications' THEN
  SELECT COALESCE(jsonb_agg(worlds.application_card(q) ORDER BY q.created_at DESC,q.id DESC),'[]') INTO result
  FROM (
   SELECT m.* FROM worlds.memberships m WHERE m.applicant=a AND (p_time IS NULL OR (m.created_at,m.id)<(p_time,p_cursor))
   ORDER BY m.created_at DESC,m.id DESC LIMIT 26
  ) q;
  RETURN result;
 END IF;
 SELECT * INTO w FROM worlds.communities WHERE id=p_world;
 IF NOT FOUND OR worlds.role_of(w,a) IS NULL THEN RETURN NULL; END IF;
 IF p_view='world' THEN RETURN worlds.card(w,a); END IF;
 IF p_view<>'requests' OR w.owner<>a THEN RETURN NULL; END IF;
 SELECT COALESCE(jsonb_agg(worlds.application_card(q)||jsonb_build_object('note',q.note) ORDER BY q.created_at DESC,q.id DESC),'[]') INTO result
 FROM (
  SELECT m.* FROM worlds.memberships m WHERE m.world_id=w.id AND m.state IN('pending','active')
  AND NOT social.blocked(a,m.applicant) AND (p_time IS NULL OR (m.created_at,m.id)<(p_time,p_cursor))
  ORDER BY m.created_at DESC,m.id DESC LIMIT 26
 ) q;
 RETURN result;
END $$;

CREATE FUNCTION worlds.create_community(p_name text,p_summary text,p_visibility text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=worlds.actor(); w worlds.communities%ROWTYPE;
BEGIN
 IF NOT worlds.active(a) THEN RETURN NULL; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('world:create:'||a::text,0));
 IF (SELECT count(*) FROM worlds.communities WHERE owner=a AND created_at>clock_timestamp()-interval '24 hours')>=5 THEN
  RETURN jsonb_build_object('limit',true);
 END IF;
 INSERT INTO worlds.communities(owner,name,summary,visibility) VALUES(a,p_name,p_summary,p_visibility) RETURNING * INTO w;
 RETURN worlds.card(w,a);
END $$;

CREATE FUNCTION worlds.manage_invite(p_world uuid,p_issue boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=worlds.actor(); w worlds.communities%ROWTYPE; i worlds.invites%ROWTYPE;
BEGIN
 IF NOT worlds.active(a) THEN RETURN NULL; END IF;
 SELECT * INTO w FROM worlds.communities WHERE id=p_world AND owner=a FOR UPDATE;
 IF NOT FOUND OR w.visibility<>'private' THEN RETURN NULL; END IF;
 IF NOT p_issue THEN
  DELETE FROM worlds.invites WHERE world_id=w.id;
  RETURN jsonb_build_object('revoked',true);
 END IF;
 INSERT INTO worlds.invites(world_id) VALUES(w.id) ON CONFLICT(world_id)
  DO UPDATE SET code=gen_random_uuid(),expires_at=clock_timestamp()+interval '24 hours',used_by=NULL RETURNING * INTO i;
 RETURN jsonb_build_object('code',i.code,'expiresAt',i.expires_at);
END $$;

CREATE FUNCTION worlds.request_membership(p_world uuid,p_code uuid,p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=worlds.actor(); key uuid:=p_world; w worlds.communities%ROWTYPE; i worlds.invites%ROWTYPE; m worlds.memberships%ROWTYPE;
BEGIN
 IF NOT worlds.active(a) OR (p_world IS NULL)=(p_code IS NULL) THEN RETURN NULL; END IF;
 IF p_code IS NOT NULL THEN
  SELECT world_id INTO key FROM worlds.invites WHERE code=p_code;
  IF NOT FOUND THEN RETURN NULL; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('world:request:'||a::text,0));
 SELECT * INTO w FROM worlds.communities WHERE id=key FOR UPDATE;
 IF NOT FOUND OR a=w.owner OR NOT worlds.active(w.owner) OR social.blocked(a,w.owner) THEN RETURN NULL; END IF;
 IF p_code IS NOT NULL THEN
  SELECT * INTO i FROM worlds.invites WHERE world_id=w.id AND code=p_code FOR UPDATE;
  IF NOT FOUND OR w.visibility<>'private' OR (i.used_by IS NOT NULL AND i.used_by<>a)
   OR (i.used_by IS NULL AND i.expires_at<=clock_timestamp()) THEN RETURN NULL; END IF;
 ELSIF w.visibility<>'public' THEN RETURN NULL;
 END IF;
 SELECT * INTO m FROM worlds.memberships WHERE world_id=w.id AND applicant=a;
 IF FOUND THEN RETURN worlds.application_card(m); END IF;
 IF (SELECT count(*) FROM worlds.memberships WHERE applicant=a AND created_at>clock_timestamp()-interval '24 hours')>=10 THEN
  RETURN jsonb_build_object('limit',true);
 END IF;
 INSERT INTO worlds.memberships(world_id,applicant,note) VALUES(w.id,a,p_note) RETURNING * INTO m;
 IF p_code IS NOT NULL THEN UPDATE worlds.invites SET used_by=a WHERE world_id=w.id; END IF;
 RETURN worlds.application_card(m);
END $$;

CREATE FUNCTION worlds.decide_membership(p_world uuid,p_request uuid,p_action text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=worlds.actor(); w worlds.communities%ROWTYPE; m worlds.memberships%ROWTYPE; target_state text; prior_state text;
BEGIN
 IF NOT worlds.active(a) THEN RETURN NULL; END IF;
 SELECT * INTO w FROM worlds.communities WHERE id=p_world AND owner=a FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO m FROM worlds.memberships WHERE id=p_request AND world_id=w.id FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 CASE p_action
  WHEN 'approve' THEN
   IF NOT worlds.active(m.applicant) OR social.blocked(a,m.applicant) THEN RETURN NULL; END IF;
   target_state:='active';prior_state:='pending';
  WHEN 'decline' THEN target_state:='declined';prior_state:='pending';
  WHEN 'revoke' THEN target_state:='revoked';prior_state:='active';
  ELSE RETURN NULL;
 END CASE;
 IF m.state=target_state THEN RETURN worlds.application_card(m); END IF;
 IF m.state<>prior_state THEN RETURN NULL; END IF;
 UPDATE worlds.memberships SET state=target_state,decided_at=clock_timestamp() WHERE id=m.id RETURNING * INTO m;
 INSERT INTO worlds.membership_events(membership_id,actor,decision)
  VALUES(m.id,a,CASE p_action WHEN 'approve' THEN 'approved' WHEN 'decline' THEN 'declined' ELSE 'revoked' END);
 RETURN worlds.application_card(m);
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA worlds FROM PUBLIC,evolve_runtime;
DO $$
DECLARE r text;
BEGIN
 FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN
   EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA worlds FROM %I',r);
  END IF;
 END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION worlds.read(text,uuid,timestamptz,uuid),worlds.create_community(text,text,text),
 worlds.manage_invite(uuid,boolean),worlds.request_membership(uuid,uuid,text),
 worlds.decide_membership(uuid,uuid,text) TO evolve_runtime;
COMMIT;
