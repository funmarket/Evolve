import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { makePgRoomDelivery } from '../../apps/api/src/modules/link/infrastructure/pgRoomDelivery.ts';

import { makePgDriftMembership } from '../../apps/api/src/modules/drift/infrastructure/pgMembership.ts';

const db = new PGlite();
const [first, second, outsider] = Array.from({ length: 3 }, randomUUID);
async function migrate(name) {
  await db.exec(await readFile(new URL('../../packages/database/migrations/' + name, import.meta.url), 'utf8'));
}


before(async () => {
  await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
  for (const name of ['0001_identity_forge.sql','0002_supabase_runtime.sql',
    '0013_link_foundation.sql','0019_link_room_delivery.sql']) await migrate(name);
  for (const id of [first, second, outsider]) {
    await db.query('INSERT INTO identity.accounts(id) VALUES($1)', [id]);
  }
  await migrate('0020_drift_membership.sql');
});

after(() => db.close());

const runtime = {
  transaction: fn => db.transaction(async tx => {
    await tx.exec('SET LOCAL ROLE evolve_runtime');
    return fn(tx);
  }),
};

const link = makePgRoomDelivery(runtime);
const member = makePgDriftMembership(runtime);
const action = (actor, kind, alias) => member.execute(actor ?? '', { kind, alias });

test('one room admits active members by nickname, not by client-supplied room or account', async () => {
  assert.equal(await action(null,'join','Ghost'),null);
  assert.equal(await action(first,'current'),null);
  assert.deepEqual(await action(first,'join','Invalid name'),{invalidAlias:true});
  const joined = await action(first,'join','RiverCat');
  assert.deepEqual(Object.keys(joined).sort(),['alias','expiresAt','roomId']);
  assert.equal(joined.alias,'RiverCat');
  assert.ok(Date.parse(joined.expiresAt)>Date.now());
  assert.deepEqual(await action(first,'join','NotARename'),joined);
  assert.deepEqual(await action(second,'join','rivercat'),{aliasTaken:true});
  const peer = await action(second,'join','NightWave');
  assert.equal(peer.roomId,joined.roomId);
  assert.equal(await link.read(outsider,peer.roomId),null);
  const message = await link.send(first,peer.roomId,'Old nickname stays on old messages',randomUUID());
  const renamed = await action(first,'rename','NewRiver');
  assert.deepEqual(renamed,{...joined,alias:'NewRiver'});
  assert.equal((await link.read(second,peer.roomId))[0].alias,'RiverCat');
  assert.equal(message.alias,'RiverCat');
  assert.equal((await link.send(first,peer.roomId,'Hello again',randomUUID())).alias,'NewRiver');
  assert.deepEqual(await action(first,'leave'),{left:true});
  assert.equal(await action(first,'current'),null);
  assert.deepEqual(await action(second,'rename','RiverCat'),{aliasTaken:true});
  assert.equal(await link.read(first,peer.roomId),null);
  assert.equal(await link.send(first,peer.roomId,'Cannot send',randomUUID()),null);
  assert.equal(await action(first,'rename','NotJoined'),null);
  assert.equal((await action(first,'join','ReturnRiver')).roomId,peer.roomId);
  await db.query("UPDATE link.room_access SET expires_at=clock_timestamp()-interval '1 second' WHERE account_id=$1",[first]);
  assert.equal(await action(first,'current'),null);
  assert.equal(await link.read(first,peer.roomId),null);
  assert.equal((await action(first,'join','FreshRiver')).alias,'FreshRiver');
});

test('browser database roles cannot join; runtime cannot provision or issue arbitrary Link grants', async () => {
  for (const role of ['anon','authenticated']) {
    await assert.rejects(db.transaction(async tx => {
      await tx.exec('SET LOCAL ROLE ' + role);
      await tx.query("SELECT drift.membership('join','Impersonator')");
    }), /permission denied/);
  }
  await assert.rejects(runtime.transaction(tx=>tx.query('SELECT * FROM drift.standing_room')), /permission denied/);
  await assert.rejects(runtime.transaction(tx=>tx.query(
    "SELECT link.room_grant_change($1,$2,'join','Impersonator',interval '3 hours')",[randomUUID(),first]
  )), /permission denied/);
});

test('duplicate alias requests have one winner and suspended members cannot use the room', async () => {
  const results = await Promise.all([
    action(first,'rename','SharedName'),
    action(outsider,'join','sharedname'),
  ]);
  assert.equal(results.filter(result=>result.aliasTaken).length,1);
  const winner = results[0].aliasTaken ? outsider : first;
  const session = await action(winner,'current');
  assert.equal(session.alias.toLowerCase(),'sharedname');
  await db.query("UPDATE identity.accounts SET state='suspended' WHERE id=$1",[winner]);
  assert.equal(await action(winner,'current'),null);
  assert.equal(await action(winner,'join','OtherName'),null);
  assert.equal(await link.read(winner,session.roomId),null);
  assert.equal(await link.send(winner,session.roomId,'not authorized',randomUUID()),null);
});
