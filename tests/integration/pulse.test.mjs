import assert from 'node:assert/strict';
import {before,beforeEach,after,test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {once} from 'node:events';
import {makeHttpServer} from '../../apps/api/src/bootstrap/httpServer.ts';
import {makePulseHandler} from '../../apps/api/src/modules/pulse/http/pulse.ts';
import {makePgPulse} from '../../apps/api/src/modules/pulse/infrastructure/pgPulse.ts';

const maker='60000000-0000-4000-8000-000000000001', reader='60000000-0000-4000-8000-000000000002', suspended='60000000-0000-4000-8000-000000000003';
const db=new PGlite();
const runtime={transaction:fn=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE evolve_runtime');return fn(q);})};
const actor=(id,fn)=>runtime.transaction(async q=>{await q.query("SELECT set_config('evolve.actor_id',$1,true)",[id]);return fn(q);});
const repo=makePgPulse(runtime);
const identity=async r=>({maker:{accountId:maker},reader:{accountId:reader},suspended:{accountId:suspended}}[r.headers.get('authorization')]??null);
const handler=makePulseHandler(repo,identity);
const call=(suffix='',token='maker',method='GET',raw,handle=handler)=>handle(new Request('https://example.test/api/v1/pulse/posts'+suffix,{
 method,headers:{...(token?{Authorization:token}:{}),...(raw!==undefined?{'Content-Type':'application/json'}:{})},
 ...(raw===undefined?{}:{body:JSON.stringify(raw)}),
}));
const data=async (r,status=200)=>{const response=await r;assert.equal(response.status,status);assert.equal(response.headers.get('cache-control'),'private, no-store');return (await response.json()).data;};
before(async()=>{
 for(const f of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0012_pulse_foundation.sql']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+f,import.meta.url),'utf8'));
 }
 await db.query("INSERT INTO identity.accounts(id,state) VALUES($1,'active'),($2,'active'),($3,'suspended')",[maker,reader,suspended]);
 await actor(maker,q=>q.query("INSERT INTO forge.projects(id,owner_account_id,title) VALUES('70000000-0000-4000-8000-000000000001',$1,'Private reference must never appear')",[maker]));
});
after(()=>db.close());
beforeEach(()=>db.exec("DELETE FROM pulse.posts"));

test('signed-in feed writes real posts and exposes only explicit text, not accounts or Forge data',async()=>{
 assert.equal((await call('',null)).status,401);
 assert.equal((await call('','maker','GET',undefined,makePulseHandler(null,identity))).status,503);
 assert.deepEqual(await data(call()),{items:[],nextCursor:null});
 for(const payload of [{body:''},{body:'x'.repeat(2001)},{body:'ok',ownerAccountId:reader},{body:'ok',projectId:'test'},null]){
  assert.equal((await call('','maker','POST',payload)).status,400);
 }
 const own=await data(call('','maker','POST',{body:'  فكرة Pulse 🚀\nsecond line  '}),201);
 assert.deepEqual(Object.keys(own).sort(),['body','bookmarked','commentCount','createdAt','id','isMine','reacted','reactionCount']);
 assert.equal(own.body,'فكرة Pulse 🚀\nsecond line');
 assert.equal(own.isMine,true);
 assert.equal((await data(call('/'+own.id,'reader'))).isMine,false);
 assert.deepEqual((await data(call('','reader'))).items,[{...own,isMine:false}]);
 assert.deepEqual(await data(call('','suspended')),{items:[],nextCursor:null});
 assert.equal((await call('/'+own.id,'reader','DELETE')).status,404);
 await assert.rejects(actor(reader,q=>q.query('INSERT INTO pulse.posts(id,author_account_id,body) VALUES($1,$2,$3)',['70000000-0000-4000-8000-000000000099',maker,'not mine'])));
 assert.equal((await actor('',q=>q.query('SELECT id FROM pulse.posts'))).rows.length,0);
 assert.equal((await actor(reader,q=>q.query('DELETE FROM pulse.posts WHERE id=$1 RETURNING id',[own.id]))).rows.length,0);
 for(const role of ['anon','authenticated']) {
  const grant=(await db.query("SELECT rolname FROM pg_roles WHERE rolname=$1",[role])).rows;
  if(!grant.length) await db.exec('CREATE ROLE '+role+' NOLOGIN');
  await assert.rejects(db.transaction(async q=>{await q.exec('SET LOCAL ROLE '+role);return q.query('SELECT id FROM pulse.posts');}));
 }
 assert.deepEqual(await data(call('/'+own.id,'maker','DELETE')),{deleted:true});
 assert.equal((await call('/'+own.id,'reader')).status,404);
});

test('comments, reactions and bookmarks are durable, idempotent and account-scoped',async()=>{
 const post=await data(call('','maker','POST',{body:'Pulse discussion'}),201);
 const root='/'+post.id;
 const comment=await data(call(root+'/comments','reader','POST',{body:'Visible comment'}),201);
 assert.deepEqual(Object.keys(comment).sort(),['body','createdAt','id','isMine']);
 assert.deepEqual((await data(call(root+'/comments','maker'))).items,[{...comment,isMine:false}]);
 assert.equal((await call(root+'/comments/'+comment.id,'maker','DELETE')).status,404);
 await data(call(root+'/reaction','reader','POST'));
 const again=await data(call(root+'/reaction','reader','POST'));
 assert.equal(again.reactionCount,1);
 assert.equal(again.reacted,true);
 const owner=await data(call(root,'maker'));
 assert.equal(owner.reactionCount,1); assert.equal(owner.reacted,false); assert.equal(owner.commentCount,1);
 assert.equal((await actor(maker,q=>q.query('SELECT account_id FROM pulse.reactions'))).rows.length,0);
 await data(call(root+'/bookmark','reader','POST'));
 assert.equal((await data(call(root,'reader'))).bookmarked,true);
 assert.equal((await data(call(root,'maker'))).bookmarked,false);
 assert.equal((await actor(maker,q=>q.query('SELECT account_id FROM pulse.bookmarks'))).rows.length,0);
 await data(call(root+'/reaction','reader','DELETE'));
 assert.equal((await data(call(root,'maker'))).reactionCount,0);
 await data(call(root+'/bookmark','reader','DELETE'));
 assert.equal((await data(call(root,'reader'))).bookmarked,false);
 await data(call(root+'/comments/'+comment.id,'reader','DELETE'));
 assert.equal((await data(call(root,'maker'))).commentCount,0);
 assert.equal((await call(root+'/comments','suspended','POST',{body:'denied'})).status,404);
 const confidential=(await actor(maker,q=>q.query('SELECT title FROM forge.projects'))).rows;
 assert.equal(confidential.length,1);
 await data(call(root,'maker','DELETE'));
 assert.equal((await call(root+'/comments','reader')).status,404);
 assert.equal((await call(root+'/bookmark','reader','POST')).status,404);
 assert.equal((await call('?cursor=bad','reader')).status,400);
});

test('keyset pagination is bounded, deterministic and rejects duplicate cursor arguments',async()=>{
 await actor(maker,async q=>{
  for(let n=0;n<27;n++) await q.query('INSERT INTO pulse.posts(id,author_account_id,body) VALUES($1,$2,$3)',[
   '70000000-0000-4000-8000-'+String(n+100).padStart(12,'0'),maker,'Page '+n,
  ]);
 });
 const first=await data(call('','reader'));
 assert.equal(first.items.length,25);
 assert.ok(first.nextCursor);
 const second=await data(call('?cursor='+encodeURIComponent(first.nextCursor),'reader'));
 assert.equal(second.items.length,2);
 assert.equal(second.nextCursor,null);
 assert.equal(new Set([...first.items,...second.items].map(x=>x.id)).size,27);
 assert.equal((await call('?cursor=a&cursor=b','reader')).status,400);
});


test('real HTTP bridge accepts bodyless interaction from configured web origin without broader CORS changes',async()=>{
 const origin='https://web.example.test';
 const server=makeHttpServer(origin,handler);
 server.listen(0,'127.0.0.1');
 try {
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port+'/api/v1/pulse/posts';
  const p=await data(fetch(base,{method:'POST',headers:{Origin:origin,Authorization:'maker','Content-Type':'application/json'},
   body:JSON.stringify({body:'Test through real HTTP bridge'})}),201);
  const target=base+'/'+p.id+'/reaction';
  const preflight=await fetch(target,{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST',
   'Access-Control-Request-Headers':'authorization'}});
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
  assert.match(preflight.headers.get('access-control-allow-methods'),/\bPOST\b/);
  const rejection=await fetch(target,{method:'POST',headers:{Origin:'https://not-ours.example.test',Authorization:'reader'}});
  assert.equal(rejection.status,403);
  const updated=await data(fetch(target,{method:'POST',headers:{Origin:origin,Authorization:'reader'}}));
  assert.equal(updated.reactionCount,1);
  assert.equal(updated.reacted,true);
 } finally {
  server.close();
  await once(server,'close');
 }
});
