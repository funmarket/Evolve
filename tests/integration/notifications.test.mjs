import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {makePgLink} from '../../apps/api/src/modules/link/infrastructure/pgLink.ts';
import {makeLinkHandler} from '../../apps/api/src/modules/link/http/link.ts';
import {makePgNotifications} from '../../apps/api/src/modules/notifications/infrastructure/pgNotifications.ts';
import {makeNotificationsHandler} from '../../apps/api/src/modules/notifications/http/notifications.ts';

const db=new PGlite();
const actors={a:randomUUID(),b:randomUUID(),c:randomUUID()};
const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
const resolve=async req=>{const accountId=actors[req.headers.get('authorization')];return accountId?{accountId}:null;};
const link=makeLinkHandler(makePgLink(runtime),resolve);
const notifications=makeNotificationsHandler(makePgNotifications(runtime),resolve);
function call(handle,path,actor,method='GET',payload){
 return handle(new Request('https://example.test/api/v1/'+path,{method,
  headers:{...(actor?{Authorization:actor}:{}),...(payload===undefined?{}:{'Content-Type':'application/json'})},
  ...(payload===undefined?{}:{body:JSON.stringify(payload)}),
 }));
}
const n=(path,actor,method='GET')=>call(notifications,'notifications'+path,actor,method);
const l=(path,actor,method='GET',payload)=>call(link,'link'+path,actor,method,payload);
async function read(response,status=200){
 const r=await response;assert.equal(r.status,status);assert.equal(r.headers.get('cache-control'),'private, no-store');
 return (await r.json()).data;
}
before(async()=>{
 await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
 for(const f of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0013_link_foundation.sql','0014_notifications_foundation.sql'])
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+f,import.meta.url),'utf8'));
 for(const id of Object.values(actors))await db.query('INSERT INTO identity.accounts(id) VALUES($1)',[id]);
});
after(()=>db.close());

test('real producer commits one minimal notice; unread, read, foreign denial and live destination match',async()=>{
 assert.equal((await n('/count',null)).status,401);
 assert.equal((await call(makeNotificationsHandler(null,resolve),'notifications/count','a')).status,503);
 const {reference}=await read(l('/reference','b','POST'));
 const t=await read(l('/threads','a','POST',{reference}),201);
 await read(l('/threads','a','POST',{reference}),201);
 const thread='/threads/'+t.id;
 const b=await read(n('','b'));
 assert.equal(b.items.length,1);
 const item=b.items[0];
 assert.deepEqual(Object.keys(item).sort(),['createdAt','destination','id','kind','readAt']);
 assert.deepEqual(item.destination,{kind:'link',id:t.id});
 assert.equal(item.kind,'link_request');assert.equal(item.readAt,null);
 assert.deepEqual(await read(n('/count','b')),{unread:1});
 assert.deepEqual((await read(n('','a'))).items,[]);
 assert.deepEqual((await read(n('','c'))).items,[]);
 assert.equal((await n('/'+item.id+'/read','c','POST')).status,404);
 assert.equal((await l(thread,'c')).status,404);
 const first=await read(n('/'+item.id+'/read','b','POST'));
 assert.ok(first.readAt);
 assert.equal((await read(n('/'+item.id+'/read','b','POST'))).readAt,first.readAt);
 assert.deepEqual(await read(n('/count','b')),{unread:0});
 await read(l(thread+'/decision','b','POST',{accept:true}));
 await read(l(thread+'/decision','b','POST',{accept:true}));
 assert.deepEqual((await read(n('','b'))).items,[]);
 assert.equal((await read(n('','a'))).items[0].kind,'link_accepted');
 const msg={body:'private content never in the notification',nonce:randomUUID()};
 await read(l(thread+'/messages','a','POST',msg),201);
 await read(l(thread+'/messages','a','POST',msg),201);
 const after=await read(n('','b'));
 assert.equal(after.items.length,1);assert.equal(after.items[0].kind,'link_message');
 const keys=JSON.stringify(after);
 for(const hidden of [msg.body,msg.nonce,actors.a,actors.b,actors.c])assert.ok(!keys.includes(hidden));
 await read(l(thread+'/block','a','POST'));
 assert.equal((await n('/'+after.items[0].id+'/read','b','POST')).status,404);
 assert.equal((await l(thread,'b')).status,404);
 assert.deepEqual(await read(n('/count','b')),{unread:0});
 assert.deepEqual((await read(n('','a'))).items,[]);
 await read(l(thread+'/unblock','a','POST'));
 assert.equal((await l(thread,'b')).status,200);
 assert.deepEqual((await read(n('','b'))).items,[]);
 assert.deepEqual((await read(n('','a'))).items,[]);
 assert.equal((await n('?cursor=malformed','b')).status,400);
});

test('bounded pagination and no direct browser/runtime access',async()=>{
 const {reference}=await read(l('/reference','c','POST'));
 const t=await read(l('/threads','a','POST',{reference}),201);
 const thread='/threads/'+t.id;
 await read(l(thread+'/decision','c','POST',{accept:true}));
 for(let i=0;i<27;i++)await read(l(thread+'/messages','a','POST',{body:'Message '+i,nonce:randomUUID()}),201);
 const p=await read(n('','c'));
 assert.equal(p.items.length,25);assert.ok(p.nextCursor);
 const p2=await read(n('?cursor='+encodeURIComponent(p.nextCursor),'c'));
 assert.equal(p2.items.length,2);assert.equal(p2.nextCursor,null);
 assert.equal(new Set([...p.items,...p2.items].map(x=>x.id)).size,27);
 assert.deepEqual(await read(n('/count','c')),{unread:27});
 for(const role of ['evolve_runtime','anon','authenticated'])await assert.rejects(
  db.transaction(async x=>{await x.exec('SET LOCAL ROLE '+role);await x.query('SELECT * FROM notifications.items');}));
});

test('rolling back the authoritative insert rolls back notice creation too',async()=>{
 const tx=async fn=>db.transaction(async q=>{await q.exec('SET LOCAL ROLE evolve_runtime');await q.query("SELECT set_config('evolve.actor_id',$1,true)",[actors.c]);return fn(q);});
 const inbox=await read(n('','c'));
 const thread=inbox.items[0].destination.id;
 const baseline=await read(n('/count','a'));
 await assert.rejects(tx(async q=>{
  const result=await q.query("SELECT link.write('send',$1,NULL,$2,$3) AS result",[thread,'Rollback fixture',randomUUID()]);
  assert.ok(result.rows[0].result.id);
  throw new Error('rollback fixture');
 }),/rollback fixture/);
 assert.deepEqual(await read(n('/count','a')),baseline);
 const messages=await read(l('/threads/'+thread+'/messages','a'));
 assert.ok(messages.items.every(m=>m.body!=='Rollback fixture'));
});
