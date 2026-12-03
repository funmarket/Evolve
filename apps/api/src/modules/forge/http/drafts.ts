import type { ResolveVerifiedActor } from '../../identity/verifiedActor.ts';
import type { DraftService } from '../application/privateDrafts.ts';
import { isDraftId } from '../domain/privateDraft.ts';
import { encodeDraftCursor, readDraftInput, readDraftListQuery } from './draftRequest.ts';

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}
function fail(status: number, code: string, headers?: Record<string, string>) {
  return respond(status, { error: { code } }, headers);
}

export function makeDraftHandler(service: DraftService, resolveActor: ResolveVerifiedActor) {
  return async (request: Request): Promise<Response> => {
    try {
      const url = new URL(request.url);
      const collection = url.pathname === '/api/v1/projects';
      const prefix = '/api/v1/projects/';
      const id = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : null;
      if (!collection && !isDraftId(id)) return fail(404, 'not_found');

      const actor = await resolveActor(request);
      if (!actor) return fail(401, 'authentication_required');

      switch (request.method) {
        case 'GET': {
          if (collection) {
            const query = readDraftListQuery(url);
            if (!query) return fail(400, 'invalid_query');
            const data = await service.list(actor, query.limit, query.cursor);
            return respond(200, { data: {
              items: data.items,
              nextCursor: data.nextCursor ? encodeDraftCursor(data.nextCursor) : null,
            } });
          }
          const data = await service.get(actor, id as string);
          return data ? respond(200, { data }) : fail(404, 'not_found');
        }

        case 'POST': {
          if (!collection) return fail(405, 'method_not_allowed', { Allow: 'GET, PATCH' });
          const input = await readDraftInput(request, false);
          if ('error' in input && input.error) return fail(input.error.status, input.error.code);
          const data = await service.create(actor, input.fields);
          return respond(201, { data }, { Location: `/api/v1/projects/${data.id}` });
        }

        case 'PATCH': {
          if (collection) return fail(405, 'method_not_allowed', { Allow: 'GET, POST' });
          const input = await readDraftInput(request, true);
          if ('error' in input && input.error) return fail(input.error.status, input.error.code);
          if (input.expectedRevision === null) return fail(400, 'invalid_revision');
          const result = await service.save(actor, id as string, input.expectedRevision, input.fields);
          if (result.kind === 'missing') return fail(404, 'not_found');
          if (result.kind === 'conflict') return fail(409, 'stale_revision');
          return respond(200, { data: result.draft });
        }

        default:
          return fail(405, 'method_not_allowed', { Allow: collection ? 'GET, POST' : 'GET, PATCH' });
      }
    } catch {
      return fail(500, 'internal_error');
    }
  };
}
