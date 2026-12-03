import type { VerifiedActor } from '../../identity/verifiedActor.ts';
import type { DraftRepository, SaveDraftResult } from '../application/privateDrafts.ts';
import type { DraftCursor, DraftFields, PrivateDraft } from '../domain/privateDraft.ts';

import type { DatabaseTransaction, TransactionalDatabase } from '../../../database/transaction.ts';

type DraftRow = {
  id: string;
  title: string;
  summary: string | null;
  state: PrivateDraft['state'];
  close_reason: PrivateDraft['closeReason'];
  objectives: PrivateDraft['objectives'];
  team: PrivateDraft['team'];
  revision: number;
  created_at: Date | string;
  updated_at: Date | string;
};
const snapshotColumns = 'title, summary, state, close_reason, objectives, team, revision, created_at, updated_at';
const columns = 'id, ' + snapshotColumns;
const json = (value: unknown) => value === undefined ? null : JSON.stringify(value);
function toDraft(row: DraftRow): PrivateDraft {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    state: row.state,
    closeReason: row.close_reason,
    objectives: row.objectives,
    team: row.team,
    revision: row.revision,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export function makePgDraftRepository(db: TransactionalDatabase): DraftRepository {
  function asActor<T>(actor: VerifiedActor, action: (tx: DatabaseTransaction) => Promise<T>) {
    return db.transaction(async (tx) => {
      await tx.query("SELECT set_config('evolve.actor_id', $1, true)", [actor.accountId]);
      return action(tx);
    });
  }

  async function classifyFailure(tx:DatabaseTransaction, owner:string, id:string, expected:number):Promise<SaveDraftResult> {
    const {rows}=await tx.query<{revision:number}>(
      'SELECT revision FROM forge.projects WHERE owner_account_id=$1 AND id=$2',[owner,id],
    );
    return {kind:!rows[0]?'missing':rows[0].revision!==expected?'conflict':'read_only'};
  }

  return {
    create: (actor, id, fields) => asActor(actor, async (tx) => {
      const { rows } = await tx.query<DraftRow>(
        `INSERT INTO forge.projects (id, owner_account_id, title, summary, objectives, team)
         VALUES ($1, $2, $3, $4, COALESCE($5::jsonb,'[]'), COALESCE($6::jsonb,'[]')) RETURNING ${columns}`,
        [id, actor.accountId, fields.title, fields.summary, json(fields.objectives), json(fields.team)],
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

    listVersions: (actor,id,before) => asActor(actor,async tx=>{
      const owner=actor.accountId;
      const project=await tx.query('SELECT id FROM forge.projects WHERE owner_account_id=$1 AND id=$2',[owner,id]);
      if (!project.rows.length) return null;
      const {rows}=await tx.query<DraftRow>(
        `SELECT project_id AS id, ${snapshotColumns} FROM forge.project_versions
         WHERE owner_account_id=$1 AND project_id=$2 AND ($3::int IS NULL OR revision < $3)
         ORDER BY revision DESC LIMIT 31`,
        [owner,id,before],
      );
      const items=rows.slice(0,30).map(toDraft);
      return {items,nextBefore:rows.length>30?(items.at(-1)?.revision??null):null};
    }),

    transition: (actor,id,expected,action) => asActor(actor,async tx=>{
      const target=action.action==='close'?'closed':'archived';
      const {rows}=await tx.query<DraftRow>(
        `UPDATE forge.projects SET state=$1,
           close_reason=CASE WHEN $1='closed' THEN $2 ELSE close_reason END,
           revision=revision+1, updated_at=GREATEST(updated_at,statement_timestamp())
         WHERE owner_account_id=$3 AND id=$4 AND revision=$5 AND
           (state='draft' OR ($1='archived' AND state='closed'))
         RETURNING ${columns}`,
        [target,action.action==='close'?action.reason:null,actor.accountId,id,expected],
      );
      return rows[0]?{kind:'saved',draft:toDraft(rows[0])}:classifyFailure(tx,actor.accountId,id,expected);
    }),

    save: (actor, id, expectedRevision, fields: DraftFields) => asActor(actor, async (tx): Promise<SaveDraftResult> => {
      const { rows } = await tx.query<DraftRow>(
        `UPDATE forge.projects
         SET title = $1, summary = $2, revision = revision + 1,
             objectives = COALESCE($6::jsonb, objectives), team = COALESCE($7::jsonb, team),
             updated_at = GREATEST(updated_at, statement_timestamp())
         WHERE owner_account_id = $3 AND id = $4 AND revision = $5 AND state='draft'
         RETURNING ${columns}`,
        [fields.title, fields.summary, actor.accountId, id, expectedRevision, json(fields.objectives), json(fields.team)],
      );
      if (rows[0]) return { kind: 'saved', draft: toDraft(rows[0]) };

      return classifyFailure(tx,actor.accountId,id,expectedRevision);
    }),
  };
}
