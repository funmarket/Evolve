-- Optional private fields; no existing rows are modified or published.
BEGIN;
CREATE TABLE passport.professional_details(
 account_id uuid PRIMARY KEY REFERENCES passport.profiles(account_id) ON DELETE RESTRICT,
 about text NOT NULL CHECK(char_length(about)<=800),
 skills text[] NOT NULL CHECK(cardinality(skills)<=12 AND array_position(skills,NULL) IS NULL
   AND char_length(array_to_string(skills,''))<=480),
 portfolio text[] NOT NULL CHECK(cardinality(portfolio)<=4 AND array_position(portfolio,NULL) IS NULL
   AND char_length(array_to_string(portfolio,''))<=1200),
 availability text CHECK(availability IN ('open','limited','not_available'))
);
ALTER TABLE passport.professional_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE passport.professional_details FORCE ROW LEVEL SECURITY;
REVOKE ALL ON passport.professional_details FROM PUBLIC;
CREATE POLICY passport_professional_details_owner ON passport.professional_details TO evolve_runtime
 USING(account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid)
 WITH CHECK(account_id=NULLIF(current_setting('evolve.actor_id',true),'')::uuid);
GRANT SELECT,INSERT ON passport.professional_details TO evolve_runtime;
GRANT UPDATE(about,skills,portfolio,availability) ON passport.professional_details TO evolve_runtime;
COMMIT;
