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
 for (const name of ['0002_supabase_runtime.sql','0003_forge_lifecycle.sql']) {
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+name,import.meta.url),'utf8'));
 }
 for(const id of [A,B])await db.query('INSERT INTO identity.accounts(id) VALUES ($1)',[id]);
 const runtime={transaction:fn=>db.transaction(async tx=>{
  await tx.exec('SET LOCAL ROLE evolve_runtime');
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
  await tx.exec('SET LOCAL ROLE evolve_runtime');
  assert.deepEqual((await tx.query('SELECT id FROM forge.projects')).rows,[]);
 });
 await assert.rejects(db.transaction(async tx=>{
  await tx.exec('SET LOCAL ROLE evolve_runtime');
  await tx.query("INSERT INTO forge.projects(id,owner_account_id,title) VALUES ($1,$2,'No actor')",['44444444-4444-4444-8444-444444444444',A]);
 }), /row-level security/i);
});
test('oversized and non-JSON requests fail without trying to save',async()=>{
 const oversize=await handle(req('POST','/projects','a',{title:'x',summary:'z'.repeat(9000)}));
 assert.equal(oversize.status,413);
 const bad=await handle(req('POST','/projects','a',{title:'x'},{'Content-Type':'text/plain'}));
 assert.equal(bad.status,415);
});

test('Forge preserves private versions across objectives, placeholders, closure and archive',async()=>{
 const initial=await make('Unpublished');
 const path='/projects/'+initial.id;
 const materials={title:'Unpublished next',summary:null,objectives:[{label:'Validate demand',done:false}],team:[{name:'Design lead',role:'Design'}],expectedRevision:1};
 const edited=await handle(req('PATCH',path,'a',materials));assert.equal(edited.status,200);
 assert.deepEqual((await edited.json()).data.objectives,materials.objectives);
 const closed=await handle(req('POST',path+'/lifecycle','a',{action:'close',reason:'withdrawn',expectedRevision:2}));
 assert.equal(closed.status,200);assert.equal((await closed.json()).data.closeReason,'withdrawn');
 const read=await handle(req('GET',path,'a'));assert.equal((await read.json()).data.state,'closed');
 assert.equal((await handle(req('PATCH',path,'a',{title:'Invalid',expectedRevision:3}))).status,409);
 const archived=await handle(req('POST',path+'/lifecycle','a',{action:'archive',expectedRevision:3}));
 assert.equal(archived.status,200);assert.equal((await archived.json()).data.closeReason,'withdrawn');
 const history=await handle(req('GET',path+'/versions','a'));
 assert.equal(history.status,200);assert.equal(history.headers.get('Cache-Control'),'private, no-store');
 assert.deepEqual((await history.json()).data.items.map(x=>[x.revision,x.state,x.title]),[[4,'archived','Unpublished next'],[3,'closed','Unpublished next'],[2,'draft','Unpublished next'],[1,'draft','Unpublished']]);
 assert.equal((await handle(req('GET',path+'/versions','b'))).status,404);
 assert.equal((await handle(req('POST',path+'/lifecycle','b',{action:'archive',expectedRevision:4}))).status,404);
 assert.equal((await handle(req('GET',path+'/versions'))).status,401);
});

test('version storage has no owner or other-account direct write privilege',async()=>{
 const project=await make('Immutable');
 await assert.rejects(db.transaction(async tx=>{
  await tx.exec('SET LOCAL ROLE evolve_runtime');
  await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[A]);
  await tx.query("UPDATE forge.project_versions SET title='Tampered' WHERE project_id=$1",[project.id]);
 }), /permission denied/i);
 await db.transaction(async tx=>{
  await tx.exec('SET LOCAL ROLE evolve_runtime');
  await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[B]);
  assert.deepEqual((await tx.query('SELECT revision FROM forge.project_versions WHERE project_id=$1',[project.id])).rows,[]);
 });
});

test('concurrent transitions and bad payloads cannot alter the winning revision',async()=>{
 const project=await make('Concurrency');const path='/projects/'+project.id;
 const invalid=await handle(req('PATCH',path,'a',{title:'x',expectedRevision:1,team:[{name:'x',role:'y',accountId:B}]}));
 assert.equal(invalid.status,400);
 const race=await Promise.all([
  handle(req('POST',path+'/lifecycle','a',{action:'close',reason:'unsuccessful',expectedRevision:1})),
  handle(req('POST',path+'/lifecycle','a',{action:'archive',expectedRevision:1})),
 ]);
 assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
 const history=await handle(req('GET',path+'/versions?before=2','a'));
 assert.deepEqual((await history.json()).data.items.map(item=>item.revision),[1]);
 assert.equal((await handle(req('GET',path+'/versions?before=2&before=3','a'))).status,400);
});

test('Forge migration backfills only the actual current legacy revision',async()=>{
 const legacy=new PGlite();
 try {
  for(const name of ['0001_identity_forge.sql','0002_supabase_runtime.sql'])
   await legacy.exec(await readFile(new URL('../../packages/database/migrations/'+name,import.meta.url),'utf8'));
  await legacy.query('INSERT INTO identity.accounts(id) VALUES ($1)',[A]);
  await legacy.query("INSERT INTO forge.projects(id,owner_account_id,title,revision) VALUES ($1,$2,'Actual revision only',7)",[B,A]);
  await legacy.exec(await readFile(new URL('../../packages/database/migrations/0003_forge_lifecycle.sql',import.meta.url),'utf8'));
  assert.deepEqual((await legacy.query('SELECT revision,title FROM forge.project_versions WHERE project_id=$1',[B])).rows,[{revision:7,title:'Actual revision only'}]);
 } finally {await legacy.close();}
});
