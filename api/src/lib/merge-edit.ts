import { HttpError } from './errors.js';

export interface FieldClash {
  field: string;
  /** The field's name on screen, where the app cannot know it (checklist items). */
  label?: string;
  was: unknown;
  yours: unknown;
  theirs: unknown;
}

/** 409 with what the other person saved, so the app can offer Keep mine or Keep theirs. */
export const changedElsewhere = (message: string, conflict: { kind: 'fields' | 'deleted' | 'closed' | 'edited'; canForce: boolean; clashes?: FieldClash[]; current?: unknown }) =>
  new HttpError(409, 'changed_elsewhere', message, { conflict });

const plain = (v: unknown): unknown => {
  if (v === undefined || v === null || v === '') return null;
  // Sizes are stored to two decimals.
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) && !Number.isNaN(Date.parse(v))) return new Date(v).toISOString();
  if (Array.isArray(v)) return JSON.stringify(v);
  return v;
};
export const sameValue = (a: unknown, b: unknown) => plain(a) === plain(b);

/**
 * Puts together two people's edits to one record. `base` is what the person saw when they made the edit. Fields they
 * did not touch keep the saved value; fields only they changed are taken; a field both changed is a clash.
 * Without a base (older app versions) the edit is taken as it is.
 */
export function mergeEdit<T extends Record<string, unknown>>(current: Record<string, unknown>, mine: T, base: Record<string, unknown> | undefined, force = false): { set: Partial<T>; clashes: FieldClash[] } {
  if (!base) return { set: mine, clashes: [] };
  const set: Partial<T> = {};
  const clashes: FieldClash[] = [];
  for (const [field, yours] of Object.entries(mine)) {
    if (yours === undefined) continue;
    if (field in base && sameValue(yours, base[field])) continue;
    if (!force && field in base && !sameValue(current[field], base[field]) && !sameValue(current[field], yours)) {
      clashes.push({ field, was: base[field] ?? null, yours, theirs: current[field] ?? null });
      continue;
    }
    (set as Record<string, unknown>)[field] = yours;
  }
  return { set, clashes };
}
