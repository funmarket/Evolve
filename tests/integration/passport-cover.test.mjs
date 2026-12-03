import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import sharp from 'sharp';
import {PGlite} from '@electric-sql/pglite';
import {makePgMediaRepository} from '../../apps/api/src/modules/media/infrastructure/pgMedia.ts';
import {makePassportAvatarReferences} from '../../apps/api/src/modules/passport/infrastructure/avatarReferences.ts';
import {processAvatar,processCover} from '../../apps/api/src/modules/media/infrastructure/processing.ts';
import {makeAvatarMedia} from '../../apps/api/src/modules/media/application/avatarMedia.ts';
import {makeAvatarHandler} from '../../apps/api/src/modules/media/http/avatar.ts';
import {makeHttpServer} from '../../apps/api/src/bootstrap/httpServer.ts';

const owner='aaaaaaaa-1111-4111-8111-111111111111',other='bbbbbbbb-1111-4111-8111-111111111111';
const origin='http://127.0.0.1:4381',path='/api/v1/passport/cover';

test('a cover is owner-only, independent of the avatar, and retains its previous version on failed writes',async()=>{
 const db=new PGlite(),objects=new Map();
 let fail=false,server;
 const storage={
  async put(key,bytes){if(fail&&key.endsWith('card.webp'))throw Error('provider write failed');objects.set(key,Buffer.from(bytes));},
  async get(key){return objects.get(key)??null;},
  async remove(key){objects.delete(key);},
 };
 const actor=async req=>req.headers.get('authorization')==='Bearer owner'?{accountId:owner}:
  req.headers.get('authorization')==='Bearer other'?{accountId:other}:null;
 try{
  const migrationDir=new URL('../../packages/database/migrations/',import.meta.url);
  for(const f of (await readdir(migrationDir)).filter(f=>/^00(?:0[1-9]|1[0-6])_.*\.sql$/.test(f)).sort())
   await db.exec(await readFile(new URL(f,migrationDir),'utf8'));
  await db.query('INSERT INTO identity.accounts(id) VALUES($1),($2)',[owner,other]);
  await db.query("INSERT INTO passport.profiles(account_id,display_name) VALUES($1,'Owner')",[owner]);
  const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
  const avatar=makeAvatarMedia(makePgMediaRepository(runtime,makePassportAvatarReferences()),storage,processAvatar);
  const image=await sharp({create:{width:1200,height:400,channels:3,background:'#23ab5f'}}).png().toBuffer();
  assert.equal((await avatar.replace(owner,image,'image/png')).kind,'saved');
  const avatarBefore=Buffer.from(await avatar.read(owner,'card'));
  await db.exec(await readFile(new URL('../../packages/database/migrations/0017_passport_cover.sql',import.meta.url),'utf8'));
  assert.deepEqual(await avatar.read(owner,'card'),avatarBefore);
  const ns='passport-cover';
  const cover=makeAvatarMedia(makePgMediaRepository(runtime,makePassportAvatarReferences('cover'),ns),storage,processCover,ns);
  const handler=makeAvatarHandler(cover,actor,path);
  server=makeHttpServer(origin,handler,{coverUploadMax:3*1024*1024});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const request=(token,method='GET',body,query='')=>fetch('http://127.0.0.1:'+server.address().port+path+query,
    {method,body,headers:{Origin:origin,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'image/png'}:{})}});
  assert.equal((await request(null,'GET')).status,401);
  assert.equal((await request('other','POST',image)).status,404);
  assert.equal((await request('owner','GET')).status,404);
  assert.equal((await request('owner','POST',Buffer.alloc(3*1024*1024+1))).status,413);
  assert.equal((await request('owner','POST',image)).status,201);
  const first=await request('owner');
  assert.equal(first.headers.get('Cache-Control'),'private, no-store');
  const bytes=Buffer.from(await first.arrayBuffer());
  assert.deepEqual(bytes,await cover.read(owner,'card'));
  const meta=await sharp(bytes).metadata();assert.equal(meta.width,1200);assert.equal(meta.height,400);
  assert.equal((await request('other')).status,404);
  assert.equal((await request('other','GET',undefined,'?ownerId='+owner)).status,400);
  fail=true;assert.equal((await request('owner','POST',image)).status,503);fail=false;
  assert.deepEqual(await cover.read(owner,'card'),bytes);
  assert.equal((await request('owner','POST',image)).status,201);
  assert.equal((await request('owner','DELETE')).status,200);
  assert.equal((await request('owner')).status,404);
  await avatar.reconcile(); assert.ok([...objects.keys()].some(k=>k.startsWith('passport-cover/')));
  const removed=await cover.reconcile();assert.equal(removed.failed,0);assert.equal(removed.purged,3);
  assert.deepEqual(await avatar.read(owner,'card'),avatarBefore);
  assert.equal(objects.size,2);
 }finally{
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  await db.close();
 }
});
