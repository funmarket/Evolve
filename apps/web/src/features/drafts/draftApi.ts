import { apiOrigin, supabase } from '../../auth/supabase.ts';

export interface Draft {
  id: string;
  title: string;
  summary: string | null;
  revision: number;
  state: 'draft';
  createdAt: string;
  updatedAt: string;
}
export type DraftInput = Pick<Draft, 'title' | 'summary'>;
export type DraftPage = { items: Draft[]; nextCursor: string | null };

export class DraftApiError extends Error {
  readonly status: number;
  constructor(status: number) {
    super('Draft request failed');
    this.status = status;
  }
}

async function request<T>(path: string, userId: string, init?: RequestInit): Promise<T> {
  if (!supabase || !apiOrigin) throw new DraftApiError(503);
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session || data.session.user.id !== userId) throw new DraftApiError(401);

  const response = await fetch(apiOrigin + '/api/v1/projects' + path, {
    ...init,
    redirect: 'error',
    credentials: 'omit',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + data.session.access_token,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!response.ok) throw new DraftApiError(response.status);
  return (await response.json() as { data: T }).data;
}

export const draftApi = {
  list: (userId: string, cursor: string | null, signal: AbortSignal) =>
    request<DraftPage>(cursor ? '?cursor='+encodeURIComponent(cursor) : '', userId, { signal }),
  get: (id: string, userId: string, signal: AbortSignal) =>
    request<Draft>('/'+encodeURIComponent(id), userId, { signal }),
  create: (input: DraftInput, userId: string, signal: AbortSignal) =>
    request<Draft>('', userId, { method: 'POST', body: JSON.stringify(input), signal }),
  save: (draft: Draft, input: DraftInput, userId: string, signal: AbortSignal) =>
    request<Draft>('/'+encodeURIComponent(draft.id), userId, {
      method: 'PATCH',
      body: JSON.stringify({ ...input, expectedRevision: draft.revision }),
      signal,
    }),
};
