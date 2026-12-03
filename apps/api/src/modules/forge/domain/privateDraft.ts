import type {CloseReason, ForgeState, Objective, TeamPlaceholder} from './projectLifecycle.ts';
export type DraftFields = Readonly<{ title: string; summary: string | null; objectives?: Objective[]; team?: TeamPlaceholder[] }>;
export type PrivateDraft = Readonly<DraftFields & {
  id: string;
  state: ForgeState;
  closeReason: CloseReason|null;
  objectives: Objective[];
  team: TeamPlaceholder[];
  revision: number;
  createdAt: string;
  updatedAt: string;
}>;
export type DraftCursor = Readonly<{ updatedAt: string; id: string }>;
export type DraftPage = Readonly<{ items: PrivateDraft[]; nextCursor: DraftCursor | null }>;

export function isDraftId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

export function normalizeDraftFields(title: unknown, summary: unknown): DraftFields | null {
  if (typeof title !== 'string' || (summary !== null && typeof summary !== 'string')) return null;
  const value = title.trim();
  const notes = summary?.trim() || null;
  if (!value || [...value].length > 120 || (notes && [...notes].length > 2000)) return null;
  if (value.includes('\0') || notes?.includes('\0')) return null;
  return { title: value, summary: notes };
}
