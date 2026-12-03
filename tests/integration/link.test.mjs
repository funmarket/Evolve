import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {makePgLink} from '../../apps/api/src/modules/link/infrastructure/pgLink.ts';
import {makeLinkHandler} from '../../apps/api/src/modules/link/http/link.ts';

const db=new PGlite();
const users={first:randomUUID(),second:randomUUID(),other:randomUUID()};
const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
const service=makePgLink(runtime);
const auth=async req=>{const accountId=users[req.headers.get('authorization')];return accountId?{accountId}:null;};
const handler=makeLinkHandler(service,auth);
const call=(path,user='first',method='GET',body,endpoint=handler)=>endpoint(new Request('https://example.test/api/v1/link'+path,{
 method,headers:{...(user?{Authorization:user}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})
}));
async function data(response,status=200) {
 const result=await response;
 assert.equal(result.status,status);
 assert.equal(result.headers.get('cache-control'),'private, no-store');
 return (await result.json()).data;
}
before(async()=>{
 await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
 for(const migration of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0013_link_foundation.sql']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+migration,import.meta.url),'utf8'));
 }
 for(const id of Object.values(users))await db.query('INSERT INTO identity.accounts(id) VALUES($1)',[id]);
});
after(()=>db.close());

test('real DB: opt-in reference, named recipient consent, durable participant-only messages, reciprocal blocks',async()=>{
 assert.equal((await call('/threads',null)).status,401);
 assert.equal((await call('/threads','first','GET',undefined,makeLinkHandler(null,auth))).status,503);
 assert.deepEqual(await data(call('/reference','second')),{reference:null});
 const {reference}=await data(call('/reference','second','POST'));
 assert.notEqual(reference,users.second);
 assert.equal((await data(call('/reference','second','POST'))).reference,reference);
 assert.equal((await call('/threads','first','POST',{reference:users.second})).status,404);
 assert.equal((await call('/threads','second','POST',{reference})).status,404);
 const t=await data(call('/threads','first','POST',{reference}),201);
 assert.deepEqual(Object.keys(t).sort(),['createdAt','id','incoming','state','updatedAt']);
 assert.equal(t.state,'pending');assert.equal(t.incoming,false);
 assert.equal((await data(call('/threads','first','POST',{reference}),201)).id,t.id);
 assert.equal((await call('/threads/'+t.id,'other')).status,404);
 assert.equal((await call('/threads/'+t.id+'/decision','first','POST',{accept:true})).status,404);
 assert.equal((await call('/threads/'+t.id+'/messages','first','POST',{body:'not yet',nonce:randomUUID()})).status,404);
 const incoming=(await data(call('/threads','second'))).items[0];
 assert.equal(incoming.incoming,true);
 const accept=await data(call('/threads/'+t.id+'/decision','second','POST',{accept:true}));
 assert.equal(accept.state,'accepted');
 const message={body:'مرحبا Link',nonce:randomUUID()};
 const sent=await data(call('/threads/'+t.id+'/messages','first','POST',message),201);
 assert.deepEqual(Object.keys(sent).sort(),['body','createdAt','id','isMine']);
 assert.equal((await data(call('/threads/'+t.id+'/messages','first','POST',message),201)).id,sent.id);
 assert.equal((await call('/threads/'+t.id+'/messages','first','POST',{...message,body:'different'})).status,409);
 assert.deepEqual((await data(call('/threads/'+t.id+'/messages','second'))).items,[{...sent,isMine:false}]);
 assert.equal((await call('/threads/'+t.id+'/messages','other')).status,404);
 assert.equal((await call('/threads?cursor=bad','first')).status,400);
 assert.equal((await data(call('/threads/'+t.id+'/block','second','POST'))).blocked,true);
 for(const user of ['first','second']){
  assert.equal((await call('/threads/'+t.id,user)).status,404);
  assert.equal((await call('/threads/'+t.id+'/messages',user)).status,404);
  assert.deepEqual((await data(call('/threads',user))).items,[]);
 }
 assert.equal((await call('/threads','first','POST',{reference})).status,404);
 await assert.rejects(runtime.transaction(tx=>tx.query('SELECT body FROM link.messages')));
 assert.deepEqual((await data(call('/blocks','first'))).items,[]);
 assert.equal((await data(call('/blocks','second'))).items[0].id,t.id);
 assert.equal((await call('/threads/'+t.id+'/unblock','other','POST')).status,404);
 await data(call('/threads/'+t.id+'/block','first','POST'));
 await data(call('/threads/'+t.id+'/unblock','second','POST'));
 assert.equal((await call('/threads/'+t.id,'second')).status,404);
 await data(call('/threads/'+t.id+'/unblock','first','POST'));
 assert.equal((await data(call('/threads/'+t.id,'second'))).state,'accepted');
 await data(call('/reference','second','DELETE'));
 assert.deepEqual(await data(call('/reference','second')),{reference:null});
});

test('real DB: blind repeated requests, declined consent and explicit authorization gates',async()=>{
 const {reference}=await data(call('/reference','other','POST'));
 const results=await Promise.all(Array.from({length:4},()=>data(call('/threads','first','POST',{reference}),201)));
 assert.equal(new Set(results.map(r=>r.id)).size,1);
 const p='/threads/'+results[0].id;
 const t=await data(call(p+'/decision','other','POST',{accept:false}));
 assert.equal(t.state,'declined');
 assert.equal((await call(p+'/decision','other','POST',{accept:true})).status,404);
 assert.equal((await call(p+'/messages','first','POST',{nonce:randomUUID(),body:'pending'})).status,404);
 assert.equal((await call('/threads','first','POST',{reference,sender:users.second})).status,400);
 await db.query("UPDATE identity.accounts SET state='suspended' WHERE id=$1",[users.other]);
 assert.equal((await call(p,'first')).status,404);
 assert.equal((await call('/reference','other')).status,404);
 for(const role of ['anon','authenticated']){
  await assert.rejects(db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE '+role);await tx.query("SELECT link.read('list',NULL,NULL,NULL)");}));
 }
});

test('real DB: message page cursor is bounded; duplicate sends are idempotent',async()=>{
 const p='/threads/'+(await data(call('/threads','first'))).items[0].id;
 const fixed={nonce:randomUUID(),body:'Retry fixture'};
 const sent=await Promise.all(Array.from({length:4},()=>data(call(p+'/messages','second','POST',fixed),201)));
 assert.equal(new Set(sent.map(r=>r.id)).size,1);
 for(let n=0;n<27;n++)await data(call(p+'/messages','second','POST',{nonce:randomUUID(),body:'Pagination '+n}),201);
 const page1=await data(call(p+'/messages','first'));
 assert.equal(page1.items.length,25);
 const page2=await data(call(p+'/messages?cursor='+encodeURIComponent(page1.nextCursor),'first'));
 assert.ok(page2.items.length>0);assert.equal(page2.nextCursor,null);
 assert.equal(new Set([...page1.items,...page2.items].map(m=>m.id)).size,page1.items.length+page2.items.length);
 for(let n=0;n<2;n++)await data(call(p+'/messages','second','POST',{nonce:randomUUID(),body:'Rate '+n}),201);
 assert.equal((await call(p+'/messages','second','POST',{nonce:randomUUID(),body:'Over limit'})).status,429);
});
