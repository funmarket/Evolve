import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { makePgRoomDelivery } from '../../apps/api/src/modules/link/infrastructure/pgRoomDelivery.ts';

const db = new PGlite();
const [first, second, outsider] = Array.from({ length: 3 }, randomUUID);
const room = randomUUID();
const otherRoom = randomUUID();
let direct;
const migrations = [
  '0001_identity_forge.sql',
  '0002_supabase_runtime.sql',
  '0013_link_foundation.sql',
  '0014_notifications_foundation.sql',
];
async function migrate(name) {
  await db.exec(await readFile(new URL('../../packages/database/migrations/' + name, import.meta.url), 'utf8'));
}

before(async () => {
  await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
  for (const name of migrations) await migrate(name);
  for (const id of [first, second, outsider]) {
    await db.query('INSERT INTO identity.accounts(id) VALUES($1)', [id]);
  }
  direct = (await db.query(
    "INSERT INTO link.threads(requester,recipient,state) VALUES($1,$2,'accepted') RETURNING id", [first,second]
  )).rows[0].id;
  await db.query("INSERT INTO link.messages(thread_id,sender,nonce,body) VALUES($1,$2,$3,'existing direct')",
    [direct,first,randomUUID()]);
  await migrate('0019_link_room_delivery.sql');
  await db.query('INSERT INTO link.rooms(id) VALUES($1),($2)', [room,otherRoom]);
  await db.query(`INSERT INTO link.room_access(room_id,account_id,alias,expires_at)
    VALUES($1,$2,'RiverCat',now()+interval '3 hours'),
    ($1,$3,'NightWave',now()+interval '3 hours'),
    ($4,$2,'OtherRoom',now()+interval '3 hours')`, [room,first,second,otherRoom]);
});

after(() => db.close());

const runtime = {
  transaction: fn => db.transaction(async tx => {
    await tx.exec('SET LOCAL ROLE evolve_runtime');
    return fn(tx);
  }),
};
const service = makePgRoomDelivery(runtime);
const read = (actor, id=room, cursor) => service.read(actor ?? '', id, cursor);
const send = (actor, body, nonce=randomUUID(), id=room) => service.send(actor ?? '', id, body, nonce);

test('Link provides a scoped room contract, retaining the canonical message store', async () => {
  const probe = async () => (await db.query("SELECT to_regprocedure('link.room_send(uuid,text,uuid)')::text AS entry")).rows[0].entry;
  assert.equal(await probe(), 'link.room_send(uuid,text,uuid)');
});

test('existing direct message survives migration; room delivery checks membership and hides identity', async () => {
  const before = await db.query("SELECT count(*)::int AS total FROM link.messages WHERE body='existing direct' AND thread_id IS NOT NULL");
  assert.equal(before.rows[0].total,1);
  assert.equal(await read(null),null);
  assert.equal(await read(outsider),null);
  assert.equal(await read(second,otherRoom),null);
  assert.equal(await send(outsider,'blocked'),null);
  assert.equal(await send(second,'wrong room',randomUUID(),otherRoom),null);
  const nonce = randomUUID();
  const sent = await send(first,'hello 🌊',nonce);
  assert.deepEqual(Object.keys(sent).sort(),['alias','body','createdAt','expiresAt','id','isMine']);
  assert.equal(sent.alias,'RiverCat');
  assert.equal(sent.isMine,true);
  assert.equal(Date.parse(sent.expiresAt)-Date.parse(sent.createdAt),3*3600000);
  assert.deepEqual(await send(first,'hello 🌊',nonce),sent);
  assert.deepEqual(await send(first,'changed',nonce),{conflict:true});
  assert.deepEqual(await read(second),[{...sent,isMine:false}]);
  const directMessages = await runtime.transaction(async tx => {
    await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[second]);
    return (await tx.query("SELECT link.read('messages',$1,NULL,NULL) AS result",[direct])).rows[0].result;
  });
  assert.deepEqual(directMessages.map(m=>m.body),['existing direct']);
  const notices = await db.query("SELECT event_id FROM notifications.items WHERE event_type='link_message'");
  assert.equal(notices.rows.length,1);
  assert.notEqual(notices.rows[0].event_id,sent.id);
  assert.deepEqual(await read(first,otherRoom),[]);
  assert.equal(await send(first,'  '),null);
  await db.query("UPDATE link.room_access SET alias='NewRiver' WHERE room_id=$1 AND account_id=$2",[room,first]);
  assert.equal((await read(second))[0].alias,'RiverCat');
  await db.query('INSERT INTO social.blocks(actor_id,peer_id) VALUES($1,$2)',[first,second]);
  assert.deepEqual(await read(second),[]);
  await db.query('DELETE FROM social.blocks WHERE actor_id=$1 AND peer_id=$2',[first,second]);
  await db.query("UPDATE link.messages SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",[sent.id]);
  assert.deepEqual(await read(second),[]);
  assert.equal(await send(first,'hello 🌊',nonce),null);
  await db.query("UPDATE link.room_access SET expires_at=clock_timestamp()-interval '1 second' WHERE room_id=$1 AND account_id=$2",[room,second]);
  assert.equal(await read(second),null);
  assert.equal(await send(second,'expired session'),null);
});

test('database denies raw reads and unauthorized role calls', async () => {
  await assert.rejects(db.transaction(async tx => {
    await tx.exec('SET LOCAL ROLE evolve_runtime');
    await tx.query('SELECT * FROM link.room_access');
  }), /permission denied/);
  await assert.rejects(db.transaction(async tx => {
    await tx.exec('SET LOCAL ROLE evolve_runtime');
    await tx.query('INSERT INTO link.rooms DEFAULT VALUES');
  }), /permission denied/);
  for (const role of ['anon','authenticated']) {
    await assert.rejects(db.transaction(async tx => {
      await tx.exec('SET LOCAL ROLE ' + role);
      await tx.query('SELECT link.room_read($1,NULL,NULL)',[room]);
    }), /permission denied/);
  }
});

test('room message cursor is bounded and send rate limit preserves retried deliveries', async () => {
  const nonce = randomUUID();
  const same = await Promise.all(Array.from({length: 4}, () => send(first,'retry me',nonce,otherRoom)));
  assert.equal(new Set(same.map(m => m.id)).size,1);
  for (let n=0;n<29;n++) assert.ok((await send(first,'message '+n,randomUUID(),otherRoom)).id);
  const items = await read(first,otherRoom);
  assert.equal(items.length,26);
  const cursor = {time:items[24].createdAt,id:items[24].id};
  const later = await read(first,otherRoom,cursor);
  assert.equal(later.length,5);
  assert.equal(new Set([...items.slice(0,25),...later].map(m=>m.id)).size,30);
  assert.deepEqual(await send(first,'over limit',randomUUID(),otherRoom),{limit:true});
  assert.deepEqual(await send(first,'retry me',nonce,otherRoom),same[0]);
  await db.query('DELETE FROM link.room_access WHERE room_id=$1 AND account_id=$2',[otherRoom,first]);
  assert.equal(await read(first,otherRoom),null);
  assert.equal(await send(first,'revoked',randomUUID(),otherRoom),null);
});
