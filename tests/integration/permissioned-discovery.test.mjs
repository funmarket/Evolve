import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {makeDiscoveryHandler} from '../../apps/api/src/modules/discovery/http/discovery.ts';
import {makePgDiscovery} from '../../apps/api/src/modules/discovery/infrastructure/pgDiscovery.ts';
import {PGlite} from '@electric-sql/pglite';
const maker='40000000-0000-4000-8000-000000000001', companyOwner='40000000-0000-4000-8000-000000000002', reviewer='40000000-0000-4000-8000-000000000003', outsider='40000000-0000-4000-8000-000000000004';
const verifier='40000000-0000-4000-8000-000000000005';
const project='50000000-0000-4000-8000-000000000001', company='50000000-0000-4000-8000-000000000002', invitation='50000000-0000-4000-8000-000000000003', teaser='50000000-0000-4000-8000-000000000004';
const db=new PGlite();
const actor=(id,fn)=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE evolve_runtime');await q.query("SELECT set_config('evolve.actor_id',$1,true)",[id]);return fn(q);});
const insert=(q,actorId=maker)=>q.query("INSERT INTO discovery.teasers(id,project_id,creator_account_id,organization_id,title,summary,category,stage) VALUES($1,$2,$3,$4,'Safe teaser','Safe purpose','software','prototype')",[teaser,project,actorId,company]);
const discover=(id,category=null)=>actor(id,q=>q.query('SELECT * FROM discovery.review_teasers($1,$2)',[company,category])).then(x=>x.rows);
before(async()=>{
 for(const f of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0003_forge_lifecycle.sql','0009_organizations_foundation.sql','0010_organization_verification.sql','0011_permissioned_discovery.sql']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+f,import.meta.url),'utf8'));
 }
 await db.query('INSERT INTO identity.accounts(id) VALUES($1),($2),($3),($4),($5)',[maker,companyOwner,reviewer,outsider,verifier]);
 await actor(maker,q=>q.query("INSERT INTO forge.projects(id,owner_account_id,title,summary) VALUES($1,$2,'Confidential title','Private implementation')",[project,maker]));
 await actor(companyOwner,async q=>{
  await q.query("INSERT INTO organizations.companies(id,owner_account_id,name) VALUES($1,$2,'Company')",[company,companyOwner]);
  await q.query('INSERT INTO organizations.representatives(id,company_id,owner_account_id,recipient_account_id) VALUES($1,$2,$3,$4)',[invitation,company,companyOwner,reviewer]);
 });
});
after(()=>db.close());
test('only a named organization can see an active consented projection until revocation or project closure',async()=>{
 assert.deepEqual(await discover(companyOwner),[],'draft save never publishes');
 await assert.rejects(actor(outsider,q=>insert(q,outsider)));
 await actor(maker,insert);
 assert.deepEqual(await discover(''),[]);
 assert.deepEqual(await discover(outsider),[]);
 assert.deepEqual(await discover(reviewer),[]);
 assert.deepEqual(await discover(companyOwner),[],'unverified company cannot review');
 const caseId='50000000-0000-4000-8000-000000000008';
 await db.query('INSERT INTO organizations.verification_reviewers(account_id) VALUES($1)',[verifier]);
 await actor(companyOwner,q=>q.query("INSERT INTO organizations.verification_cases(id,company_id,owner_account_id,jurisdiction,registry_reference,registry_url) VALUES($1,$2,$3,'TN','SYNTH-QA','https://example.test/registry')",[caseId,company,companyOwner]));
 await actor(verifier,q=>q.query("SELECT organizations.decide_verification($1,'approve','Synthetic isolated QA test','official_company_contact','Synthetic known contact confirmation only')",[caseId]));
 const expected=[{id:teaser,title:'Safe teaser',summary:'Safe purpose',category:'software',stage:'prototype'}];
 assert.deepEqual(await discover(companyOwner),expected);
 assert.deepEqual(await discover(companyOwner,'design'),[]);
 assert.deepEqual((await actor(companyOwner,q=>q.query('SELECT id FROM discovery.teasers'))).rows,[]);
 await actor(reviewer,q=>q.query("UPDATE organizations.representatives SET state='active' WHERE id=$1",[invitation]));
 assert.deepEqual(await discover(reviewer),expected);
 await actor(companyOwner,q=>q.query("UPDATE organizations.representatives SET state='revoked' WHERE id=$1",[invitation]));
 assert.deepEqual(await discover(reviewer),[]);
 await actor(maker,q=>q.query("UPDATE forge.projects SET state='closed',close_reason='withdrawn',revision=2 WHERE id=$1",[project]));
 assert.deepEqual(await discover(companyOwner),[]);
 await actor(maker,q=>q.query("UPDATE discovery.teasers SET withdrawn_at=statement_timestamp() WHERE id=$1",[teaser]));
 assert.deepEqual(await discover(companyOwner),[]);
});

test('HTTP exposes separate creator consent and does not elevate ordinary authentication into company access',async()=>{
 const draft='50000000-0000-4000-8000-000000000007';
 await actor(maker,q=>q.query("INSERT INTO forge.projects(id,owner_account_id,title) VALUES($1,$2,'Unpublished details')",[draft,maker]));
 const repo=makePgDiscovery({transaction:fn=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE evolve_runtime');return fn(q);})});
 const handler=makeDiscoveryHandler(repo,async q=>({owner:{accountId:maker},company:{accountId:companyOwner},stranger:{accountId:outsider}}[q.headers.get('authorization')]??null));
 const call=(url,token,m='GET',body)=>handler(new Request('https://example.test/api/v1/discovery'+url,{method:m,headers:{...(token?{Authorization:token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined}));
 assert.equal((await call('/review?organization='+company,null)).status,401);
 const native={projectId:draft,organizationId:company,title:'Safe description',summary:'User-approved safe projection',category:'design',stage:'concept',consent:true};
 assert.equal((await call('/teasers','owner','POST',{...native,originalKey:'never'})).status,400);
 assert.equal((await call('/teasers','stranger','POST',native)).status,404);
 const readOwn=async()=>(await (await call('/mine','owner')).json()).data;
 const before=await readOwn();
 const wrongReference=await call('/teasers','owner','POST',{...native,organizationId:companyOwner});
 assert.equal(wrongReference.status,404,'personal account references cannot target an organization');
 assert.deepEqual(await readOwn(),before,
  'a rejected recipient reference creates no teaser');
 const response=await call('/teasers','owner','POST',native);assert.equal(response.status,201);
 const {data:{id}}=await response.json();
 const request=async who=>(await (await call('/review?organization='+company,who)).json()).data;
 assert.deepEqual(await request('stranger'),[]);
 assert.deepEqual(await request('company'),[{id,title:native.title,summary:native.summary,category:'design',stage:'concept'}]);
 assert.equal((await call('/teasers/'+id,'stranger','DELETE')).status,404);
 assert.equal((await call('/teasers/'+id,'owner','DELETE')).status,200);
 assert.deepEqual(await request('company'),[]);
});
