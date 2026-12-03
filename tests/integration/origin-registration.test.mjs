import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {generateKeyPairSync} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {makePgOriginRepository} from '../../apps/api/src/modules/lock/infrastructure/pgOrigin.ts';
import {makeOriginService} from '../../apps/api/src/modules/lock/application/originRegistration.ts';
import {makeOriginSigner,verifyCertificate} from '../../apps/api/src/modules/lock/domain/originCertificate.ts';

const a={accountId:'11111111-1111-4111-8111-111111111111'};
const b={accountId:'22222222-2222-4222-8222-222222222222'};
const project='33333333-3333-4333-8333-333333333333';
const fingerprint='0d'.repeat(32);
const db=new PGlite();
let service;
const signer=makeOriginSigner(generateKeyPairSync('ed25519').privateKey);
before(async()=>{
 for(const f of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0003_forge_lifecycle.sql','0004_origin_registration.sql','0005_origin_shares.sql','0007_permissioned_funding_inquiries.sql']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+f,import.meta.url),'utf8'));
 }
 await db.query('INSERT INTO identity.accounts(id) VALUES($1),($2)',[a.accountId,b.accountId]);
 await db.query("INSERT INTO forge.projects(id,owner_account_id,title) VALUES($1,$2,'Never disclose')",[project,a.accountId]);
 const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
 service=makeOriginService(makePgOriginRepository(runtime),async(actor,id)=>id===project&&actor.accountId===a.accountId?{id,revision:1}:null,signer);
});
after(()=>db.close());

test('Forge save does not issue evidence; explicit owner registration creates verifiable private versions',async()=>{
 assert.deepEqual(await service.list(a,project,null),{items:[],nextBefore:null});
 assert.equal(await service.register(b,project,{fingerprint,expectedVersion:0}),null);
 const x=await service.register(a,project,{fingerprint,expectedVersion:0});
 assert.equal(x.kind,'issued');assert.equal(x.certificate.version,1);
 assert.equal(verifyCertificate(x.certificate,signer.publicKey),true);
 assert.equal(JSON.stringify(x).includes(fingerprint),false);
 const y=await service.register(a,project,{fingerprint,expectedVersion:1});
 assert.equal(y.kind,'issued');assert.equal(y.certificate.version,2);
 assert.notEqual(x.certificate.commitment,y.certificate.commitment);
 assert.equal((await service.register(a,project,{fingerprint,expectedVersion:1})).kind,'conflict');
 assert.equal(await service.list(b,project,null),null);
 assert.deepEqual((await service.list(a,project,2)).items.map(c=>c.version),[1]);
 const flags=await db.query("SELECT has_table_privilege('evolve_runtime','origin_lock.receipts','UPDATE,DELETE') AS write");
 assert.equal(flags.rows[0].write,false);
});

test('an invited account cannot verify until granted and loses access on revoke',async()=>{
 const {makePgOriginShares}=await import('../../apps/api/src/modules/lock/infrastructure/pgOriginShares.ts');
 const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
 const shares=makePgOriginShares(runtime);
 const receipt=(await service.list(a,project,null)).items[0];
 const offer=await shares.offer(a,project,receipt.certificateId,b.accountId);
 assert.equal(offer.state,'offered');
 assert.equal(await shares.verify(b,offer.id),null);
 assert.equal(await shares.transition(b,offer.id,'grant'),null);
 assert.equal((await shares.transition(b,offer.id,'request')).state,'requested');
 assert.equal((await shares.transition(a,offer.id,'grant')).state,'granted');
 const actual=await shares.verify(b,offer.id);
 assert.deepEqual(actual,receipt);
 assert.ok(!JSON.stringify(actual).includes(project));
 assert.ok(!JSON.stringify(actual).includes(fingerprint));
 assert.equal((await shares.transition(a,offer.id,'revoke')).state,'revoked');
 assert.equal(await shares.verify(b,offer.id),null);
 assert.equal(await shares.transition(b,offer.id,'request'),null);
 assert.deepEqual(await shares.audit(b,offer.id),[]);
 assert.deepEqual((await shares.audit(a,offer.id)).map(x=>x.state),['offered','requested','granted','revoked']);
 const second=await shares.offer(a,project,receipt.certificateId,b.accountId);
 await shares.transition(b,second.id,'request');
 assert.equal((await shares.transition(a,second.id,'decline')).state,'declined');
 assert.equal(await shares.verify(b,second.id),null);
});

test('Lock HTTP never discloses receipt before grant or after revoke',async()=>{
 const {makeOriginHandler}=await import('../../apps/api/src/modules/lock/http/origin.ts');
 const {makePgOriginShares}=await import('../../apps/api/src/modules/lock/infrastructure/pgOriginShares.ts');
 const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
 const shares=makePgOriginShares(runtime);
 const handler=makeOriginHandler(service,async req=>{
  const token=req.headers.get('Authorization');return token==='Bearer fixture-a'?a:token==='Bearer fixture-b'?b:null;
 },shares,new Map([[signer.keyId,signer.publicKey]]));
 const req=(path,actor,body)=>handler(new Request('https://local.invalid/api/v1/origin/'+path,{
  method:body?'POST':'GET',headers:{...(actor?{Authorization:'Bearer fixture-'+actor}:{}),...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),
 }));
 assert.equal((await req(project)).status,401);
 assert.equal((await req(project,'b')).status,404);
 assert.equal((await req(project,'a',{fingerprint,expectedVersion:2,projectTitle:'leak'})).status,400);
 const receipt=(await (await req(project,'a')).json()).data.items[0];
 const offer=await req(project+'/shares','a',{certificateId:receipt.certificateId,recipientAccountId:b.accountId});
 assert.equal(offer.status,201);
 const share=(await offer.json()).data.id;
 const path='shares/'+share;
 const before=await req(path+'/verify','b');
 assert.equal(before.status,404);
 assert.equal(before.headers.get('Cache-Control'),'private, no-store');
 assert.equal((await req(path+'/transition','b',{action:'request'})).status,200);
 assert.equal((await req(path+'/transition','a',{action:'grant'})).status,200);
 const open=await req(path+'/verify','b');assert.equal(open.status,200);
 assert.deepEqual((await open.json()).data,receipt);
 assert.equal((await req(path+'/audit','b')).status,404);
 assert.equal((await req(path+'/transition','a',{action:'revoke'})).status,200);
 assert.equal((await req(path+'/verify','b')).status,404);
 assert.equal((await req('keys/'+signer.keyId)).status,200);
});

test('funding notes require a second explicit opt-in, are participant-only, and revoke blocks future contact',async()=>{
 const {lockShareTransition}=await import('../../apps/api/src/modules/lock/infrastructure/lockShareTransition.ts');
 const {makeFundingInquiries}=await import('../../apps/api/src/modules/gateway/infrastructure/fundingInquiries.ts');
 const {makePgOriginShares}=await import('../../apps/api/src/modules/lock/infrastructure/pgOriginShares.ts');
 const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
 const shares=makePgOriginShares(runtime), gateway=makeFundingInquiries(runtime,lockShareTransition);
 const cert=(await service.list(a,project,null)).items[0];
 const offered=await shares.offer(a,project,cert.certificateId,b.accountId);
 assert.equal(await gateway.submit(b,offered.id,'Too early.'),null);
 await shares.transition(b,offered.id,'request');
 await shares.transition(a,offered.id,'grant');
 assert.equal(await gateway.submit(b,offered.id,'Verification alone is not an opt-in.'),null);
 await shares.transition(a,offered.id,'revoke');
 const permitted=await shares.offer(a,project,cert.certificateId,b.accountId,true);
 await shares.transition(b,permitted.id,'request');
 await shares.transition(a,permitted.id,'grant');
 assert.equal(await gateway.submit(a,permitted.id,'Not the recipient.'),null);
 assert.ok(await gateway.submit(b,permitted.id,'Interested in discussing funding.'));
 assert.equal((await gateway.list(a))[0].note,'Interested in discussing funding.');
 assert.deepEqual(Object.keys((await gateway.list(a))[0]).sort(),['at','id','note','sent']);
 await shares.transition(a,permitted.id,'revoke');
 assert.equal(await gateway.submit(b,permitted.id,'No further contact.'),null);
});
