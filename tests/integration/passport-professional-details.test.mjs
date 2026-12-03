import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {makePgPassportDetails} from '../../apps/api/src/modules/passport/infrastructure/pgProfessionalDetails.ts';
import {makePassportHandler} from '../../apps/api/src/modules/passport/http/passport.ts';
import {makePgPassportRepository} from '../../apps/api/src/modules/passport/infrastructure/pgPassport.ts';

const a='3dc6ea25-b601-4f9b-8a31-75abbc36f1d2',b='2ad6ea25-b601-4f9b-8a31-75abbc36f1d3';
const base='/api/v1/passport', initial={about:'I build small accessible apps.',skills:['TypeScript','UI'],portfolio:['https://example.test/work'],availability:'open'};
test('private Passport details are optional and isolated from other users and named-credit payloads',async()=>{
 const db=new PGlite();
 try{
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
  const dir=new URL('../../packages/database/migrations/',import.meta.url);
  const migrations=['0001_identity_forge.sql','0002_supabase_runtime.sql','0003_forge_lifecycle.sql','0006_passport_credit.sql','0008_global_media.sql','0017_passport_cover.sql','0018_passport_professional_details.sql'];
  for(const f of migrations)await db.exec(await readFile(new URL(f,dir),'utf8'));
  await db.query('INSERT INTO identity.accounts(id) VALUES($1),($2)',[a,b]);
  await db.query("INSERT INTO passport.profiles(account_id,display_name) VALUES($1,'Owner')",[a]);
  const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
  const auth=async req=>{const id=req.headers.get('authorization');return [a,b].includes(id)?{accountId:id}:null;};
  const passport=makePgPassportRepository(runtime);
  const active=makePassportHandler(passport,auth,makePgPassportDetails(runtime));
  const off=makePassportHandler(passport,auth);
  const make=(who,path='',body,method)=>new Request('http://local.test'+base+path,{method:method??(body?'POST':'GET'),headers:{...(who?{authorization:who}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const data=async(who,path,body)=>(await (await active(make(who,path,body))).json()).data;
  assert.equal((await off(make(a,'/details'))).status,503);
  assert.equal((await active(make(null,'/details'))).status,401);
  assert.equal(await data(a,'/details'),null);
  assert.equal((await active(make(b,'/details',initial))).status,404);
  assert.equal((await active(make(a,'/details',{...initial,accountId:b}))).status,400);
  for(const bad of [{...initial,portfolio:['javascript:alert(1)']},{...initial,portfolio:['https://user:pass@example.test']},
    {...initial,skills:['TypeScript','typescript']},{...initial,availability:'fake'},{...initial,about:'x'.repeat(801)}]){
   assert.equal((await active(make(a,'/details',bad))).status,400);
  }
  assert.deepEqual(await data(a,'/details',initial),initial);
  assert.deepEqual(await data(a,'/details'),initial);
  await data(b,'/profile',{displayName:'Other',headline:''});
  assert.equal(await data(b,'/details'),null);
  const crossRead=await runtime.transaction(async tx=>{
   await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[b]);
   return tx.query('SELECT account_id FROM passport.professional_details WHERE account_id=$1',[a]);
  });
  assert.deepEqual(crossRead.rows,[]);
  assert.deepEqual(await data(b,'/profile'),{displayName:'Other',headline:''});
  assert.equal((await active(make(b,'/details?owner='+a))).status,400);
  assert.equal(Object.hasOwn(await data(a,''),'details'),false);
  const boundary={...initial,about:'🙂'.repeat(800),skills:Array.from({length:12},(_,i)=>'🎯'.repeat(37)+i),
   portfolio:Array.from({length:4},(_,i)=>'https://example.test/'+('a'.repeat(260))+i)};
  assert.ok(Buffer.byteLength(JSON.stringify(boundary))>4096);
  assert.deepEqual(await data(a,'/details',boundary),boundary);
  const empty={about:'',skills:[],portfolio:[],availability:null};
  assert.deepEqual(await data(a,'/details',empty),empty);
  assert.deepEqual(await data(a,'/details'),empty);
  for(const role of ['anon','authenticated']){
   await assert.rejects(db.transaction(async tx=>{
    await tx.exec('SET LOCAL ROLE '+role);
    return tx.query('SELECT about FROM passport.professional_details');
   }),{code:'42501'});
  }
 }finally{await db.close();}
});
