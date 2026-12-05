import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {driftHttpFixture} from '../support/driftHttpFixture.mjs';

test('Cast HTTP shows only eligible metadata before pickup; claims are private and stable',async t=>{
 const f=await driftHttpFixture({enableCast:true});
 t.after(f.close);
 const request=(who,path='bottles',method='GET',body)=>fetch(f.url+'/api/v1/cast/'+path,{
  method,headers:{...(who?{authorization:'Bearer '+f.tokens[who]}:{}),...(body?{'content-type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),
 });
 assert.equal((await request(null)).status,401);
 const input={nonce:randomUUID(),body:'A quiet hello 🌊'};
 assert.equal((await request('first','bottles','POST',{...input,room:'secret'})).status,400);
 const response=await request('first','bottles','POST',input);
 assert.equal(response.status,201);
 const bottle=(await response.json()).data;
 assert.deepEqual((await (await request('first')).json()).data,[]);
 const listed=(await (await request('second')).json()).data;
 assert.deepEqual(listed,[{id:bottle.id,expiresAt:bottle.expiresAt}]);
 assert.deepEqual((await (await request('outsider','availability')).json()).data,{count:1,nextExpiry:bottle.expiresAt});
 const claimPath='bottles/'+bottle.id+'/pickup';
 assert.equal((await request('first',claimPath,'POST')).status,404);
 const claimed=await request('second',claimPath,'POST');
 assert.equal(claimed.headers.get('cache-control'),'private, no-store');
 const {data:chat}=await claimed.json();
 assert.equal(chat.firstMessage.body,input.body);
 assert.equal(chat.peerAlias,'BottleCaster');
 assert.deepEqual(Object.keys(chat).sort(),['expiresAt','firstMessage','id','peerAlias']);
 assert.deepEqual((await (await request('second',claimPath,'POST')).json()).data,chat);
 assert.equal((await request('outsider',claimPath,'POST')).status,404);
 assert.equal((await (await request('outsider','availability')).json()).data.count,0);
 assert.deepEqual((await (await request('outsider')).json()).data,[]);
});

test('Cast HTTP is off without its independent flag',async t=>{
 const f=await driftHttpFixture();
 t.after(f.close);
 assert.equal((await fetch(f.url+'/api/v1/cast/bottles',{headers:{authorization:'Bearer '+f.tokens.first}})).status,404);
});
