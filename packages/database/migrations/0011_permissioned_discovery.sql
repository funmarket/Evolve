-- Explicit creator-written projection, one separately consented record per named organization.
BEGIN;
CREATE SCHEMA discovery;
REVOKE ALL ON SCHEMA discovery FROM PUBLIC;
CREATE TABLE discovery.teasers(
 id uuid PRIMARY KEY,
 project_id uuid NOT NULL REFERENCES forge.projects(id) ON DELETE RESTRICT,
 creator_account_id uuid NOT NULL REFERENCES identity.accounts(id) ON DELETE RESTRICT,
 organization_id uuid NOT NULL REFERENCES organizations.companies(id) ON DELETE RESTRICT,
 title text NOT NULL CHECK(char_length(btrim(title)) BETWEEN 1 AND 100),
 summary text NOT NULL CHECK(char_length(btrim(summary)) BETWEEN 1 AND 450),
 category text NOT NULL CHECK(category IN ('software','design','games','education','other')),
 stage text NOT NULL CHECK(stage IN ('concept','prototype','ready')),
 consented_at timestamptz(3) NOT NULL DEFAULT statement_timestamp(),
 withdrawn_at timestamptz(3)
);
CREATE UNIQUE INDEX discovery_open_audience ON discovery.teasers(project_id,organization_id) WHERE withdrawn_at IS NULL;
CREATE INDEX discovery_reviewer_teasers ON discovery.teasers(organization_id,consented_at DESC,id) WHERE withdrawn_at IS NULL;
CREATE INDEX discovery_creator_teasers ON discovery.teasers(creator_account_id,consented_at DESC,id);
ALTER TABLE discovery.teasers ENABLE ROW LEVEL SECURITY;
ALTER TABLE discovery.teasers FORCE ROW LEVEL SECURITY;
REVOKE ALL ON discovery.teasers FROM PUBLIC;

CREATE POLICY discovery_creator_read ON discovery.teasers FOR SELECT TO evolve_runtime
 USING(creator_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid);
CREATE POLICY discovery_creator_consent ON discovery.teasers FOR INSERT TO evolve_runtime WITH CHECK(
 creator_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND withdrawn_at IS NULL
 AND EXISTS(SELECT 1 FROM forge.projects p WHERE p.id=teasers.project_id AND p.owner_account_id=teasers.creator_account_id AND p.state='draft')
);
CREATE POLICY discovery_creator_withdraw ON discovery.teasers FOR UPDATE TO evolve_runtime
 USING(creator_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND withdrawn_at IS NULL)
 WITH CHECK(creator_account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid AND withdrawn_at IS NOT NULL);

-- Domain-owned checks return eligibility only, never business record fields.
CREATE FUNCTION organizations.can_review_teasers(company_key uuid,actor_key uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(
  SELECT 1 FROM organizations.companies c
   JOIN identity.accounts owner ON owner.id=c.owner_account_id AND owner.state='active'
   JOIN identity.accounts actor ON actor.id=actor_key AND actor.state='active'
   WHERE c.id=company_key AND c.verification='verified' AND (c.owner_account_id=actor_key OR EXISTS(
    SELECT 1 FROM organizations.representatives r
     WHERE r.company_id=c.id AND r.recipient_account_id=actor_key AND r.state='active'
   ))
 )
$$;
REVOKE ALL ON FUNCTION organizations.can_review_teasers(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION forge.teaser_is_eligible(project_key uuid,creator_key uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(
  SELECT 1 FROM forge.projects p
   JOIN identity.accounts a ON a.id=p.owner_account_id AND a.state='active'
   WHERE p.id=project_key AND p.owner_account_id=creator_key AND p.state='draft'
 )
$$;
REVOKE ALL ON FUNCTION forge.teaser_is_eligible(uuid,uuid) FROM PUBLIC;

-- Only this exact safe projection is returned to a named, currently eligible audience.
-- The API server establishes the signed-in account context, never the request body.
CREATE FUNCTION discovery.review_teasers(company_key uuid,category_key text)
 RETURNS TABLE(id uuid,title text,summary text,category text,stage text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT t.id,t.title,t.summary,t.category,t.stage
 FROM discovery.teasers t
 WHERE t.organization_id=company_key AND t.withdrawn_at IS NULL
  AND (category_key IS NULL OR t.category=category_key)
  AND organizations.can_review_teasers(company_key,NULLIF(current_setting('evolve.actor_id',true),'')::uuid)
  AND forge.teaser_is_eligible(t.project_id,t.creator_account_id)
 ORDER BY t.consented_at DESC,t.id LIMIT 50
$$;
REVOKE ALL ON FUNCTION discovery.review_teasers(uuid,text) FROM PUBLIC;
GRANT USAGE ON SCHEMA discovery TO evolve_runtime;
GRANT SELECT ON discovery.teasers TO evolve_runtime;
GRANT INSERT(id,project_id,creator_account_id,organization_id,title,summary,category,stage),UPDATE(withdrawn_at) ON discovery.teasers TO evolve_runtime;
GRANT EXECUTE ON FUNCTION discovery.review_teasers(uuid,text) TO evolve_runtime;
COMMIT;
