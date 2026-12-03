import type { PulseCursor } from '../application/pulse.ts';

export const postLimit = 2_000;
export const commentLimit = 1_000;
export const pageLimit = 25;
export const pulseId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export function readPulseText(value: unknown, limit: number): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== 1 || !Object.hasOwn(value, 'body')) return null;
  const { body } = value as { body: unknown };
  if (typeof body !== 'string') return null;
  const text = body.replace(/\r\n?/g, '\n').trim();
  if (!text || [...text].length > limit || /[\x00-\x08\x0B-\x1F\x7F-\x9F]/u.test(text) ||
      /[\uD800-\uDFFF]/u.test(text)) return null;
  return text;
}

export function readPulseCursor(value: string): PulseCursor | null {
  const [createdAt, id, extra] = value.split('~');
  if (extra !== undefined || !createdAt || !id || !timestamp.test(createdAt) || !pulseId.test(id)) return null;
  const date = new Date(createdAt);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== createdAt) return null;
  return { createdAt, id };
}

export function formatPulseCursor(cursor: PulseCursor): string {
  return `${cursor.createdAt}~${cursor.id}`;
}
