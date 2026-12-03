import {parseLifecycle, parseRevision} from '../domain/projectLifecycle.ts';
import type { ResolveVerifiedActor } from '../../identity/verifiedActor.ts';
import type { SaveDraftResult, DraftService } from '../application/privateDrafts.ts';
import { isDraftId } from '../domain/privateDraft.ts';
import { encodeDraftCursor, readDraftInput, readDraftListQuery, readProjectJson } from './draftRequest.ts';

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}
function fail(status: number, code: string, headers?: Record<string, string>) {
  return respond(status, { error: { code } }, headers);
}

function mutation(result:SaveDraftResult) {
  if (result.kind==='missing') return fail(404,'not_found');
  if (result.kind==='conflict') return fail(409,'stale_revision');
  if (result.kind==='read_only') return fail(409,'read_only');
  return respond(200,{data:result.draft});
}

export function makeDraftHandler(service: DraftService, resolveActor: ResolveVerifiedActor) {
  return async (request: Request): Promise<Response> => {
    try {
      const url = new URL(request.url);
      const collection = url.pathname === '/api/v1/projects';
      const prefix = '/api/v1/projects/';
      const tail = url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length).split('/'):[];
      const [id, subresource] = tail;
      if (!collection && (!isDraftId(id) || tail.length>2 || (tail.length>1 && subresource!=='versions' && subresource!=='lifecycle'))) return fail(404, 'not_found');

      const actor = await resolveActor(request);
      if (!actor) return fail(401, 'authentication_required');

      if (subresource==='versions') {
        if (request.method!=='GET') return fail(405,'method_not_allowed',{Allow:'GET'});
        const after=url.searchParams.get('before');
        if ([...url.searchParams.keys()].some(k=>k!=='before') || url.searchParams.getAll('before').length>1 ||
            (after!==null && (!/^[1-9][0-9]{0,9}$/.test(after) || parseRevision(Number(after))===null))) return fail(400,'invalid_query');
        const result=await service.listVersions(actor,id,after===null?null:Number(after));
        return result?respond(200,{data:result}):fail(404,'not_found');
      }
      if (subresource==='lifecycle') {
        if (request.method!=='POST') return fail(405,'method_not_allowed',{Allow:'POST'});
        const input=await readProjectJson(request);
        if ('error' in input && input.error) return fail(input.error.status,input.error.code);
        if (!input.values) return fail(400,'invalid_input');
        const act=parseLifecycle(input.values), revision=parseRevision(input.values.expectedRevision);
        if (!act || revision===null) return fail(400,'invalid_lifecycle');
        return mutation(await service.transition(actor,id,revision,act));
      }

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
          return mutation(result);
        }

        default:
          return fail(405, 'method_not_allowed', { Allow: collection ? 'GET, POST' : 'GET, PATCH' });
      }
    } catch {
      return fail(500, 'internal_error');
    }
  };
}
