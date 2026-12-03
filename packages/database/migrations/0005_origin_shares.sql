-- Named-account sharing only. An offer reveals no receipt and grants no access.
BEGIN;
CREATE TABLE origin_lock.shares (
 id uuid PRIMARY KEY,
 certificate_id uuid NOT NULL REFERENCES origin_lock.receipts(certificate_id) ON DELETE RESTRICT,
 owner_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 recipient_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 state text NOT NULL DEFAULT 'offered' CHECK(state IN ('offered','requested','granted','declined','revoked')),
 changed_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 CHECK(owner_account_id<>recipient_account_id)
);
CREATE INDEX origin_shares_owner ON origin_lock.shares(owner_account_id,changed_at DESC);
CREATE INDEX origin_shares_recipient ON origin_lock.shares(recipient_account_id,changed_at DESC);
CREATE UNIQUE INDEX origin_one_active_share ON origin_lock.shares(certificate_id,recipient_account_id)
 WHERE state IN ('offered','requested','granted');

CREATE TABLE origin_lock.share_events (
 event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 share_id uuid NOT NULL REFERENCES origin_lock.shares(id) ON DELETE RESTRICT,
 owner_account_id uuid NOT NULL,
 actor_account_id uuid NOT NULL,
 state text NOT NULL,
 occurred_at timestamptz(3) NOT NULL
);
CREATE INDEX origin_share_events_order ON origin_lock.share_events(share_id,event_id);

ALTER TABLE origin_lock.shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE origin_lock.shares FORCE ROW LEVEL SECURITY;
ALTER TABLE origin_lock.share_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE origin_lock.share_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON origin_lock.shares,origin_lock.share_events FROM PUBLIC;
CREATE POLICY origin_share_select ON origin_lock.shares FOR SELECT TO evolve_runtime
 USING (NULLIF(current_setting('evolve.actor_id',true),'')::uuid IN (owner_account_id,recipient_account_id));
CREATE POLICY origin_share_insert ON origin_lock.shares FOR INSERT TO evolve_runtime
 WITH CHECK (
  owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND state='offered'
  AND EXISTS(SELECT 1 FROM origin_lock.receipts r WHERE r.certificate_id=shares.certificate_id AND r.owner_account_id=shares.owner_account_id)
  AND EXISTS(SELECT 1 FROM identity.accounts a WHERE a.id=shares.recipient_account_id AND a.state='active')
 );
CREATE POLICY origin_share_update ON origin_lock.shares FOR UPDATE TO evolve_runtime
 USING (NULLIF(current_setting('evolve.actor_id',true),'')::uuid IN (owner_account_id,recipient_account_id))
 WITH CHECK (NULLIF(current_setting('evolve.actor_id',true),'')::uuid IN (owner_account_id,recipient_account_id));
CREATE POLICY origin_events_read ON origin_lock.share_events FOR SELECT TO evolve_runtime
 USING (owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid);

CREATE FUNCTION origin_lock.audit_share_transition() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid := NULLIF(current_setting('evolve.actor_id',true),'')::uuid;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NOT COALESCE(
   (actor=OLD.recipient_account_id AND OLD.state='offered' AND NEW.state IN ('requested','declined')) OR
   (actor=OLD.owner_account_id AND
    ((OLD.state='requested' AND NEW.state IN ('granted','declined','revoked')) OR
     (OLD.state IN ('offered','granted') AND NEW.state='revoked'))),false)
  THEN RAISE EXCEPTION 'invalid ORIGIN disclosure transition' USING ERRCODE='check_violation'; END IF;
 END IF;
 IF actor IS NULL THEN RAISE EXCEPTION 'invalid ORIGIN disclosure actor' USING ERRCODE='check_violation'; END IF;
 INSERT INTO origin_lock.share_events(share_id,owner_account_id,actor_account_id,state,occurred_at)
 VALUES(NEW.id,NEW.owner_account_id,actor,NEW.state,NEW.changed_at);
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION origin_lock.audit_share_transition() FROM PUBLIC;
CREATE TRIGGER origin_share_audit AFTER INSERT OR UPDATE ON origin_lock.shares
 FOR EACH ROW EXECUTE FUNCTION origin_lock.audit_share_transition();

-- A reviewer can fetch only the exact signed projection after current grant is checked.
CREATE FUNCTION origin_lock.verify_granted_receipt(share_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.certificate FROM origin_lock.shares s
 JOIN origin_lock.receipts r ON r.certificate_id=s.certificate_id
 JOIN identity.accounts a ON a.id=s.owner_account_id AND a.state='active'
 WHERE s.id=share_key AND s.state='granted'
 AND s.recipient_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid
$$;
REVOKE ALL ON FUNCTION origin_lock.verify_granted_receipt(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION origin_lock.verify_granted_receipt(uuid) TO evolve_runtime;
GRANT SELECT ON origin_lock.shares TO evolve_runtime;
GRANT INSERT(id,certificate_id,owner_account_id,recipient_account_id) ON origin_lock.shares TO evolve_runtime;
GRANT UPDATE(state,changed_at) ON origin_lock.shares TO evolve_runtime;
GRANT SELECT(event_id,share_id,state,occurred_at) ON origin_lock.share_events TO evolve_runtime;
COMMIT;
