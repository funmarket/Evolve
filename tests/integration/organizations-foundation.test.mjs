import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {makeOrganizationsHandler} from '../../apps/api/src/modules/organizations/http/organizations.ts';
import {makePgOrganizations} from '../../apps/api/src/modules/organizations/infrastructure/pgOrganizations.ts';
import {PGlite} from '@electric-sql/pglite';

const db=new PGlite(), owner='10000000-0000-4000-8000-000000000001', rep='10000000-0000-4000-8000-000000000002', stranger='10000000-0000-4000-8000-000000000003';
const company='20000000-0000-4000-8000-000000000001', invite='30000000-0000-4000-8000-000000000001';
const tx=(actor,fn)=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE evolve_runtime');await q.query("SELECT set_config('evolve.actor_id',$1,true)",[actor]);return fn(q);});
const count=(q,sql,ids)=>q.query(sql,ids).then(x=>x.rows.length);
before(async()=>{
 for(const f of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0009_organizations_foundation.sql']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+f,import.meta.url),'utf8'));
 }
 await db.query('INSERT INTO identity.accounts(id) VALUES($1),($2),($3)',[owner,rep,stranger]);
});
after(()=>db.close());
test('company visibility and owner authority are checked by postgres across invitation lifecycle',async()=>{
 const insert='INSERT INTO organizations.companies(id,owner_account_id,name,summary) VALUES($1,$2,$3,$4) RETURNING visibility,verification';
 await assert.rejects(tx(stranger,q=>q.query(insert,[company,owner,'Team','Scope'])));
 const p=await tx(owner,q=>q.query(insert,[company,owner,'Team','Scope']));
 assert.deepEqual(p.rows,[{visibility:'private',verification:'unverified'}]);
 const read=actor=>tx(actor,q=>count(q,'SELECT id FROM organizations.companies WHERE id=$1',[company]));
 assert.equal(await read(owner),1);assert.equal(await read(stranger),0);
 await assert.rejects(tx(owner,q=>q.query("UPDATE organizations.companies SET verification='verified' WHERE id=$1",[company])));
 const propose=q=>q.query('INSERT INTO organizations.representatives(id,company_id,owner_account_id,recipient_account_id) VALUES($1,$2,$3,$4)',[invite,company,owner,rep]);
 await assert.rejects(tx(stranger,propose));await tx(owner,propose);
 assert.equal(await read(rep),0);
 const update=(actor,state)=>tx(actor,q=>count(q,'UPDATE organizations.representatives SET state=$2 WHERE id=$1 RETURNING state',[invite,state]));
 await assert.rejects(update(owner,'active'));
 assert.equal(await update(stranger,'active'),0);
 assert.equal(await update(rep,'active'),1);
 assert.equal(await read(rep),1);
 assert.equal(await tx(rep,q=>count(q,"UPDATE organizations.companies SET name='Other' WHERE id=$1 RETURNING id",[company])),0);
 assert.equal(await update(owner,'revoked'),1);
 assert.equal(await read(rep),0);
 await assert.rejects(update(rep,'active'));
});

test('private HTTP registration and named invitation round trip enforce identity, projections and consent',async()=>{
 const auth=async req=>({a:{accountId:owner},b:{accountId:rep},c:{accountId:stranger}}[req.headers.get('authorization')]??null);
 const repository=makePgOrganizations({transaction:fn=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE evolve_runtime');return fn(q);})});
 const handler=makeOrganizationsHandler(repository,auth);
 const request=(path,token,method='GET',body)=>handler(new Request('https://example.test/api/v1/organizations'+path,{
  method,headers:{...(token?{Authorization:token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,
 }));
 assert.equal((await request('',null)).status,401);
 assert.equal((await request('/companies','a','POST',{name:'New studio',summary:'Private notes',verified:true})).status,400);
 const saved=await request('/companies','a','POST',{name:'New studio',summary:'Private notes'});
 assert.equal(saved.status,201);
 const {data:row}=await saved.json();
 assert.equal(row.verification,'unverified');
 assert.equal(row.visibility,'private');
 assert.equal((await request('/companies/'+row.id,'c')).status,404);
 assert.equal((await request('/invites','c','POST',{companyId:row.id,recipient:rep})).status,404);
 const proposed=await request('/invites','a','POST',{companyId:row.id,recipient:rep});
 assert.equal(proposed.status,201);
 const {data:proposal}=await proposed.json();
 const inbox=(await (await request('','b')).json()).data.invitations;
 assert.equal(inbox.find(x=>x.id===proposal.id)?.companyName,'New studio');
 assert.equal(JSON.stringify(inbox).includes('Private notes'),false);
 assert.equal((await request('/companies/'+row.id,'b')).status,404);
 assert.equal((await request('/invites/'+proposal.id,'a','PATCH',{action:'accept'})).status,404);
 assert.equal((await request('/invites/'+proposal.id,'b','PATCH',{action:'accept'})).status,200);
 assert.equal((await request('/companies/'+row.id,'b')).status,200);
 assert.equal((await request('/companies/'+row.id,'b','PATCH',{name:'Agent',summary:''})).status,404);
 assert.equal((await request('/invites/'+proposal.id,'a','PATCH',{action:'revoke'})).status,200);
 assert.equal((await request('/companies/'+row.id,'b')).status,404);
});
