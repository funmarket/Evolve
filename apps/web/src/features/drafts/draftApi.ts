import { apiOrigin, supabase } from '../../auth/supabase.ts';

export const closeReasons=['copied','abandoned','unsuccessful','withdrawn'] as const;
export type CloseReason=typeof closeReasons[number];
export type Objective={label:string;done:boolean};
export type TeamPlaceholder={name:string;role:string};
export type Transition={action:'close';reason:CloseReason}|{action:'archive'};

export interface Draft {
  id: string;
  title: string;
  summary: string | null;
  revision: number;
  state: 'draft'|'closed'|'archived';
  closeReason:CloseReason|null;
  objectives:Objective[];
  team:TeamPlaceholder[];
  createdAt: string;
  updatedAt: string;
}
export type DraftInput = Pick<Draft, 'title'|'summary'|'objectives'|'team'>;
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
  versions: (id:string,userId:string,before:number|null,signal:AbortSignal) =>
    request<{items:Draft[];nextBefore:number|null}>('/'+encodeURIComponent(id)+'/versions'+(before?'?before='+before:''),userId,{signal}),
  transition: (draft:Draft,action:Transition,userId:string,signal:AbortSignal) =>
    request<Draft>('/'+encodeURIComponent(draft.id)+'/lifecycle',userId,{
      method:'POST',body:JSON.stringify({...action,expectedRevision:draft.revision}),signal,
    }),
  save: (draft: Draft, input: DraftInput, userId: string, signal: AbortSignal) =>
    request<Draft>('/'+encodeURIComponent(draft.id), userId, {
      method: 'PATCH',
      body: JSON.stringify({ ...input, expectedRevision: draft.revision }),
      signal,
    }),
};
