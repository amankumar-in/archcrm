import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { validationRule, type FieldObjectKey } from '../db/schema/index.js';
import { fieldsIn, holds } from './conditions.js';
import { HttpError } from './errors.js';
import { tableOfObject } from './field-links.js';

type Row = Record<string, unknown>;

/** A record as its table keeps it, with column names as the app writes them. */
export async function rowOf(table: string, id: string) {
  const r = await db.execute(sql`select * from ${sql.identifier(table)} where id = ${id}`);
  const x = (r.rows as Row[])[0];
  if (!x) return null;
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k.replace(/_([a-z])/g, (_m, c: string) => c.toUpperCase()), v])) as Row & { id: string; workspaceId: string };
}

/**
 * The firm's first rule a save would break. A rule is checked on a new record, and on an edit only when the edit
 * changes a field the rule reads, so an old record can still be worked on.
 */
export async function brokenRule(workspaceId: string, object: FieldObjectKey, before: Row | null, patch: Row) {
  const rules = await db
    .select()
    .from(validationRule)
    .where(and(eq(validationRule.workspaceId, workspaceId), eq(validationRule.object, object), eq(validationRule.enabled, true)))
    .orderBy(asc(validationRule.createdAt));
  if (!rules.length) return null;
  const custom = (patch.custom ?? {}) as Row;
  const after = { ...(before ?? {}), ...patch, custom: { ...((before?.custom as Row | undefined) ?? {}), ...custom } };
  const touched = (field: string) => (field.startsWith('custom.') ? field.slice(7) in custom : field in patch);
  for (const r of rules) {
    if (before && !r.tests.some((t) => fieldsIn(t).some(touched))) continue;
    if (r.match === 'any' ? r.tests.some((t) => holds(t, after)) : r.tests.every((t) => holds(t, after))) return r;
  }
  return null;
}

export async function assertRules(workspaceId: string, object: FieldObjectKey, before: Row | null, patch: Row, name?: string) {
  const r = await brokenRule(workspaceId, object, before, patch);
  if (r) throw new HttpError(400, 'validation_rule', name ? `${name}: ${r.message}` : r.message);
}

/** A record of this firm by its kind and id, or null. */
export async function recordOf(workspaceId: string, object: string, id: string) {
  const row = await rowOf(tableOfObject(object), id);
  return row && row.workspaceId === workspaceId ? row : null;
}
