-- Organizations owns private company records and consented representation.
BEGIN;
CREATE SCHEMA organizations;
REVOKE ALL ON SCHEMA organizations FROM PUBLIC;

CREATE TABLE organizations.companies(
 id uuid PRIMARY KEY,
 owner_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 name text NOT NULL CHECK(char_length(btrim(name)) BETWEEN 1 AND 100),
 summary text NOT NULL DEFAULT '' CHECK(char_length(summary)<=500),
 visibility text NOT NULL DEFAULT 'private' CHECK(visibility='private'),
 verification text NOT NULL DEFAULT 'unverified' CHECK(verification='unverified'),
 created_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 UNIQUE(id,owner_account_id)
);
CREATE INDEX organizations_member_companies ON organizations.companies(owner_account_id,created_at DESC);

CREATE TABLE organizations.representatives(
 id uuid PRIMARY KEY,
 company_id uuid NOT NULL,
 owner_account_id uuid NOT NULL,
 recipient_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 company_name text NOT NULL CHECK(char_length(company_name) BETWEEN 1 AND 100),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','active','declined','revoked')),
 created_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 changed_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 CHECK(owner_account_id<>recipient_account_id),
 FOREIGN KEY(company_id,owner_account_id) REFERENCES organizations.companies(id,owner_account_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX organizations_open_representative ON organizations.representatives(company_id,recipient_account_id)
 WHERE state IN ('pending','active');
CREATE INDEX organizations_representatives_recipient ON organizations.representatives(recipient_account_id,created_at DESC);
CREATE INDEX organizations_representatives_owner ON organizations.representatives(owner_account_id,created_at DESC);

ALTER TABLE organizations.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations.companies FORCE ROW LEVEL SECURITY;
ALTER TABLE organizations.representatives ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations.representatives FORCE ROW LEVEL SECURITY;
REVOKE ALL ON organizations.companies,organizations.representatives FROM PUBLIC;

CREATE POLICY organizations_company_read ON organizations.companies FOR SELECT TO evolve_runtime USING(
 owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid OR EXISTS(
  SELECT 1 FROM organizations.representatives as r WHERE r.company_id=companies.id
   AND r.state='active' AND r.recipient_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid
 )
);
CREATE POLICY organizations_company_create ON organizations.companies FOR INSERT TO evolve_runtime WITH CHECK(
 owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND visibility='private' AND verification='unverified'
);
CREATE POLICY organizations_company_edit ON organizations.companies FOR UPDATE TO evolve_runtime
 USING(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid)
 WITH CHECK(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND visibility='private' AND verification='unverified');
CREATE POLICY organizations_rep_read ON organizations.representatives FOR SELECT TO evolve_runtime USING(
 NULLIF(current_setting('evolve.actor_id',true),'')::uuid IN (owner_account_id,recipient_account_id)
);
CREATE POLICY organizations_rep_invite ON organizations.representatives FOR INSERT TO evolve_runtime WITH CHECK(
 owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND state='pending'
 AND EXISTS(SELECT 1 FROM identity.accounts a WHERE a.id=representatives.recipient_account_id AND a.state='active')
);
CREATE POLICY organizations_rep_transition ON organizations.representatives FOR UPDATE TO evolve_runtime
 USING(NULLIF(current_setting('evolve.actor_id',true),'')::uuid IN (owner_account_id,recipient_account_id))
 WITH CHECK(NULLIF(current_setting('evolve.actor_id',true),'')::uuid IN (owner_account_id,recipient_account_id));

-- An invitation discloses only the exact company label as recorded at dispatch.
CREATE FUNCTION organizations.set_invited_company_name() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 SELECT c.name INTO NEW.company_name FROM organizations.companies c
  WHERE c.id=NEW.company_id AND c.owner_account_id=NEW.owner_account_id;
 IF NEW.company_name IS NULL THEN RAISE EXCEPTION 'Company unavailable' USING ERRCODE='check_violation'; END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION organizations.set_invited_company_name() FROM PUBLIC;
CREATE TRIGGER organizations_invited_name BEFORE INSERT ON organizations.representatives
 FOR EACH ROW EXECUTE FUNCTION organizations.set_invited_company_name();

CREATE FUNCTION organizations.enforce_representative_transition() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE actor uuid := NULLIF(current_setting('evolve.actor_id',true),'')::uuid;
BEGIN
 IF NOT COALESCE(
  (actor=OLD.recipient_account_id AND OLD.state='pending' AND NEW.state IN ('active','declined'))
  OR (actor=OLD.owner_account_id AND OLD.state IN ('pending','active') AND NEW.state='revoked'),
  false
 ) THEN
  RAISE EXCEPTION 'invalid representative transition' USING ERRCODE='check_violation';
 END IF;
 NEW.changed_at:=statement_timestamp();
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION organizations.enforce_representative_transition() FROM PUBLIC;
CREATE TRIGGER organizations_rep_transition BEFORE UPDATE ON organizations.representatives
 FOR EACH ROW EXECUTE FUNCTION organizations.enforce_representative_transition();

GRANT USAGE ON SCHEMA organizations TO evolve_runtime;
GRANT SELECT ON organizations.companies,organizations.representatives TO evolve_runtime;
GRANT INSERT(id,owner_account_id,name,summary),UPDATE(name,summary) ON organizations.companies TO evolve_runtime;
GRANT INSERT(id,company_id,owner_account_id,recipient_account_id),UPDATE(state) ON organizations.representatives TO evolve_runtime;
COMMIT;
