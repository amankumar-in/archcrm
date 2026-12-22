import type { FieldTest } from '../db/schema/index.js';
import { now } from './clock.js';

type Row = Record<string, unknown>;

/** A value as a test reads it: a linked record by its name, a place by its address, files by their names. */
export function plain(v: unknown): unknown {
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') {
    const o = v as { label?: string; address?: string; name?: string; lat?: number; lng?: number; mapsUrl?: string };
    return o.label ?? o.address ?? o.name ?? (o.lat != null ? `${o.lat}, ${o.lng}` : o.mapsUrl) ?? null;
  }
  return v;
}

/** A field's value on a record: built-in by key, or a custom field as "custom.key". */
export function valueOf(r: Row, field: string): unknown {
  return plain(field.startsWith('custom.') ? (r.custom as Row | undefined)?.[field.slice(7)] : r[field]);
}

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v);
const number = (v: unknown) => (typeof v === 'number' ? v : Number(String(v).replace(/[₹,\s]/g, '')));
/** The day in India a date or a moment falls on. */
const day = (v: string) => (v.length <= 10 ? v : new Date(new Date(v).getTime() + 330 * 60_000).toISOString().slice(0, 10));

/** Below zero when a comes before b; null when they can't be compared. */
function compare(a: unknown, b: unknown): number | null {
  if (a == null || a === '' || b == null || b === '') return null;
  if (isDate(a) && isDate(b)) return day(a).localeCompare(day(b));
  const n = number(a) - number(b);
  return Number.isNaN(n) ? null : n;
}

/** Whether one test holds for a record. */
export function holds(c: FieldTest, r: Row): boolean {
  const v = valueOf(r, c.field);
  const isEmpty = v == null || v === '' || (Array.isArray(v) && v.length === 0);
  const text = (Array.isArray(v) ? v.join(', ') : String(v ?? '')).toLowerCase();
  const wanted = String(c.value ?? '');
  const same = Array.isArray(v) ? v.map(String).includes(wanted) : String(v ?? '') === wanted || (!isEmpty && wanted !== '' && typeof v !== 'boolean' && Number(v) === Number(wanted));
  const today = day(now().toISOString());
  switch (c.op) {
    case 'empty':
      return isEmpty;
    case 'not_empty':
      return !isEmpty;
    case 'is':
      // An unticked checkbox was never saved: it reads as No.
      return same || (isEmpty && wanted === 'false');
    case 'is_not':
      return !(same || (isEmpty && wanted === 'false'));
    case 'gt':
      return (compare(v, c.value) ?? 0) > 0;
    case 'lt':
      return (compare(v, c.value) ?? 0) < 0;
    case 'gt_field':
      return (compare(v, valueOf(r, wanted)) ?? 0) > 0;
    case 'lt_field':
      return (compare(v, valueOf(r, wanted)) ?? 0) < 0;
    case 'contains':
      return !isEmpty && text.includes(wanted.toLowerCase());
    case 'not_contains':
      return !isEmpty && !text.includes(wanted.toLowerCase());
    case 'past':
      return isDate(v) && day(v) < today;
    case 'future':
      return isDate(v) && day(v) > today;
    case 'shorter':
      return !isEmpty && text.trim().length < Number(c.value);
    case 'longer':
      return !isEmpty && text.trim().length > Number(c.value);
  }
  return false;
}

/** The fields a test reads. */
export const fieldsIn = (c: FieldTest) => (c.op === 'gt_field' || c.op === 'lt_field' ? [c.field, String(c.value ?? '')] : [c.field]);
