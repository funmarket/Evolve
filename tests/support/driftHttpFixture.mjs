import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {makeCastHandler} from '../../apps/api/src/modules/cast/http/cast.ts';
import {makePgCastPool} from '../../apps/api/src/modules/cast/infrastructure/pgPool.ts';
import {makeHttpServer} from '../../apps/api/src/bootstrap/httpServer.ts';
import {makeDriftHandler} from '../../apps/api/src/modules/drift/http/drift.ts';
import {makePgDriftMembership} from '../../apps/api/src/modules/drift/infrastructure/pgMembership.ts';
import {makePgRoomDelivery} from '../../apps/api/src/modules/link/infrastructure/pgRoomDelivery.ts';

export async function driftHttpFixture({port=0,enabled=true,enableCast=false,origin='http://127.0.0.1:4177'}={}){
 const db=new PGlite();
 await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
 for(const name of ['0001_identity_forge','0002_supabase_runtime','0013_link_foundation','0019_link_room_delivery','0020_drift_membership',
  ...(enableCast?['0021_cast_pool','0022_link_cast_conversations','0023_cast_pickup','0024_cast_surface']:[])])
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+name+'.sql',import.meta.url),'utf8'));
 const accounts=Object.fromEntries(['first','second','outsider'].map(label=>[label,randomUUID()]));
 for(const id of Object.values(accounts))await db.query('INSERT INTO identity.accounts(id) VALUES($1)',[id]);
 const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
 const tokens=Object.fromEntries(Object.keys(accounts).map(label=>[label,randomUUID()]));
 const resolve=async req=>{
  const label=Object.keys(tokens).find(key=>req.headers.get('authorization')==='Bearer '+tokens[key]);
  return label?{accountId:accounts[label]}:null;
 };
 const drift=makeDriftHandler(enabled?{
  membership:makePgDriftMembership(runtime),delivery:makePgRoomDelivery(runtime),
 }:null,resolve);
 const cast=makeCastHandler(enableCast?makePgCastPool(runtime):null,resolve);
 const server=makeHttpServer(origin,req=>new URL(req.url).pathname.startsWith('/api/v1/cast/')?cast(req):drift(req));

 server.listen(port,'127.0.0.1');
 await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port;
 return {url,accounts,tokens,close:async()=>{
  await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));
  await db.close();
 }};
}
