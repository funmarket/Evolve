-- A minimal, named contribution disclosure, independent of Forge visibility.
BEGIN;
CREATE SCHEMA passport;
REVOKE ALL ON SCHEMA passport FROM PUBLIC;
CREATE TABLE passport.profiles (
 account_id uuid PRIMARY KEY REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 80),
 headline text NOT NULL DEFAULT '' CHECK (char_length(headline)<=140)
);
CREATE TABLE passport.credits (
 id uuid PRIMARY KEY,
 owner_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 recipient_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 project_id uuid NOT NULL,
 forge_revision integer NOT NULL,
 display_name text CHECK (display_name IS NULL OR char_length(btrim(display_name)) BETWEEN 1 AND 80),
 role text NOT NULL CHECK (char_length(btrim(role)) BETWEEN 1 AND 80),
 statement text NOT NULL CHECK (char_length(btrim(statement)) BETWEEN 1 AND 400),
 allow_hiring boolean NOT NULL,
 consent_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 withdrawn_at timestamptz(3),
 CHECK (owner_account_id<>recipient_account_id),
 FOREIGN KEY(project_id,forge_revision) REFERENCES forge.project_versions(project_id,revision) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX passport_active_credit ON passport.credits(project_id,recipient_account_id) WHERE withdrawn_at IS NULL;
CREATE INDEX passport_credit_recipient ON passport.credits(recipient_account_id,consent_at DESC) WHERE withdrawn_at IS NULL;
CREATE INDEX passport_credit_owner ON passport.credits(owner_account_id,consent_at DESC);

CREATE TABLE passport.hiring_inquiries (
 id uuid PRIMARY KEY,
 credit_id uuid NOT NULL UNIQUE REFERENCES passport.credits(id) ON DELETE RESTRICT,
 owner_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 sender_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 note text NOT NULL CHECK(char_length(btrim(note)) BETWEEN 1 AND 800),
 received_at timestamptz(3) NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX passport_inquiries_owner ON passport.hiring_inquiries(owner_account_id,received_at DESC);
ALTER TABLE passport.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE passport.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE passport.credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE passport.credits FORCE ROW LEVEL SECURITY;
ALTER TABLE passport.hiring_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE passport.hiring_inquiries FORCE ROW LEVEL SECURITY;
REVOKE ALL ON passport.profiles,passport.credits,passport.hiring_inquiries FROM PUBLIC;
CREATE POLICY passport_profile_owner ON passport.profiles FOR ALL TO evolve_runtime
 USING(account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid)
 WITH CHECK(account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid);
CREATE POLICY passport_read_permitted ON passport.credits FOR SELECT TO evolve_runtime
 USING(
  owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid OR
  (withdrawn_at IS NULL AND recipient_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid
   AND EXISTS(SELECT 1 FROM identity.accounts a WHERE a.id=credits.owner_account_id AND a.state='active'))
 );
CREATE POLICY passport_owner_issues ON passport.credits FOR INSERT TO evolve_runtime
 WITH CHECK(
  owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND withdrawn_at IS NULL
  AND EXISTS(SELECT 1 FROM forge.project_versions v WHERE v.project_id=credits.project_id AND v.revision=credits.forge_revision
             AND v.owner_account_id=credits.owner_account_id AND v.close_reason IS NOT NULL)
  AND EXISTS(SELECT 1 FROM identity.accounts a WHERE a.id=credits.recipient_account_id AND a.state='active')
 );
CREATE POLICY passport_owner_withdraws ON passport.credits FOR UPDATE TO evolve_runtime
 USING(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND withdrawn_at IS NULL)
 WITH CHECK(owner_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND withdrawn_at IS NOT NULL);
CREATE POLICY passport_contact_read ON passport.hiring_inquiries FOR SELECT TO evolve_runtime
 USING(NULLIF(current_setting('evolve.actor_id',true),'')::uuid IN(owner_account_id,sender_account_id));
CREATE POLICY passport_contact_insert ON passport.hiring_inquiries FOR INSERT TO evolve_runtime
 WITH CHECK(
  sender_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND
  EXISTS(SELECT 1 FROM passport.credits c WHERE c.id=hiring_inquiries.credit_id AND c.recipient_account_id=hiring_inquiries.sender_account_id
        AND c.owner_account_id=hiring_inquiries.owner_account_id AND c.withdrawn_at IS NULL AND c.allow_hiring)
 );
GRANT USAGE ON SCHEMA passport TO evolve_runtime;
GRANT SELECT,INSERT ON passport.profiles,passport.credits,passport.hiring_inquiries TO evolve_runtime;
GRANT UPDATE(display_name,headline) ON passport.profiles TO evolve_runtime;
GRANT UPDATE(withdrawn_at) ON passport.credits TO evolve_runtime;
COMMIT;
