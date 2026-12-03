import type { VerifiedActor } from '../../identity/verifiedActor.ts';
import type { DraftRepository, SaveDraftResult } from '../application/privateDrafts.ts';
import type { DraftCursor, DraftFields, PrivateDraft } from '../domain/privateDraft.ts';

export interface DraftTransaction {
  query<R>(sql: string, values?: unknown[]): Promise<{ rows: R[] }>;
}
export interface DraftDatabase {
  transaction<T>(operation: (transaction: DraftTransaction) => Promise<T>): Promise<T>;
}

type DraftRow = {
  id: string;
  title: string;
  summary: string | null;
  state: 'draft';
  revision: number;
  created_at: Date | string;
  updated_at: Date | string;
};
const columns = 'id, title, summary, state, revision, created_at, updated_at';
function toDraft(row: DraftRow): PrivateDraft {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    state: row.state,
    revision: row.revision,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export function makePgDraftRepository(db: DraftDatabase): DraftRepository {
  function asActor<T>(actor: VerifiedActor, action: (tx: DraftTransaction) => Promise<T>) {
    return db.transaction(async (tx) => {
      await tx.query("SELECT set_config('evolve.actor_id', $1, true)", [actor.accountId]);
      return action(tx);
    });
  }

  return {
    create: (actor, id, fields) => asActor(actor, async (tx) => {
      const { rows } = await tx.query<DraftRow>(
        `INSERT INTO forge.projects (id, owner_account_id, title, summary)
         VALUES ($1, $2, $3, $4) RETURNING ${columns}`,
        [id, actor.accountId, fields.title, fields.summary],
      );
      if (!rows[0]) throw new Error('Draft insert did not return a row');
      return toDraft(rows[0]);
    }),

    get: (actor, id) => asActor(actor, async (tx) => {
      const { rows } = await tx.query<DraftRow>(
        `SELECT ${columns} FROM forge.projects WHERE owner_account_id = $1 AND id = $2`,
        [actor.accountId, id],
      );
      return rows[0] ? toDraft(rows[0]) : null;
    }),

    list: (actor, limit, cursor: DraftCursor | null) => asActor(actor, async (tx) => {
      const { rows } = await tx.query<DraftRow>(
        `SELECT ${columns} FROM forge.projects
         WHERE owner_account_id = $1
           AND ($2::timestamptz IS NULL OR (updated_at, id) < ($2::timestamptz, $3::uuid))
         ORDER BY updated_at DESC, id DESC LIMIT $4`,
        [actor.accountId, cursor?.updatedAt ?? null, cursor?.id ?? null, limit + 1],
      );
      const items = rows.slice(0, limit).map(toDraft);
      const last = items.at(-1);
      return {
        items,
        nextCursor: rows.length > limit && last ? { updatedAt: last.updatedAt, id: last.id } : null,
      };
    }),

    save: (actor, id, expectedRevision, fields: DraftFields) => asActor(actor, async (tx): Promise<SaveDraftResult> => {
      const { rows } = await tx.query<DraftRow>(
        `UPDATE forge.projects
         SET title = $1, summary = $2, revision = revision + 1,
             updated_at = GREATEST(updated_at, statement_timestamp())
         WHERE owner_account_id = $3 AND id = $4 AND revision = $5
         RETURNING ${columns}`,
        [fields.title, fields.summary, actor.accountId, id, expectedRevision],
      );
      if (rows[0]) return { kind: 'saved', draft: toDraft(rows[0]) };

      const owned = await tx.query<{ id: string }>(
        'SELECT id FROM forge.projects WHERE owner_account_id = $1 AND id = $2',
        [actor.accountId, id],
      );
      return { kind: owned.rows.length ? 'conflict' : 'missing' };
    }),
  };
}
