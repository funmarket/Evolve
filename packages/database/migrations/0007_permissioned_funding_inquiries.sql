-- Optional, named consent. An existing or new receipt grant alone is not consent to a funding inquiry.
BEGIN;
ALTER TABLE origin_lock.shares ADD COLUMN allow_funding boolean NOT NULL DEFAULT false;
GRANT INSERT(allow_funding) ON origin_lock.shares TO evolve_runtime;

-- Lock's server-internal authorization contract: no evidence, title, or account metadata returned.
CREATE FUNCTION origin_lock.funding_target(share_key uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT s.owner_account_id
 FROM origin_lock.shares s JOIN identity.accounts a ON a.id=s.owner_account_id AND a.state='active'
 WHERE s.id=share_key AND s.state='granted' AND s.allow_funding
   AND s.recipient_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid
$$;
REVOKE ALL ON FUNCTION origin_lock.funding_target(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION origin_lock.funding_target(uuid) TO evolve_runtime;

CREATE SCHEMA gateway;
REVOKE ALL ON SCHEMA gateway FROM PUBLIC;
CREATE TABLE gateway.funding_inquiries (
 id uuid PRIMARY KEY,
 share_id uuid NOT NULL UNIQUE REFERENCES origin_lock.shares(id) ON DELETE RESTRICT,
 owner_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 sender_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 note text NOT NULL CHECK(char_length(btrim(note)) BETWEEN 1 AND 800),
 submitted_at timestamptz(3) NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX gateway_funding_owner ON gateway.funding_inquiries(owner_account_id,submitted_at DESC);
CREATE INDEX gateway_funding_sender ON gateway.funding_inquiries(sender_account_id,submitted_at DESC);
ALTER TABLE gateway.funding_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE gateway.funding_inquiries FORCE ROW LEVEL SECURITY;
REVOKE ALL ON gateway.funding_inquiries FROM PUBLIC;
CREATE POLICY gateway_funding_read ON gateway.funding_inquiries FOR SELECT TO evolve_runtime
 USING(NULLIF(current_setting('evolve.actor_id',true),'')::uuid IN(owner_account_id,sender_account_id));
CREATE POLICY gateway_funding_submit ON gateway.funding_inquiries FOR INSERT TO evolve_runtime
 WITH CHECK(sender_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid
 AND owner_account_id=origin_lock.funding_target(share_id));
GRANT USAGE ON SCHEMA gateway TO evolve_runtime;
GRANT SELECT,INSERT ON gateway.funding_inquiries TO evolve_runtime;
COMMIT;
