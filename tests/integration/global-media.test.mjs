import {before,after,test} from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {PGlite} from '@electric-sql/pglite';
import {makePgMediaRepository} from '../../apps/api/src/modules/media/infrastructure/pgMedia.ts';
import {makePassportAvatarReferences} from '../../apps/api/src/modules/passport/infrastructure/avatarReferences.ts';
import {processAvatar} from '../../apps/api/src/modules/media/infrastructure/processing.ts';
import {makeAvatarMedia} from '../../apps/api/src/modules/media/application/avatarMedia.ts';

const a='aaaaaaaa-1111-4111-8111-111111111111',b='bbbbbbbb-1111-4111-8111-111111111111';
const db=new PGlite(),objects=new Map();let svc,image,repo,failPut=false,failRemove=false;
const store={
 async put(k,v){if(failPut&&k.endsWith('card.webp'))throw new Error('provider failure');objects.set(k,Buffer.from(v));},
 async get(k){return objects.get(k)??null;},
 async remove(k){if(failRemove)throw new Error('temporary failure');objects.delete(k);},
};
before(async()=>{
 for(const f of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0003_forge_lifecycle.sql','0006_passport_credit.sql','0008_global_media.sql'])
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+f,import.meta.url),'utf8'));
 await db.query('INSERT INTO identity.accounts(id) VALUES($1),($2)',[a,b]);
 await db.query("INSERT INTO passport.profiles(account_id,display_name) VALUES($1,'Owner')",[a]);
 const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
 repo=makePgMediaRepository(runtime,makePassportAvatarReferences());
 svc=makeAvatarMedia(repo,store,processAvatar);
 image=await sharp({create:{width:500,height:250,channels:3,background:'#103040'}}).png().toBuffer();
});
after(()=>db.close());
test('authorization is owner/scoped; concurrent replacement and cleanup preserve current bytes',async()=>{
 assert.equal((await svc.replace(b,image,'image/png')).kind,'missing');
 assert.equal(objects.size,0);
 assert.equal((await svc.replace(a,image,'image/jpeg')).kind,'invalid');
 assert.equal((await svc.replace(a,image,'image/png')).kind,'saved');
 assert.ok(await svc.read(a,'thumb'));
 assert.equal(await svc.read(null,'thumb'),null);
 assert.equal(await svc.read(b,'thumb'),null);
 failPut=true;
 assert.equal((await svc.replace(a,image,'image/png')).kind,'unavailable');
 failPut=false;
 assert.ok(await svc.read(a,'card'));
 const races=await Promise.all([svc.replace(a,image,'image/png'),svc.replace(a,image,'image/png')]);
 assert.deepEqual(races.map(x=>x.kind),['saved','saved']);
 assert.equal(objects.size,7);
 failRemove=true;
 const err=await svc.reconcile();assert.ok(err.failed>=1);
 assert.ok(await svc.read(a,'thumb'));
 failRemove=false;
 await db.exec("UPDATE media.assets SET cleanup_at=statement_timestamp()-interval '5 seconds' WHERE status='retired'");
 const pass=await svc.reconcile();assert.ok(pass.purged>=1);
 assert.equal(objects.size,2);
 assert.equal(await svc.remove(b),false);
 assert.equal(await svc.remove(a),true);
 assert.equal(await svc.read(a,'card'),null);
 await svc.reconcile();assert.equal(objects.size,0);
});
test('stale reservations become cleanup candidates without exposing or deleting a ready asset',async()=>{
 const stale=await repo.reserve(a);
 assert.ok(stale);
 await db.query("UPDATE media.assets SET created_at=statement_timestamp()-interval '2 hours' WHERE id=$1",[stale.id]);
 assert.equal(await svc.read(a,'thumb'),null);
 await svc.reconcile();
 assert.deepEqual((await db.query('SELECT id FROM media.assets WHERE id=$1',[stale.id])).rows,[]);
});

test('real HTTP binary response is unchanged; staging gate and owner denials precede storage',async()=>{
 const {makeAvatarHandler}=await import('../../apps/api/src/modules/media/http/avatar.ts');
 const {makeHttpServer}=await import('../../apps/api/src/bootstrap/httpServer.ts');
 const auth=async req=>{
  const h=req.headers.get('Authorization');
  return h==='Bearer a'?{accountId:a}:h==='Bearer b'?{accountId:b}:null;
 };
 const origin='http://127.0.0.1:4381';
 const execute=async(media,fn)=>{
  const server=makeHttpServer(origin,makeAvatarHandler(media,auth),media?{avatarUploadMax:3*1024*1024}:{});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const root='http://127.0.0.1:'+server.address().port+'/api/v1/passport/avatar';
  const call=(path,token,method='GET',body)=>fetch(root+path,{method,body,
    headers:{Origin:origin,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'image/png'}:{})}});
  try{await fn(call);}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
 };
 await execute(null,async call=>{
  assert.equal((await call('/status','a')).status,200);
  assert.deepEqual((await (await call('/status','a')).json()).data,{enabled:false,hasAvatar:false});
  assert.equal((await call('','a','POST',image)).status,503);
 });
 await execute(svc,async call=>{
  assert.equal((await call('',null,'POST',image)).status,401);
  assert.equal((await call('','b','POST',image)).status,404);
  const upload=await call('','a','POST',image);assert.equal(upload.status,201);
  const item=await call('?variant=thumb','a');
  assert.equal(item.status,200);assert.equal(item.headers.get('Cache-Control'),'private, no-store');
  const delivered=Buffer.from(await item.arrayBuffer());
  assert.deepEqual(delivered,await svc.read(a,'thumb'));
  assert.equal((await call('?ownerId='+a,'b')).status,400);
  assert.equal((await call('','b')).status,404);
  assert.equal((await call('','a','DELETE')).status,200);
  assert.equal((await call('','a')).status,404);
 });
 await svc.reconcile();
});
