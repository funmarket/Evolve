import type { TransactionalDatabase } from '../../../database/transaction.ts';
import type { DriftMembership } from '../application/membership.ts';

export function makePgDriftMembership(db: TransactionalDatabase): DriftMembership {
  return {
    execute: (actor, command) => db.transaction(async tx => {
      await tx.query("SELECT set_config('evolve.actor_id',$1,true)", [actor]);
      const result = await tx.query<{ result: Awaited<ReturnType<DriftMembership['execute']>> }>(
        'SELECT drift.membership($1,$2) AS result',
        [command.kind, 'alias' in command ? command.alias : null],
      );
      return result.rows[0]?.result ?? null;
    }),
  };
}
