import { randomUUID } from 'node:crypto';
import type { DatabaseTransaction, TransactionalDatabase } from '../../../database/transaction.ts';
import type { Pulse, PulseComment, PulseCursor, PulsePage, PulsePost } from '../application/pulse.ts';
import { formatPulseCursor, pageLimit } from '../domain/pulse.ts';

type PostRow = Omit<PulsePost, 'createdAt'> & { createdAt: string | Date };
type CommentRow = Omit<PulseComment, 'createdAt'> & { createdAt: string | Date };

const shapeComment = (r: CommentRow): PulseComment => ({
  id: r.id,
  body: r.body,
  createdAt: new Date(r.createdAt).toISOString(),
  isMine: r.isMine,
});
const shapePost = (r: PostRow): PulsePost => ({
  ...shapeComment(r),
  reactionCount: r.reactionCount,
  commentCount: r.commentCount,
  reacted: r.reacted,
  bookmarked: r.bookmarked,
});
const postColumns = `p.id,p.body,p.created_at AS "createdAt",p.author_account_id=pulse.actor() AS "isMine",
 pulse.reaction_count(p.id) AS "reactionCount",
 (SELECT count(*)::integer FROM pulse.comments c WHERE c.post_id=p.id) AS "commentCount",
 EXISTS(SELECT 1 FROM pulse.reactions r WHERE r.post_id=p.id AND r.account_id=pulse.actor()) AS reacted,
 EXISTS(SELECT 1 FROM pulse.bookmarks b WHERE b.post_id=p.id AND b.account_id=pulse.actor()) AS bookmarked`;
const commentColumns = `id,body,created_at AS "createdAt",author_account_id=pulse.actor() AS "isMine"`;

function page<T extends PulseCursor>(rows: T[]): PulsePage<T> {
  const items = rows.slice(0, pageLimit);
  return { items, nextCursor: rows.length > pageLimit ? formatPulseCursor(items[pageLimit - 1]!) : null };
}

function missingParent(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23503';
}

export function makePgPulse(database: TransactionalDatabase): Pulse {
  const asActor = <T>(actor: string, work: (tx: DatabaseTransaction) => Promise<T>): Promise<T> =>
    database.transaction(async tx => {
      await tx.query("SELECT set_config('evolve.actor_id',$1,true)", [actor]);
      return work(tx);
    });

  async function postById(tx: DatabaseTransaction, id: string) {
    const { rows } = await tx.query<PostRow>(`SELECT ${postColumns} FROM pulse.posts p WHERE p.id=$1`, [id]);
    return rows[0] ? shapePost(rows[0]) : null;
  }

  return {
    posts(actor, cursor) {
      return asActor(actor, async tx => {
        const { rows } = await tx.query<PostRow>(`SELECT ${postColumns} FROM pulse.posts p
          WHERE ($1::timestamptz IS NULL OR (p.created_at,p.id)<($1::timestamptz,$2::uuid))
          ORDER BY p.created_at DESC,p.id DESC LIMIT $3`, [cursor?.createdAt ?? null, cursor?.id ?? null, pageLimit + 1]);
        return page(rows.map(shapePost));
      });
    },
    post: (actor, post) => asActor(actor, tx => postById(tx, post)),
    createPost(actor, body) {
      return asActor(actor, async tx => {
        const { rows } = await tx.query<{ id: string }>(`INSERT INTO pulse.posts(id,author_account_id,body)
          SELECT $1,pulse.actor(),$2 WHERE pulse.active(pulse.actor()) RETURNING id`, [randomUUID(), body]);
        return rows[0] ? postById(tx, rows[0].id) : null;
      });
    },
    removePost(actor, post) {
      return asActor(actor, async tx => (await tx.query(`DELETE FROM pulse.posts WHERE id=$1
        AND author_account_id=pulse.actor() RETURNING id`, [post])).rows.length === 1);
    },
    comments(actor, post, cursor) {
      return asActor(actor, async tx => {
        if (!(await tx.query('SELECT id FROM pulse.posts WHERE id=$1', [post])).rows[0]) return null;
        const { rows } = await tx.query<CommentRow>(`SELECT ${commentColumns} FROM pulse.comments
          WHERE post_id=$1 AND ($2::timestamptz IS NULL OR (created_at,id)<($2::timestamptz,$3::uuid))
          ORDER BY created_at DESC,id DESC LIMIT $4`, [post, cursor?.createdAt ?? null, cursor?.id ?? null, pageLimit + 1]);
        return page(rows.map(shapeComment));
      });
    },
    async createComment(actor, post, body) {
      try {
        return await asActor(actor, async tx => {
          const { rows } = await tx.query<CommentRow>(`INSERT INTO pulse.comments(id,post_id,author_account_id,body)
            SELECT $1,p.id,pulse.actor(),$3 FROM pulse.posts p WHERE p.id=$2 RETURNING ${commentColumns}`,
          [randomUUID(), post, body]);
          return rows[0] ? shapeComment(rows[0]) : null;
        });
      } catch (error) {
        if (missingParent(error)) return null;
        throw error;
      }
    },
    removeComment(actor, post, comment) {
      return asActor(actor, async tx => (await tx.query(`DELETE FROM pulse.comments WHERE post_id=$1
        AND id=$2 AND author_account_id=pulse.actor() RETURNING id`, [post, comment])).rows.length === 1);
    },
    async setInteraction(actor, post, kind, enabled) {
      const table = kind === 'reaction' ? 'pulse.reactions' : 'pulse.bookmarks';
      try {
        return await asActor(actor, async tx => {
          if (enabled) {
            await tx.query(`INSERT INTO ${table}(post_id,account_id)
              SELECT p.id,pulse.actor() FROM pulse.posts p WHERE p.id=$1 ON CONFLICT DO NOTHING`, [post]);
          } else {
            await tx.query(`DELETE FROM ${table} WHERE post_id=$1 AND account_id=pulse.actor()`, [post]);
          }
          return postById(tx, post);
        });
      } catch (error) {
        if (missingParent(error)) return null;
        throw error;
      }
    },
  };
}
