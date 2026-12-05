import type { TransactionalDatabase } from '../../../database/transaction.ts';
import type { LinkRoomDelivery } from '../application/roomDelivery.ts';

export function makePgRoomDelivery(db: TransactionalDatabase): LinkRoomDelivery {
  function run<T>(actor: string, sql: string, parameters: unknown[]): Promise<T | null> {
    return db.transaction(async tx => {
      await tx.query("SELECT set_config('evolve.actor_id',$1,true)", [actor]);
      return (await tx.query<{ result: T | null }>(sql, parameters)).rows[0]?.result ?? null;
    });
  }
  return {
    read: (actor, room, cursor) => run(actor, 'SELECT link.room_read($1,$2,$3) AS result', [
      room, cursor?.time ?? null, cursor?.id ?? null,
    ]),
    send: (actor, room, body, nonce) => run(actor, 'SELECT link.room_send($1,$2,$3) AS result', [room, body, nonce]),
  };
}
