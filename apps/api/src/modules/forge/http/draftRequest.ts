import {parseRevision, readObjectives, readTeam} from '../domain/projectLifecycle.ts';
import { isDraftId, normalizeDraftFields, type DraftCursor } from '../domain/privateDraft.ts';

const MAX_REQUEST_BYTES = 8192;
export type InputError = { status: 400 | 413 | 415; code: string };
function error(status: InputError['status'], code: string): InputError { return { status, code }; }

export async function readProjectJson(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return { error: error(415, 'unsupported_media_type') } as const;
  }
  const claimed = Number(request.headers.get('content-length') ?? 0);
  if (claimed > MAX_REQUEST_BYTES) return { error: error(413, 'body_too_large') } as const;
  if (!request.body) return { error: error(400, 'invalid_input') } as const;

  const reader = request.body.getReader();
  const data = new Uint8Array(MAX_REQUEST_BYTES);
  let bytes = 0;
  let raw: unknown;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (bytes + chunk.value.length > MAX_REQUEST_BYTES) {
        void reader.cancel().catch(() => undefined);
        return { error: error(413, 'body_too_large') } as const;
      }
      data.set(chunk.value, bytes);
      bytes += chunk.value.length;
    }
    raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(0, bytes)));
  } catch {
    return { error: error(400, 'invalid_input') } as const;
  } finally {
    reader.releaseLock();
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: error(400, 'invalid_input') } as const;
  return {values:raw as Record<string,unknown>};
}

export async function readDraftInput(request:Request,update:boolean) {
  const result=await readProjectJson(request);
  if (!result.values) return {error:result.error??error(400,'invalid_input')} as const;
  const values=result.values;
  const allowed=['title','summary','objectives','team',...(update?['expectedRevision']:[])];
  if (Object.keys(values).some(key=>!allowed.includes(key))) return {error:error(400,'invalid_input')} as const;
  const base=normalizeDraftFields(values.title,values.summary===undefined?null:values.summary);
  const objectives=readObjectives(values.objectives), team=readTeam(values.team);
  if (!base || objectives===null || team===null) return {error:error(400,'invalid_input')} as const;
  const fields={...base,objectives,team};
  if (!update) return {fields,expectedRevision:null};
  const expectedRevision=parseRevision(values.expectedRevision);
  if (expectedRevision===null) return {error:error(400,'invalid_revision')} as const;
  return {fields,expectedRevision};
}

export function encodeDraftCursor(cursor: DraftCursor) {
  return btoa(JSON.stringify([cursor.updatedAt, cursor.id])).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function parseDraftCursor(value: string): DraftCursor | null {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(value)) return null;
  try {
    const decoded: unknown = JSON.parse(atob(value.replace(/-/g, '+').replace(/_/g, '/')));
    if (!Array.isArray(decoded) || decoded.length !== 2) return null;
    const [updatedAt, id]: unknown[] = decoded;
    if (typeof updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(updatedAt)
        || new Date(updatedAt).toISOString() !== updatedAt || !isDraftId(id)) return null;
    return { updatedAt, id };
  } catch {
    return null;
  }
}

export function readDraftListQuery(url: URL) {
  const values = url.searchParams;
  const rawLimit = values.get('limit') ?? '20';
  if (!/^\d{1,3}$/.test(rawLimit) || values.getAll('limit').length > 1 || values.getAll('cursor').length > 1) return null;
  const limit = Number(rawLimit);
  if (limit < 1 || limit > 100) return null;
  const rawCursor = values.get('cursor');
  const cursor = rawCursor === null ? null : parseDraftCursor(rawCursor);
  if (rawCursor !== null && !cursor) return null;
  return { limit, cursor };
}
