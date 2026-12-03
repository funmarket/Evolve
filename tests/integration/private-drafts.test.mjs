import {readFile} from 'node:fs/promises';
import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {makeDraftHandler} from '../../apps/api/src/modules/forge/http/drafts.ts';
import {makeDraftService} from '../../apps/api/src/modules/forge/application/privateDrafts.ts';
import {makePgDraftRepository} from '../../apps/api/src/modules/forge/infrastructure/pgDrafts.ts';

const A='11111111-1111-4111-8111-111111111111';
const B='22222222-2222-4222-8222-222222222222';
const db=new PGlite();
let handle;
const migration=new URL('../../packages/database/migrations/0001_identity_forge.sql',import.meta.url);
before(async()=>{
 await db.exec(await readFile(migration,'utf8'));
 await db.exec('CREATE ROLE evolve_test_runtime NOLOGIN');
 await db.exec('GRANT USAGE ON SCHEMA forge TO evolve_test_runtime');
 await db.exec('GRANT SELECT, INSERT, UPDATE ON forge.projects TO evolve_test_runtime');
 for(const id of [A,B])await db.query('INSERT INTO identity.accounts(id) VALUES ($1)',[id]);
 const runtime={transaction:fn=>db.transaction(async tx=>{
  await tx.exec('SET LOCAL ROLE evolve_test_runtime');
  return fn(tx);
 })};
 const repo=makePgDraftRepository(runtime);
 // Integration fixture only. No production bearer/session provider is registered here.
 const resolveActor=async request=>{
  const token=request.headers.get('Authorization');
  return token==='Bearer fixture-a'?{accountId:A}:token==='Bearer fixture-b'?{accountId:B}:null;
 };
 handle=makeDraftHandler(makeDraftService(repo),resolveActor);
});
after(async()=>{await db.close()});

function req(method,path,actor,body,headers={}){
 return new Request('http://localhost/api/v1'+path,{
  method,headers:{...(actor?{Authorization:'Bearer fixture-'+actor}:{}),...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},
  ...(body===undefined?{}:{body:JSON.stringify(body)}),
 });
}
async function make(title='Private prototype'){
 const response=await handle(req('POST','/projects','a',{title,summary:'Not yet public'}));
 assert.equal(response.status,201);
 assert.equal(response.headers.get('Cache-Control'),'private, no-store');
 const {data}=await response.json();
 return data;
}

test('owner can create, save, and reopen the same private draft',async()=>{
 const draft=await make();
 assert.equal(draft.revision,1);
 assert.equal(draft.state,'draft');
 assert.equal('ownerAccountId' in draft,false);
 const patch=await handle(req('PATCH','/projects/'+draft.id,'a',{title:'Updated prototype',summary:null,expectedRevision:1}));
 assert.equal(patch.status,200);
 const opened=await handle(req('GET','/projects/'+draft.id,'a'));
 assert.deepEqual((await opened.json()).data,{...(await patch.json()).data,revision:2});
});
test('guest, a different account and an injected owner header cannot view or edit a private draft',async()=>{
 const draft=await make();
 const guest=await handle(req('GET','/projects/'+draft.id));
 assert.equal(guest.status,401);
 const injected=await handle(req('GET','/projects/'+draft.id,'b',undefined,{'x-account-id':A}));
 assert.equal(injected.status,404);
 const missing=await handle(req('GET','/projects/33333333-3333-4333-8333-333333333333','b'));
 assert.deepEqual(await injected.json(),await missing.json());
 const update=await handle(req('PATCH','/projects/'+draft.id,'b',{title:'Foreign write',summary:null,expectedRevision:1}));
 assert.equal(update.status,404);
 const listed=await handle(req('GET','/projects','b'));
 assert.deepEqual((await listed.json()).data,{items:[],nextCursor:null});
});
test('rejects ownership and visibility changes and compares revision atomically',async()=>{
 const draft=await make('Original');
 const forged=await handle(req('PATCH','/projects/'+draft.id,'a',{title:'Changed',summary:null,expectedRevision:1,ownerAccountId:B,state:'published'}));
 assert.equal(forged.status,400);
 const results=await Promise.all(['First','Second'].map(title=>handle(req('PATCH','/projects/'+draft.id,'a',{title,summary:null,expectedRevision:1}))));
 assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
});
test('bounds pagination and does not expose a foreign or malformed cursor as data',async()=>{
 await make('Another draft');
 const first=await handle(req('GET','/projects?limit=1','a'));
 const {data}=await first.json();
 assert.equal(data.items.length,1);
 assert.ok(data.nextCursor);
 const next=await handle(req('GET','/projects?limit=1&cursor='+encodeURIComponent(data.nextCursor),'a'));
 const two=(await next.json()).data.items;
 assert.equal(two.length,1);
 assert.notEqual(two[0].id,data.items[0].id);
 const foreign=await handle(req('GET','/projects?limit=1&cursor='+encodeURIComponent(data.nextCursor),'b'));
 assert.deepEqual((await foreign.json()).data.items,[]);
 assert.equal((await handle(req('GET','/projects?limit=101','a'))).status,400);
 assert.equal((await handle(req('GET','/projects?cursor=junk','a'))).status,400);
});
test('runtime role without transaction-local actor cannot find or insert projects',async()=>{
 await db.transaction(async tx=>{
  await tx.exec('SET LOCAL ROLE evolve_test_runtime');
  assert.deepEqual((await tx.query('SELECT id FROM forge.projects')).rows,[]);
 });
 await assert.rejects(db.transaction(async tx=>{
  await tx.exec('SET LOCAL ROLE evolve_test_runtime');
  await tx.query("INSERT INTO forge.projects(id,owner_account_id,title) VALUES ($1,$2,'No actor')",['44444444-4444-4444-8444-444444444444',A]);
 }), /row-level security/i);
});
test('oversized and non-JSON requests fail without trying to save',async()=>{
 const oversize=await handle(req('POST','/projects','a',{title:'x',summary:'z'.repeat(9000)}));
 assert.equal(oversize.status,413);
 const bad=await handle(req('POST','/projects','a',{title:'x'},{'Content-Type':'text/plain'}));
 assert.equal(bad.status,415);
});
