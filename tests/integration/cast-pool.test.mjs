import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {makePgCastPool} from '../../apps/api/src/modules/cast/infrastructure/pgPool.ts';

const db=new PGlite();
const [caster,viewer,other,suspended]=Array.from({length:4},randomUUID);
before(async()=>{
 await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
 for(const name of ['0001_identity_forge','0002_supabase_runtime','0013_link_foundation','0021_cast_pool']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+name+'.sql',import.meta.url),'utf8'));
 }
 for(const id of [caster,viewer,other,suspended]){
  await db.query('INSERT INTO identity.accounts(id,state) VALUES($1,$2)',[id,id===suspended?'suspended':'active']);
 }
});
after(()=>db.close());
const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
const pool=makePgCastPool(runtime);
const availability=actor=>pool.availability(actor??'');
const cast=(actor,body,nonce=randomUUID())=>pool.launch(actor??'',body,nonce);

test('shared Cast availability counts only eligible, active, unexpired bottles',async()=>{
 const empty={count:0,nextExpiry:null};
 assert.deepEqual(await availability(viewer),empty);
 assert.equal(await availability(null),null);
 assert.equal(await availability(suspended),null);
 assert.equal(await cast(null,'hello'),null);
 assert.equal(await cast(suspended,'hello'),null);
 assert.equal(await cast(caster,'\n '),null);
 assert.equal(await cast(caster,'🌊'.repeat(241)),null);
 const nonce=randomUUID(),message='🌊'.repeat(240);
 const receipt=await cast(caster,message,nonce);
 assert.deepEqual(Object.keys(receipt).sort(),['createdAt','expiresAt','id']);
 assert.equal(Date.parse(receipt.expiresAt)-Date.parse(receipt.createdAt),12*3600*1000);
 assert.deepEqual(await cast(caster,message,nonce),receipt);
 assert.deepEqual(await cast(caster,'different text',nonce),{conflict:true});
 assert.deepEqual(await availability(caster),empty);
 assert.deepEqual(await availability(viewer),{count:1,nextExpiry:receipt.expiresAt});
 assert.deepEqual(await availability(other),{count:1,nextExpiry:receipt.expiresAt});

 await db.query('INSERT INTO social.blocks(actor_id,peer_id) VALUES($1,$2)',[viewer,caster]);
 assert.deepEqual(await availability(viewer),empty);
 assert.equal((await availability(other)).count,1);
 await db.query('DELETE FROM social.blocks WHERE actor_id=$1',[viewer]);
 await db.query('INSERT INTO social.blocks(actor_id,peer_id) VALUES($1,$2)',[caster,viewer]);
 assert.deepEqual(await availability(viewer),empty);
 await db.query("UPDATE identity.accounts SET state='suspended' WHERE id=$1",[caster]);
 assert.deepEqual(await availability(other),empty);
 await db.query("UPDATE identity.accounts SET state='active' WHERE id=$1",[caster]);
 // Advance the stored fixture interval, not the client clock.
 await db.query("UPDATE cast_pool.bottles SET created_at=created_at-interval '13 hours',expires_at=expires_at-interval '13 hours' WHERE id=$1",[receipt.id]);
 assert.deepEqual(await availability(other),empty);
 assert.equal((await db.query('SELECT count(*)::int AS total FROM cast_pool.bottles')).rows[0].total,1);
});

test('creation pacing and private database boundaries',async()=>{
 for(let i=0;i<6;i++)assert.ok((await cast(viewer,'Bottle '+i)).id);
 assert.deepEqual(await cast(viewer,'Over the local limit'),{limit:true});
 await assert.rejects(runtime.transaction(tx=>tx.query('SELECT * FROM cast_pool.bottles')), /permission denied/);
 for(const role of ['anon','authenticated']){
  await assert.rejects(db.transaction(async tx=>{
   await tx.exec('SET LOCAL ROLE '+role);
   await tx.query('SELECT cast_pool.availability()');
  }),/permission denied/);
 }
});
