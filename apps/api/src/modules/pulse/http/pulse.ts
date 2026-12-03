import type { ResolveVerifiedActor } from '../../identity/verifiedActor.ts';
import type { Pulse, PulseCursor } from '../application/pulse.ts';
import { commentLimit, postLimit, pulseId, readPulseCursor, readPulseText } from '../domain/pulse.ts';

const base = '/api/v1/pulse/posts';
const headers = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' };
const ok = (data: unknown, status = 200) => Response.json({ data }, { headers, status });
const fail = (code: string, status: number) => Response.json({ error: { code } }, { headers, status });
const absent = () => fail('not_found', 404);

async function text(req: Request, limit: number) {
  const contentType = req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (!req.body || contentType !== 'application/json') return null;
  const reader = req.body.getReader(), buffer = new Uint8Array(8192);
  let length = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (length + chunk.value.length > buffer.length) {
        void reader.cancel().catch(() => {});
        return null;
      }
      buffer.set(chunk.value, length);
      length += chunk.value.length;
    }
    return readPulseText(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length))), limit);
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function queryCursor(url: URL): PulseCursor | null | false {
  const q = url.searchParams;
  const values = q.getAll('cursor');
  if ([...q.keys()].some(key => key !== 'cursor') || values.length > 1) return false;
  return values.length ? (readPulseCursor(values[0]!) ?? false) : null;
}

export function makePulseHandler(repo: Pulse | null, resolve: ResolveVerifiedActor) {
  return async (req: Request) => {
    const url = new URL(req.url), path = url.pathname, method = req.method;
    if (path !== base && !path.startsWith(base + '/')) return absent();

    try {
      const identity = await resolve(req);
      if (!identity) return fail('authentication_required', 401);
      if (!repo) return fail('pulse_unavailable', 503);
      const actor = identity.accountId;

      if (path === base && method === 'GET') {
        const cursor = queryCursor(url);
        return cursor === false ? fail('invalid_query', 400) : ok(await repo.posts(actor, cursor));
      }
      if (path === base && method === 'POST') {
        if (url.search) return fail('invalid_query', 400);
        const body = await text(req, postLimit);
        if (!body) return fail('invalid_input', 400);
        const post = await repo.createPost(actor, body);
        return post ? ok(post, 201) : absent();
      }

      const [post, part, comment, extra] = path.slice(base.length + 1).split('/');
      if (!post || !pulseId.test(post) || extra !== undefined) return absent();
      const postId = post.toLowerCase();
      if (part === 'comments' && comment === undefined && method === 'GET') {
        const cursor = queryCursor(url);
        if (cursor === false) return fail('invalid_query', 400);
        const page = await repo.comments(actor, postId, cursor);
        return page ? ok(page) : absent();
      }
      if (url.search) return fail('invalid_query', 400);
      if (part === undefined && method === 'GET') {
        const result = await repo.post(actor, postId);
        return result ? ok(result) : absent();
      }
      if (part === undefined && method === 'DELETE') {
        return await repo.removePost(actor, postId) ? ok({ deleted: true }) : absent();
      }
      if (part === 'comments' && comment === undefined && method === 'POST') {
        const body = await text(req, commentLimit);
        if (!body) return fail('invalid_input', 400);
        const result = await repo.createComment(actor, postId, body);
        return result ? ok(result, 201) : absent();
      }
      if (part === 'comments' && comment && pulseId.test(comment) && method === 'DELETE') {
        return await repo.removeComment(actor, postId, comment.toLowerCase()) ? ok({ deleted: true }) : absent();
      }
      if ((part === 'reaction' || part === 'bookmark') && comment === undefined &&
          (method === 'POST' || method === 'DELETE')) {
        if (req.body) return fail('invalid_input', 400);
        const result = await repo.setInteraction(actor, postId, part, method === 'POST');
        return result ? ok(result) : absent();
      }
      return absent();
    } catch {
      return fail('internal_error', 500);
    }
  };
}
