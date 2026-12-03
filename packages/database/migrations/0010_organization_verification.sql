-- Replace a state constraint and owner edit policy, without dropping company records.
-- Company verification is case-specific and requires an independently granted reviewer seat.
BEGIN;
ALTER TABLE organizations.companies DROP CONSTRAINT companies_verification_check,
 ADD CONSTRAINT companies_verification_check CHECK(verification IN ('unverified','verified'));
DROP POLICY organizations_company_edit ON organizations.companies;
CREATE POLICY organizations_company_edit ON organizations.companies FOR UPDATE TO evolve_runtime
 USING(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid)
 WITH CHECK(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND visibility='private');

CREATE TABLE organizations.verification_reviewers(
 account_id uuid PRIMARY KEY REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 assigned_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 revoked_at timestamptz(3)
);
CREATE TABLE organizations.verification_cases(
 id uuid PRIMARY KEY,
 company_id uuid NOT NULL,
 owner_account_id uuid NOT NULL,
 legal_name text NOT NULL CHECK(char_length(legal_name) BETWEEN 1 AND 100),
 jurisdiction text NOT NULL CHECK(jurisdiction ~ '^[A-Z]{2}$'),
 registry_reference text NOT NULL CHECK(char_length(btrim(registry_reference)) BETWEEN 2 AND 100),
 registry_url text NOT NULL CHECK(registry_url ~ '^https://[^[:space:]]+$' AND char_length(registry_url) <= 500),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected','revoked')),
 opened_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 decided_at timestamptz(3),
 FOREIGN KEY(company_id,owner_account_id) REFERENCES organizations.companies(id,owner_account_id) ON DELETE RESTRICT,
 CHECK((state='pending')=(decided_at IS NULL))
);
CREATE UNIQUE INDEX organizations_one_pending_case ON organizations.verification_cases(company_id) WHERE state='pending';
-- Normalize separators and case so copied public registry identifiers cannot create
-- two simultaneously verified internal identities in the same jurisdiction.
CREATE UNIQUE INDEX organizations_one_verified_registry_identity
 ON organizations.verification_cases(jurisdiction,(upper(regexp_replace(registry_reference,'[[:space:][:punct:]]','','g'))))
 WHERE state='approved';
CREATE INDEX organizations_case_owner ON organizations.verification_cases(owner_account_id,opened_at DESC);
CREATE TABLE organizations.verification_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 case_id uuid NOT NULL REFERENCES organizations.verification_cases(id) ON DELETE RESTRICT,
 owner_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 reviewer_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 action text NOT NULL CHECK(action IN ('approve','reject','revoke')),
 reason text NOT NULL CHECK(char_length(btrim(reason)) BETWEEN 8 AND 500),
 authority_method text CHECK(authority_method IN ('official_company_contact','independent_official_domain')),
 authority_reference text CHECK(char_length(btrim(authority_reference)) BETWEEN 12 AND 300),
 occurred_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 CHECK(owner_account_id<>reviewer_account_id),
 CHECK((action='approve')=(authority_method IS NOT NULL AND authority_reference IS NOT NULL))
);
CREATE INDEX organizations_verification_event_order ON organizations.verification_events(case_id,id);

ALTER TABLE organizations.verification_reviewers ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations.verification_reviewers FORCE ROW LEVEL SECURITY;
ALTER TABLE organizations.verification_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations.verification_cases FORCE ROW LEVEL SECURITY;
ALTER TABLE organizations.verification_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations.verification_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON organizations.verification_reviewers,organizations.verification_cases,organizations.verification_events FROM PUBLIC;

CREATE FUNCTION organizations.is_verification_reviewer() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM organizations.verification_reviewers r
  JOIN identity.accounts a ON a.id=r.account_id AND a.state='active'
  WHERE r.account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND r.revoked_at IS NULL)
$$;
REVOKE ALL ON FUNCTION organizations.is_verification_reviewer() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION organizations.is_verification_reviewer() TO evolve_runtime;

CREATE POLICY organizations_case_read ON organizations.verification_cases FOR SELECT TO evolve_runtime USING(
 owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid OR organizations.is_verification_reviewer()
);
CREATE POLICY organizations_case_request ON organizations.verification_cases FOR INSERT TO evolve_runtime WITH CHECK(
 owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND state='pending' AND decided_at IS NULL
 AND EXISTS(SELECT 1 FROM organizations.companies c
  WHERE c.id=verification_cases.company_id AND c.owner_account_id=verification_cases.owner_account_id AND c.verification='unverified')
);
CREATE POLICY organizations_event_read ON organizations.verification_events FOR SELECT TO evolve_runtime USING(
 owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid OR organizations.is_verification_reviewer()
);

CREATE FUNCTION organizations.capture_legal_name() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 SELECT c.name INTO NEW.legal_name FROM organizations.companies c WHERE c.id=NEW.company_id AND c.owner_account_id=NEW.owner_account_id;
 IF NEW.legal_name IS NULL THEN RAISE EXCEPTION 'Company unavailable' USING ERRCODE='check_violation'; END IF;
 RETURN NEW;
END;
$$;
CREATE FUNCTION organizations.keep_verified_name() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF OLD.verification='verified' AND NEW.name IS DISTINCT FROM OLD.name THEN
  RAISE EXCEPTION 'Revoke verification before changing legal name' USING ERRCODE='check_violation';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION organizations.capture_legal_name(),organizations.keep_verified_name() FROM PUBLIC;
CREATE TRIGGER organizations_verification_capture_name BEFORE INSERT ON organizations.verification_cases FOR EACH ROW EXECUTE FUNCTION organizations.capture_legal_name();
CREATE TRIGGER organizations_verification_keep_name BEFORE UPDATE ON organizations.companies FOR EACH ROW EXECUTE FUNCTION organizations.keep_verified_name();

CREATE FUNCTION organizations.decide_verification(case_key uuid,decision text,reason_text text,method text,authority_text text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 actor uuid := NULLIF(current_setting('evolve.actor_id',true),'')::uuid;
 item organizations.verification_cases%ROWTYPE;
 company organizations.companies%ROWTYPE;
 next_state text;
BEGIN
 IF NOT organizations.is_verification_reviewer() OR decision IS NULL OR decision NOT IN ('approve','reject','revoke')
  OR reason_text IS NULL OR char_length(btrim(reason_text)) NOT BETWEEN 8 AND 500 THEN RETURN false; END IF;
 IF decision='approve' THEN
  IF method IS NULL OR method NOT IN ('official_company_contact','independent_official_domain')
    OR authority_text IS NULL OR char_length(btrim(authority_text)) NOT BETWEEN 12 AND 300 THEN RETURN false; END IF;
 ELSIF method IS NOT NULL OR authority_text IS NOT NULL THEN RETURN false;
 END IF;
 SELECT * INTO item FROM organizations.verification_cases WHERE id=case_key FOR UPDATE;
 IF NOT FOUND OR actor=item.owner_account_id OR EXISTS(
   SELECT 1 FROM organizations.representatives r WHERE r.company_id=item.company_id AND r.recipient_account_id=actor
 ) THEN RETURN false; END IF;
 SELECT * INTO company FROM organizations.companies WHERE id=item.company_id AND owner_account_id=item.owner_account_id FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF decision='approve' AND item.state='pending' AND company.verification='unverified' AND company.name=item.legal_name
  AND upper(regexp_replace(item.registry_reference,'[[:space:][:punct:]]','','g'))<>'' THEN
  UPDATE organizations.companies SET verification='verified' WHERE id=company.id;
  next_state:='approved';
 ELSIF decision='reject' AND item.state='pending' THEN
  next_state:='rejected';
 ELSIF decision='revoke' AND item.state='approved' AND company.verification='verified' THEN
  UPDATE organizations.companies SET verification='unverified' WHERE id=company.id;
  next_state:='revoked';
 ELSE RETURN false; END IF;

 UPDATE organizations.verification_cases SET state=next_state,decided_at=statement_timestamp() WHERE id=item.id;
 INSERT INTO organizations.verification_events(case_id,owner_account_id,reviewer_account_id,action,reason,authority_method,authority_reference)
 VALUES(item.id,item.owner_account_id,actor,decision,btrim(reason_text),method,btrim(authority_text));
 RETURN true;
EXCEPTION WHEN unique_violation THEN
 RETURN false;
END;
$$;
REVOKE ALL ON FUNCTION organizations.decide_verification(uuid,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION organizations.decide_verification(uuid,text,text,text,text) TO evolve_runtime;
GRANT SELECT ON organizations.verification_cases TO evolve_runtime;
GRANT INSERT(id,company_id,owner_account_id,jurisdiction,registry_reference,registry_url) ON organizations.verification_cases TO evolve_runtime;
GRANT SELECT(id,case_id,action,reason,occurred_at) ON organizations.verification_events TO evolve_runtime;
COMMIT;
