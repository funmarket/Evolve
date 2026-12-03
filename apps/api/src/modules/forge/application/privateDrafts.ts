import type {LifecycleAction} from '../domain/projectLifecycle.ts';
import type { VerifiedActor } from '../../identity/verifiedActor.ts';
import type { DraftCursor, DraftFields, DraftPage, PrivateDraft } from '../domain/privateDraft.ts';

export type SaveDraftResult =
  | { kind: 'saved'; draft: PrivateDraft }
  | { kind: 'missing' }
  | { kind: 'conflict' }
  | { kind: 'read_only' };

export type VersionPage = {items:PrivateDraft[]; nextBefore:number|null};

export interface DraftRepository {
  create(actor: VerifiedActor, id: string, fields: DraftFields): Promise<PrivateDraft>;
  get(actor: VerifiedActor, id: string): Promise<PrivateDraft | null>;
  list(actor: VerifiedActor, limit: number, cursor: DraftCursor | null): Promise<DraftPage>;
  listVersions(actor: VerifiedActor, id:string, before:number|null): Promise<VersionPage|null>;
  transition(actor: VerifiedActor, id:string, expectedRevision:number, action:LifecycleAction): Promise<SaveDraftResult>;
  save(actor: VerifiedActor, id: string, expectedRevision: number, fields: DraftFields): Promise<SaveDraftResult>;
}

export function makeDraftService(repository: DraftRepository) {
  return {
    create: (actor: VerifiedActor, fields: DraftFields) =>
      repository.create(actor, crypto.randomUUID(), fields),
    get: (actor: VerifiedActor, id: string) => repository.get(actor, id),
    list: (actor: VerifiedActor, limit: number, cursor: DraftCursor | null) =>
      repository.list(actor, limit, cursor),
    listVersions: (actor:VerifiedActor,id:string,before:number|null) => repository.listVersions(actor,id,before),
    transition: (actor:VerifiedActor,id:string,expectedRevision:number,action:LifecycleAction) => repository.transition(actor,id,expectedRevision,action),
    save: (actor: VerifiedActor, id: string, expectedRevision: number, fields: DraftFields) =>
      repository.save(actor, id, expectedRevision, fields),
  };
}

export type DraftService = ReturnType<typeof makeDraftService>;
