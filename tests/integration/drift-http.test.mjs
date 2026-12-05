import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {driftHttpFixture} from '../support/driftHttpFixture.mjs';

test('Drift HTTP authorizes the standing room through Link and hides identities',async t=>{
 const fixture=await driftHttpFixture();
 t.after(fixture.close);
 const api=(part,who,method='GET',body)=>fetch(fixture.url+'/api/v1/drift/'+part,{
  method,headers:{...(who?{authorization:'Bearer '+fixture.tokens[who]}:{}),...(body?{'content-type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),
 });
 assert.equal((await api('session',null)).status,401);
 assert.equal((await api('messages','outsider')).status,404);
 assert.equal((await api('session','first','POST',{alias:'QuietWave',roomId:randomUUID()})).status,400);
 const joined=await api('session','first','POST',{alias:'QuietWave'});
 assert.equal(joined.headers.get('cache-control'),'private, no-store');
 const {data:session}=await joined.json();
 assert.deepEqual(Object.keys(session).sort(),['alias','expiresAt']);
 assert.equal(session.alias,'QuietWave');
 assert.equal((await api('session','second','POST',{alias:'quietwave'})).status,409);
 assert.equal((await api('session','second','POST',{alias:'MoonCove'})).status,200);
 assert.equal((await api('session','first','PATCH',{alias:'RiverCove'})).status,200);
 const msg={body:'hello 🌊',nonce:randomUUID()};
 assert.equal((await api('messages','first','POST',msg)).status,201);
 assert.equal((await api('messages','first','POST',msg)).status,201);
 const {data:lines}=await (await api('messages','second')).json();
 assert.equal(lines.length,1);
 assert.deepEqual(Object.keys(lines[0]).sort(),['alias','body','createdAt','expiresAt','id','isMine']);
 assert.equal(lines[0].alias,'RiverCove');
 assert.equal(lines[0].isMine,false);
 assert.equal((await api('session','first','DELETE')).status,200);
 assert.equal((await api('messages','first')).status,404);
 assert.equal((await api('messages','first','POST',msg)).status,404);
 assert.deepEqual(await (await api('session','first')).json(),{data:null});
 assert.equal((await api('messages','second')).status,200);
});

test('Drift is unavailable with its API flag off',async t=>{
 const fixture=await driftHttpFixture({enabled:false});
 t.after(fixture.close);
 assert.equal((await fetch(fixture.url+'/api/v1/drift/session',{
  headers:{authorization:'Bearer '+fixture.tokens.first},
 })).status,404);
});
