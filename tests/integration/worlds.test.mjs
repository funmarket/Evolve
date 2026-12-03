import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {makePgWorlds} from '../../apps/api/src/modules/worlds/infrastructure/pgWorlds.ts';
import {makeWorldsHandler} from '../../apps/api/src/modules/worlds/http/worlds.ts';
const db=new PGlite();
const actors={owner:randomUUID(),member:randomUUID(),outsider:randomUUID()};
const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
const resolver=async r=>{const accountId=actors[r.headers.get('authorization')];return accountId?{accountId}:null;};
const handler=makeWorldsHandler(makePgWorlds(runtime),resolver);
const call=(path,actor='owner',method='GET',payload,api=handler)=>api(new Request('https://example.test/api/v1/worlds'+path,{method,
 headers:{...(actor?{Authorization:actor}:{}),...(payload===undefined?{}:{'Content-Type':'application/json'})},
 ...(payload===undefined?{}:{body:JSON.stringify(payload)}),
}));
async function data(response,status=200){
 const r=await response;assert.equal(r.status,status);assert.equal(r.headers.get('cache-control'),'private, no-store');return (await r.json()).data;
}
before(async()=>{
 await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
 for(const migration of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0013_link_foundation.sql','0015_worlds_schema.sql','0016_worlds_membership_api.sql'])
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+migration,import.meta.url),'utf8'));
 for(const id of Object.values(actors))await db.query('INSERT INTO identity.accounts(id) VALUES($1)',[id]);
});
after(()=>db.close());

test('private World is invisible while pending; invite redemption, owner-only approval and revocation persist',async()=>{
 assert.equal((await call('/catalog',null)).status,401);
 assert.equal((await call('/catalog','owner','GET',undefined,makeWorldsHandler(null,resolver))).status,503);
 const privateWorld=await data(call('','owner','POST',{name:'Private Orchard',summary:'Confidential world summary',visibility:'private'}),201);
 assert.equal(privateWorld.role,'owner');
 assert.equal((await call('/'+privateWorld.id,'outsider')).status,404);
 assert.deepEqual((await data(call('/catalog','outsider'))).items,[]);
 assert.equal((await call('/'+privateWorld.id+'/request','member','POST',{note:'Known member'})).status,404);
 assert.equal((await call('/'+privateWorld.id+'/invite','outsider','POST')).status,404);
 const {code}=await data(call('/'+privateWorld.id+'/invite','owner','POST'));
 const request=await data(call('/redeem','member','POST',{code,note:'Known member'}),201);
 assert.deepEqual(Object.keys(request).sort(),['createdAt','id','state']);
 assert.equal((await data(call('/redeem','member','POST',{code,note:'Known member'}),201)).id,request.id);
 assert.equal((await call('/redeem','outsider','POST',{code,note:'Other'})).status,404);
 assert.equal((await call('/'+privateWorld.id,'member')).status,404);
 assert.deepEqual((await data(call('/mine','member'))).items,[]);
 const applications=await data(call('/applications','member'));
 assert.equal(applications.items[0].state,'pending');
 assert.ok(!JSON.stringify(applications).includes(privateWorld.id));
 const requests=await data(call('/'+privateWorld.id+'/requests'));
 assert.equal(requests.items[0].note,'Known member');assert.ok(!JSON.stringify(requests).includes(actors.member));
 assert.equal((await call('/'+privateWorld.id+'/requests/'+request.id,'member','POST',{action:'approve'})).status,404);
 await data(call('/'+privateWorld.id+'/requests/'+request.id,'owner','POST',{action:'approve'}));
 assert.equal((await data(call('/'+privateWorld.id,'member'))).role,'member');
 assert.equal((await call('/'+privateWorld.id+'/requests','member')).status,404);
 await data(call('/'+privateWorld.id+'/requests/'+request.id,'owner','POST',{action:'revoke'}));
 assert.equal((await call('/'+privateWorld.id,'member')).status,404);
 assert.deepEqual((await data(call('/mine','member'))).items,[]);
 assert.equal((await data(call('/applications','member'))).items[0].state,'revoked');
});

test('public discovery returns only intended metadata; owners can decline, revoke invite, and blocks hide restricted records',async()=>{
 const pub=await data(call('','owner','POST',{name:'Public Orchard',summary:'Visible description',visibility:'public'}),201);
 const catalog=await data(call('/catalog','member'));
 assert.equal(catalog.items.length,1);
 assert.deepEqual(Object.keys(catalog.items[0]).sort(),['createdAt','id','name','role','summary','visibility']);
 const req=await data(call('/'+pub.id+'/request','member','POST',{note:'Request to join'}),201);
 await data(call('/'+pub.id+'/requests/'+req.id,'owner','POST',{action:'decline'}));
 assert.equal((await call('/'+pub.id+'/requests/'+req.id,'owner','POST',{action:'approve'})).status,404);
 const privateWorld=await data(call('','owner','POST',{name:'Hidden invite site',summary:'No data outside',visibility:'private'}),201);
 const {code}=await data(call('/'+privateWorld.id+'/invite','owner','POST'));
 await data(call('/'+privateWorld.id+'/invite','owner','DELETE'));
 assert.equal((await call('/redeem','outsider','POST',{code,note:'Retired'})).status,404);
 const next=await data(call('/'+privateWorld.id+'/invite','owner','POST'));
 await db.query("INSERT INTO social.blocks(actor_id,peer_id) VALUES($1,$2)",[actors.owner,actors.outsider]);
 assert.equal((await call('/redeem','outsider','POST',{code:next.code,note:'Blocked'})).status,404);
 assert.equal((await call('/'+pub.id,'outsider')).status,404);
 assert.deepEqual((await data(call('/catalog','outsider'))).items,[]);
 assert.equal((await call('/catalog?cursor=bogus','member')).status,400);
 for(const role of ['evolve_runtime','anon','authenticated'])await assert.rejects(db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE '+role);await tx.query('SELECT * FROM worlds.memberships');}));
});

test('Worlds ignores spoofed identity and an expired invite cannot disclose the community',async()=>{
 assert.equal((await call('','owner','POST',{name:'Spoofed',summary:'x',visibility:'private',owner:actors.member})).status,400);
 const w=await data(call('','owner','POST',{name:'Expiry test world',summary:'Only members',visibility:'private'}),201);
 const {code}=await data(call('/'+w.id+'/invite','owner','POST'));
 await db.query("UPDATE worlds.invites SET expires_at=clock_timestamp()-interval '1 second' WHERE world_id=$1",[w.id]);
 assert.equal((await call('/redeem','member','POST',{code,note:'Expired'})).status,404);
 assert.equal((await call('/'+w.id,'member')).status,404);
 assert.equal((await data(call('/'+w.id+'/requests','owner'))).items.length,0);
});
