import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {makeVerificationHandler} from '../../apps/api/src/modules/organizations/http/verification.ts';
import {makePgVerification} from '../../apps/api/src/modules/organizations/infrastructure/pgVerification.ts';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite(),owner='60000000-0000-4000-8000-000000000001',reviewer='60000000-0000-4000-8000-000000000002',outsider='60000000-0000-4000-8000-000000000003';
const company='60100000-0000-4000-8000-000000000001',application='60100000-0000-4000-8000-000000000002';
const actor=(id,fn)=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE evolve_runtime');await q.query("SELECT set_config('evolve.actor_id',$1,true)",[id]);return fn(q);});
before(async()=>{
 for(const f of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0009_organizations_foundation.sql','0010_organization_verification.sql']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+f,import.meta.url),'utf8'));
 }
 await db.query('INSERT INTO identity.accounts(id) VALUES($1),($2),($3)',[owner,reviewer,outsider]);
 await db.query('INSERT INTO organizations.verification_reviewers(account_id) VALUES($1),($2)',[owner,reviewer]);
 await actor(owner,q=>q.query("INSERT INTO organizations.companies(id,owner_account_id,name) VALUES($1,$2,'Registry Test Studio')",[company,owner]));
});
after(()=>db.close());
test('independent reviewer authority, registry evidence and audited revocation are distinct from owner assertions',async()=>{
 const request=q=>q.query("INSERT INTO organizations.verification_cases(id,company_id,owner_account_id,jurisdiction,registry_reference,registry_url) VALUES($1,$2,$3,'TN','QA-REG-01','https://example.test/official-registry/record')",[application,company,owner]);
 await assert.rejects(actor(outsider,request));
 await actor(owner,request);
 assert.equal((await actor(outsider,q=>q.query('SELECT id FROM organizations.verification_cases WHERE id=$1',[application]))).rows.length,0);
 const decide=(who,action)=>actor(who,q=>q.query('SELECT organizations.decide_verification($1,$2,$3) AS applied',[application,action,'Synthetic registry decision fixture'])).then(x=>x.rows[0].applied);
 assert.equal(await decide(owner,'approve'),false);
 assert.equal(await decide(outsider,'approve'),false);
 const companyState=()=>actor(owner,q=>q.query('SELECT verification FROM organizations.companies WHERE id=$1',[company])).then(x=>x.rows[0].verification);
 await assert.rejects(actor(owner,q=>q.query("UPDATE organizations.companies SET verification='verified' WHERE id=$1",[company])));
 assert.equal(await companyState(),'unverified');
 assert.equal(await decide(reviewer,'approve'),true);
 assert.equal(await companyState(),'verified');
 await assert.rejects(actor(owner,q=>q.query("UPDATE organizations.companies SET name='New legal entity' WHERE id=$1",[company])));
 assert.equal(await decide(reviewer,'approve'),false);
 assert.equal(await decide(reviewer,'revoke'),true);
 assert.equal(await companyState(),'unverified');
 const audit=await actor(owner,q=>q.query('SELECT action FROM organizations.verification_events WHERE case_id=$1 ORDER BY id',[application]));
 assert.deepEqual(audit.rows,[{action:'approve'},{action:'revoke'}]);
});

test('verification API never lets an ordinary actor view the reviewer queue or send evidence to a model',async()=>{
 const handler=makeVerificationHandler(makePgVerification({transaction:fn=>db.transaction(async q=>{
  await q.exec('SET LOCAL ROLE evolve_runtime');return fn(q);
 })}),async req=>({a:{accountId:owner},r:{accountId:reviewer},b:{accountId:outsider}}[req.headers.get('authorization')]??null));
 const call=(p,t,m='GET',value)=>handler(new Request('https://example.test/api/v1/organizations/verification'+p,{
  method:m,headers:{...(t?{Authorization:t}:{}),...(value?{'Content-Type':'application/json'}:{})},body:value?JSON.stringify(value):undefined,
 }));
 assert.equal((await call('/review',null)).status,401);
 assert.equal((await call('/review','b')).status,404);
 const evidence={companyId:company,jurisdiction:'TN',registryReference:'qa-222',registryUrl:'https://example.test/registry'};
 assert.equal((await call('','a','POST',{...evidence,registryUrl:'javascript:document.cookie'})).status,400);
 assert.equal((await call('','b','POST',evidence)).status,404);
 const submitted=await call('','a','POST',evidence);
 assert.equal(submitted.status,201);
 const {data:caseId}=await submitted.json();
 const queue=(await (await call('/review','r')).json()).data;
 assert.ok(queue.some(item=>item.id===caseId.id));
 assert.equal((await call('/review/'+caseId.id,'a','PATCH',{action:'approve',reason:'Attempted owner approval'})).status,404);
 assert.equal((await call('/review/'+caseId.id,'r','PATCH',{action:'approve',reason:'Synthetic official registry match'})).status,200);
 assert.deepEqual((await (await call('','b')).json()).data,{canReview:false,cases:[]});
});
