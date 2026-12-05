import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {makePgCastPool} from '../../apps/api/src/modules/cast/infrastructure/pgPool.ts';
import {makePgCastChat} from '../../apps/api/src/modules/link/infrastructure/pgCastChat.ts';

const db=new PGlite();
const [caster,first,second]=Array.from({length:3},randomUUID);
before(async()=>{
 await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
 for(const name of ['0001_identity_forge','0002_supabase_runtime','0013_link_foundation',
  '0014_notifications_foundation','0019_link_room_delivery','0021_cast_pool','0022_link_cast_conversations','0023_cast_pickup']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+name+'.sql',import.meta.url),'utf8'));
 }
 for(const id of [caster,first,second])await db.query('INSERT INTO identity.accounts(id) VALUES($1)',[id]);
 await db.query("INSERT INTO link.threads(requester,recipient,state) VALUES($1,$2,'accepted')",[caster,first]);
});
after(()=>db.close());
const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
const act=(actor,query,args=[])=>runtime.transaction(async tx=>{
 await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor??'']);
 return (await tx.query(query,args)).rows[0].result;
});
const pool=makePgCastPool(runtime),chatReader=makePgCastChat(runtime);
const cast=body=>pool.launch(caster,body,randomUUID());
const pick=(who,id)=>pool.pickUp(who??'',id);
const read=(who,id)=>chatReader.read(who,id);
const available=who=>pool.availability(who);

test('pickup commits one anonymous Link conversation, its first message and removal from availability',async()=>{
 const bottle=await cast('hello across Worlds 🌊');
 assert.equal((await available(first)).count,1);
 assert.equal(await pick(null,bottle.id),null);
 assert.equal(await pick(caster,bottle.id),null);
 await db.query('INSERT INTO social.blocks(actor_id,peer_id) VALUES($1,$2)',[first,caster]);
 assert.equal(await pick(first,bottle.id),null);
 await db.query('DELETE FROM social.blocks');
 const results=await Promise.all([pick(first,bottle.id),pick(second,bottle.id)]);
 const win=results.findIndex(Boolean);
 assert.ok(win>=0);
 assert.equal(results.filter(Boolean).length,1);
 const winner=[first,second][win],loser=[second,first][win],chat=results[win];
 assert.deepEqual(Object.keys(chat).sort(),['expiresAt','firstMessage','id','peerAlias']);
 assert.deepEqual(Object.keys(chat.firstMessage).sort(),['body','createdAt','id','isMine']);
 assert.equal(chat.firstMessage.body,'hello across Worlds 🌊');
 assert.equal(chat.firstMessage.isMine,false);
 assert.equal(Date.parse(chat.expiresAt)-Date.parse(chat.firstMessage.createdAt),3*3600*1000);
 assert.deepEqual(await pick(winner,bottle.id),chat);
 assert.equal(await pick(loser,bottle.id),null);
 assert.deepEqual(await read(winner,chat.id),chat);
 assert.equal((await read(caster,chat.id)).firstMessage.isMine,true);
 assert.equal(await read(loser,chat.id),null);
 assert.equal((await available(loser)).count,0);
 const direct=await act(first,"SELECT link.read('list',NULL,NULL,NULL) AS result");
 assert.equal(direct.length,1);
 assert.notEqual(direct[0].id,chat.id);
 assert.equal((await db.query('SELECT count(*)::int AS total FROM notifications.items')).rows[0].total,0);
 await db.query('INSERT INTO social.blocks(actor_id,peer_id) VALUES($1,$2)',[caster,winner]);
 assert.equal(await read(winner,chat.id),null);
 assert.equal(await pick(winner,bottle.id),null);
 await db.query('DELETE FROM social.blocks');
 await db.query("UPDATE link.cast_chats SET created_at=created_at-interval '4 hours',expires_at=expires_at-interval '4 hours' WHERE id=$1",[chat.id]);
 assert.equal(await read(winner,chat.id),null);
});

test('failure to insert the first Link message rolls back the claim and conversation',async()=>{
 const bottle=await cast('rollback this bottle');
 const count=async()=>(await db.query('SELECT count(*)::int AS total FROM link.cast_chats')).rows[0].total;
 const before=await count();
 await db.exec(`CREATE FUNCTION public.reject_cast_fixture() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN RAISE EXCEPTION 'fixture rejects first message'; END $$;
 CREATE TRIGGER reject_cast_fixture BEFORE INSERT ON link.messages
 FOR EACH ROW WHEN (NEW.cast_chat_id IS NOT NULL) EXECUTE FUNCTION public.reject_cast_fixture();`);
 try{
  await assert.rejects(pick(first,bottle.id),/fixture rejects first message/);
  assert.equal(await count(),before);
  assert.equal((await available(second)).count,1);
 }finally{await db.exec('DROP TRIGGER reject_cast_fixture ON link.messages; DROP FUNCTION public.reject_cast_fixture();');}
 assert.ok((await pick(second,bottle.id)).id);
 assert.equal(await count(),before+1);
 assert.equal((await available(first)).count,0);
});

test('expired bottles cannot be picked and runtime cannot open arbitrary conversations',async()=>{
 const bottle=await cast('too late');
 await db.query("UPDATE cast_pool.bottles SET created_at=created_at-interval '13 hours',expires_at=expires_at-interval '13 hours' WHERE id=$1",[bottle.id]);
 assert.equal(await pick(first,bottle.id),null);
 await assert.rejects(act(first,"SELECT link.open_cast_chat($1,$2,$3,'fake',clock_timestamp()) AS result",[caster,first,randomUUID()]),/permission denied/);
 await assert.rejects(runtime.transaction(tx=>tx.query('SELECT * FROM link.cast_chats')),/permission denied/);
 for(const role of ['anon','authenticated']){
  await assert.rejects(db.transaction(async tx=>{
   await tx.exec('SET LOCAL ROLE '+role);
   await tx.query('SELECT cast_pool.pick_up($1)',[bottle.id]);
  }),/permission denied/);
 }
});

test('a lost pickup response can be retried without claiming the next bottle',async()=>{
 const bottle=await cast('first bottle'),next=await cast('leave this floating');
 assert.ok(bottle.id&&next.id);
 await pick(first,bottle.id); // Simulate a committed claim whose response was lost.
 const recovered=await pick(first,bottle.id);
 assert.equal(recovered.firstMessage.body,'first bottle');
 assert.equal((await available(first)).count,1);
 const row=(await db.query(`SELECT chat_id,(SELECT count(*)::int FROM link.messages m WHERE m.cast_chat_id=b.chat_id) AS messages
  FROM cast_pool.bottles b WHERE b.id=$1`,[bottle.id])).rows[0];
 assert.deepEqual(row,{chat_id:recovered.id,messages:1});
 assert.equal((await db.query('SELECT chat_id FROM cast_pool.bottles WHERE id=$1',[next.id])).rows[0].chat_id,null);
});
