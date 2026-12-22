import { evaluate } from './formula.js';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { customField, customFieldObjects, customFile, customObject, membership, type FieldObjectKey } from '../db/schema/index.js';
import { badRequest } from './errors.js';
import { linkTarget } from './field-links.js';
import { isGoogleMapsUrl } from './geo.js';
import { placeFrom, type Place } from './maps.js';

export type FieldObject = FieldObjectKey;

/** A built-in record kind, or a custom object's "x_" key (checked against the firm's objects where it matters). */
export const fieldObjectSchema = z.union([z.enum(customFieldObjects), z.string().regex(/^x_[a-z0-9_]{1,40}$/, 'Unknown record type.').transform((v) => v as `x_${string}`)]);

/** A custom object's key must be one of this firm's live objects. */
export async function assertObject(workspaceId: string, object: FieldObject) {
  if (!object.startsWith('x_')) return;
  const [o] = await db.select({ id: customObject.id }).from(customObject).where(and(eq(customObject.workspaceId, workspaceId), eq(customObject.key, object), isNull(customObject.archivedAt)));
  if (!o) throw badRequest('That record type does not exist.');
}
export type Field = typeof customField.$inferSelect;

/** The firm's live custom fields for one kind of record, in their order. */
export const fieldsFor = (workspaceId: string, object: FieldObject) =>
  db.select().from(customField).where(and(eq(customField.workspaceId, workspaceId), eq(customField.object, object), isNull(customField.archivedAt))).orderBy(asc(customField.position), asc(customField.createdAt));

/** Body shape every record's create and edit accepts for custom field values. */
export const customBody = z.record(z.string().max(80), z.unknown()).optional();

const empty = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

/**
 * Checks and cleans custom field values for one record: unknown keys are refused, each value must fit its field's
 * type, and required fields must have a value (on create, and an edit cannot clear them). Returns the record's
 * whole custom object after the change.
 */
export async function cleanCustom(workspaceId: string, object: FieldObject, input: Record<string, unknown> | undefined, existing: Record<string, unknown> | null): Promise<Record<string, unknown>> {
  const fields = await fieldsFor(workspaceId, object);
  const next: Record<string, unknown> = { ...(existing ?? {}) };
  const byKey = new Map(fields.map((f) => [f.key, f]));
  for (const [key, raw] of Object.entries(input ?? {})) {
    const f = byKey.get(key);
    if (!f) throw badRequest(`There is no field called ${key}.`);
    // Formula fields are worked out below, never typed.
    if (f.type === 'formula') continue;
    if (empty(raw)) {
      delete next[key];
      continue;
    }
    next[key] = await valueFor(workspaceId, f, raw);
  }
  // Dependent choices: the value must be one that fits the other field's current choice.
  for (const f of fields.filter((x) => x.dependsOn && x.type === 'select')) {
    const v = next[f.key];
    if (v == null) continue;
    const parent = next[f.dependsOn!.field];
    const allowed = parent == null ? null : f.dependsOn!.map[String(parent)];
    if (allowed && !allowed.includes(String(v))) throw badRequest(`${f.label}: that choice doesn’t go with the ${byKey.get(f.dependsOn!.field)?.label ?? 'other field'} chosen.`);
  }
  // Formula fields follow the fields they use.
  for (const f of fields.filter((x) => x.type === 'formula' && x.formula)) {
    let v: number | null = null;
    try {
      v = evaluate(f.formula!, next);
    } catch {
      v = null;
    }
    if (v == null) delete next[f.key];
    else next[f.key] = v;
  }
  // Required: on create every required field needs a value; on edit, a required field cannot be cleared.
  for (const f of fields.filter((x) => x.required && x.type !== 'formula')) {
    const touched = input && key(f) in input;
    if ((existing === null || touched) && empty(next[f.key])) throw badRequest(`Enter ${f.label}.`);
  }
  return next;
}
const key = (f: Field) => f.key;

export async function valueFor(workspaceId: string, f: Field, raw: unknown): Promise<unknown> {
  const bad = (what: string) => badRequest(`${f.label}: ${what}`);
  switch (f.type) {
    case 'text':
    case 'long_text': {
      const s = String(raw).trim();
      if (s.length > (f.type === 'text' ? 500 : 10_000)) throw bad('too long.');
      return s;
    }
    case 'number':
    case 'currency': {
      const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/[,₹\s]/g, ''));
      if (!Number.isFinite(n)) throw bad('enter a number.');
      return f.type === 'currency' ? Math.round(n * 100) / 100 : n;
    }
    case 'date': {
      const s = String(raw);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw bad('enter a date.');
      return s;
    }
    case 'select': {
      const s = String(raw);
      if (!f.options.some((o) => o.key === s)) throw bad('choose one of the options.');
      return s;
    }
    case 'multi_select': {
      const list = (Array.isArray(raw) ? raw : [raw]).map(String);
      if (list.some((s) => !f.options.some((o) => o.key === s))) throw bad('choose from the options.');
      return [...new Set(list)];
    }
    case 'checkbox':
      return raw === true || raw === 'true' || raw === 'yes' || raw === 1;
    case 'phone': {
      const d = String(raw).replace(/[^\d+]/g, '');
      if (d.replace(/\D/g, '').length < 6) throw bad('enter a phone number.');
      return d;
    }
    case 'email': {
      const s = String(raw).trim();
      if (!z.email().safeParse(s).success) throw bad('enter an e-mail address.');
      return s.toLowerCase();
    }
    case 'url': {
      let s = String(raw).trim();
      if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
      if (!z.url().safeParse(s).success) throw bad('enter a web address.');
      return s;
    }
    case 'user': {
      const s = String(raw);
      const [m] = await db.select({ id: membership.userId }).from(membership).where(and(eq(membership.workspaceId, workspaceId), eq(membership.userId, s)));
      if (!m) throw bad('choose someone in your organization.');
      return s;
    }
    case 'link': {
      const id = typeof raw === 'object' ? String((raw as { id?: unknown }).id ?? '') : String(raw).trim();
      const found = await linkTarget(workspaceId, f.linkObject ?? 'contact', z.uuid().safeParse(id).success ? { id } : { name: id });
      if (found === 'many') throw bad(`more than one record is called ${id}.`);
      if (!found) throw bad('that record does not exist.');
      return found;
    }
    case 'file': {
      const ids = [...new Set((Array.isArray(raw) ? raw : [raw]).map((x) => String((x as { id?: unknown } | null)?.id ?? x)))];
      if (ids.length > FILES_PER_FIELD) throw bad(`add up to ${FILES_PER_FIELD} files.`);
      const files = ids.every((x) => z.uuid().safeParse(x).success) ? await db.select().from(customFile).where(and(eq(customFile.workspaceId, workspaceId), eq(customFile.fieldId, f.id), inArray(customFile.id, ids))) : [];
      if (files.length !== ids.length) throw bad('that file is no longer here. Add it again.');
      return ids.map((x) => files.find((y) => y.id === x)!).map((x) => ({ id: x.id, name: x.fileName, type: x.fileType, size: x.size }));
    }
    case 'location': {
      if (typeof raw !== 'object') {
        const s = String(raw).trim();
        if (s.length > 2000) throw bad('too long.');
        return placeFrom(s);
      }
      const p = placeBody.safeParse(raw);
      if (!p.success || !(p.data.address || p.data.mapsUrl || p.data.lat != null)) throw bad('enter an address or a Google Maps link.');
      return p.data;
    }
  }
  return raw;
}

export const FILES_PER_FIELD = 10;
const placeBody: z.ZodType<Place> = z
  .object({ address: z.string().trim().min(1).max(500), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), mapsUrl: z.string().max(2000).refine(isGoogleMapsUrl) })
  .partial()
  .refine((p) => (p.lat == null) === (p.lng == null));

/** A key from a label: "Kitchen shape" → "kitchen_shape". */
export const keyFromLabel = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'field';

// ---------- Field-level access ----------
const hiddenCache = new Map<string, { at: number; keys: Map<string, Set<string>> }>();

/** For each role key, the custom field keys it may not see in this firm (cached for 30 seconds). */
export async function hiddenFieldKeys(workspaceId: string, roleKey: string): Promise<Set<string>> {
  const hit = hiddenCache.get(workspaceId);
  let keys = hit && Date.now() - hit.at < 30_000 ? hit.keys : null;
  if (!keys) {
    keys = new Map();
    const rows = await db.select({ key: customField.key, roles: customField.hiddenFromRoles }).from(customField).where(eq(customField.workspaceId, workspaceId));
    for (const r of rows) for (const role of r.roles) keys.set(role, (keys.get(role) ?? new Set()).add(r.key));
    hiddenCache.set(workspaceId, { at: Date.now(), keys });
  }
  return keys.get(roleKey) ?? new Set();
}
export const forgetHiddenFields = (workspaceId: string) => hiddenCache.delete(workspaceId);

/** Take hidden fields out of every "custom" object in a response. */
export function stripHidden(value: unknown, hidden: Set<string>): unknown {
  if (Array.isArray(value)) return value.map((v) => stripHidden(v, hidden));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === 'custom' && v && typeof v === 'object' && !Array.isArray(v)) out[k] = Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([ck]) => !hidden.has(ck)));
      else out[k] = stripHidden(v, hidden);
    }
    return out;
  }
  return value;
}
