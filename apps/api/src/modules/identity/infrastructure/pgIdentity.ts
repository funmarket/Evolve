import type { TransactionalDatabase } from '../../../database/transaction.ts';
import type { IdentityRepository } from '../application/resolveActor.ts';

export function makePgIdentityRepository(db: TransactionalDatabase): IdentityRepository {
  return {
    resolve: (identity) => db.transaction(async (tx) => {
      // Serialize first provisioning for the same verified provider/subject.
      // A hash collision can only serialize independent operations; uniqueness is the DB key.
      await tx.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [identity.issuer, identity.subject]);
      const { rows } = await tx.query<{ id: string; state: string }>(
        `SELECT a.id, a.state FROM identity.external_identities e
         JOIN identity.accounts a ON a.id = e.account_id
         WHERE e.issuer = $1 AND e.subject = $2`, [identity.issuer, identity.subject],
      );
      if (rows[0]) return rows[0].state === 'active' ? { accountId: rows[0].id } : null;

      const accountId = crypto.randomUUID();
      await tx.query('INSERT INTO identity.accounts (id) VALUES ($1)', [accountId]);
      await tx.query('INSERT INTO identity.external_identities (account_id, issuer, subject) VALUES ($1, $2, $3)', [
        accountId, identity.issuer, identity.subject,
      ]);
      return { accountId };
    }),
  };
}
