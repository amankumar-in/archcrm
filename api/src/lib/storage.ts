// File storage against the plan's total (Google Drive's Storage): every revision and file counts, including the bin.
// Full storage stops new uploads; nothing is ever deleted for it.
import { stat } from 'node:fs/promises';
import { sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import type { workspace } from '../db/schema/index.js';
import { HttpError } from './errors.js';
import { filePath } from '../routes/media.js';
import { plans, planStorageGb, type Plan } from './features.js';

const GB = 1024 ** 3;
export const storageLimit = (ws: { plan: string; storageGb?: number | null }) => (ws.storageGb ?? planStorageGb[(plans as readonly string[]).includes(ws.plan) ? (ws.plan as Plan) : 'trial']) * GB;

export async function storageUsed(workspaceId: string) {
  const [r] = (
    await db.execute(sql`select (
      coalesce((select sum(r.size_bytes) from document_revision r join document d on d.id = r.document_id where d.workspace_id = ${workspaceId}), 0)
      + coalesce((select sum(a.size_bytes) from quotation_attachment a join quotation q on q.id = a.quotation_id where q.workspace_id = ${workspaceId}), 0)
      + coalesce((select sum(size_bytes) from site_media where workspace_id = ${workspaceId}), 0)
      + coalesce((select sum(size_bytes) from project_photo where workspace_id = ${workspaceId}), 0)
      + coalesce((select sum(a.size_bytes) from task_attachment a join task t on t.id = a.task_id where t.workspace_id = ${workspaceId}), 0)
      + coalesce((select sum(size) from custom_file where workspace_id = ${workspaceId}), 0)
      + coalesce((select sum(size) from money_file where workspace_id = ${workspaceId}), 0)
      + coalesce((select sum(receipt_size) from expense where workspace_id = ${workspaceId} and receipt_key is not null), 0)
      -- A vendor's bill, once recorded, is the same file as the bill's attachment: count each file once.
      + coalesce((select sum(size) from (select attachment_key as k, attachment_size as size from purchase_bill where workspace_id = ${workspaceId} and attachment_key is not null
          union select file_key, file_size from vendor_bill_upload where workspace_id = ${workspaceId}) f), 0)
    )::float8 as n`)
  ).rows as Array<{ n: number }>;
  return Number(r?.n ?? 0);
}

export async function assertStorage(ws: Pick<typeof workspace.$inferSelect, 'id' | 'plan' | 'storageGb'>, adding: number) {
  const limit = storageLimit(ws);
  if ((await storageUsed(ws.id)) + adding > limit) throw new HttpError(413, 'storage_full', `Your organization's ${Math.round(limit / GB)} GB of file storage is full. Delete files you no longer need (Documents > Storage shows the largest) or move to a bigger plan.`);
}

/** Bills and receipts attached before their size was recorded: read it from the file, once. */
export async function fillMissingSizes() {
  for (const [table, key, size] of [['purchase_bill', 'attachment_key', 'attachment_size'], ['vendor_bill_upload', 'file_key', 'file_size'], ['expense', 'receipt_key', 'receipt_size']] as const) {
    const [t, k, n] = [sql.identifier(table), sql.identifier(key), sql.identifier(size)];
    const rows = (await db.execute(sql`select id, ${k} as key from ${t} where ${k} is not null and ${n} is null limit 5000`)).rows as Array<{ id: string; key: string }>;
    for (const r of rows) {
      const bytes = await stat(filePath(r.key)).then((x) => x.size, () => 0);
      await db.execute(sql`update ${t} set ${n} = ${bytes} where id = ${r.id}`);
    }
  }
}
