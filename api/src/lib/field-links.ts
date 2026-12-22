// Link fields (Salesforce lookups): a custom field that points to another record. The value keeps the record's id and
// its name, so lists, filters and exports read it like any other value; the name follows when the record is renamed.
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { contact, customField, customObject, customRecord, deal, lead, project, type LinkObjectKey } from '../db/schema/index.js';

type Db = Pick<typeof db, 'execute' | 'select'>;

/** The table a kind of record lives in: the firm's own objects share one. */
export const tableOfObject = (object: string) => (object.startsWith('x_') ? 'custom_record' : object);

/** The record a link points to, by id or, from an import, by its exact name when only one has it. */
export async function linkTarget(workspaceId: string, object: LinkObjectKey, ref: { id?: string; name?: string }): Promise<{ id: string; label: string } | 'many' | null> {
  if (object.startsWith('x_')) {
    const rows = await db
      .select({ id: customRecord.id, label: customRecord.name })
      .from(customRecord)
      .innerJoin(customObject, eq(customObject.id, customRecord.objectId))
      .where(and(eq(customRecord.workspaceId, workspaceId), eq(customObject.key, object), ref.id ? eq(customRecord.id, ref.id) : sql`lower(${customRecord.name}) = lower(${ref.name ?? ''})`))
      .limit(2);
    return rows.length > 1 ? 'many' : (rows[0] ?? null);
  }
  const t = { lead, contact, deal, project }[object as 'lead'];
  const rows = await db
    .select({ id: t.id, label: t.name })
    .from(t)
    .where(and(eq(t.workspaceId, workspaceId), ref.id ? eq(t.id, ref.id) : and(isNull(t.archivedAt), sql`lower(${t.name}) = lower(${ref.name ?? ''})`)))
    .limit(2);
  return rows.length > 1 ? 'many' : (rows[0] ?? null);
}

/** Every link to one record takes its new name, or moves to the record it was merged into. */
export async function relink(on: Db, workspaceId: string, object: string, fromId: string, to: { id: string; label: string }) {
  const fields = await on.select({ object: customField.object, key: customField.key }).from(customField).where(and(eq(customField.workspaceId, workspaceId), eq(customField.type, 'link'), eq(customField.linkObject, object as LinkObjectKey)));
  for (const f of fields) {
    await on.execute(sql`update ${sql.identifier(tableOfObject(f.object))} set custom = jsonb_set(custom, array[${f.key}]::text[], ${JSON.stringify(to)}::jsonb) where workspace_id = ${workspaceId} and custom -> ${f.key} ->> 'id' = ${fromId}`);
  }
}

/** Live link fields that point to one kind of record. */
export const linkFieldsTo = (workspaceId: string, object: string) =>
  db.select().from(customField).where(and(eq(customField.workspaceId, workspaceId), inArray(customField.type, ['link']), eq(customField.linkObject, object as LinkObjectKey), isNull(customField.archivedAt)));
