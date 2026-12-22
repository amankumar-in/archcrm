// File storage against the plan's total (Google Drive's Storage): every revision and file counts, including the bin.
// Full storage stops new uploads; nothing is ever deleted for it.
import { sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import type { workspace } from '../db/schema/index.js';
import { HttpError } from './errors.js';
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
    )::float8 as n`)
  ).rows as Array<{ n: number }>;
  return Number(r?.n ?? 0);
}

export async function assertStorage(ws: Pick<typeof workspace.$inferSelect, 'id' | 'plan' | 'storageGb'>, adding: number) {
  const limit = storageLimit(ws);
  if ((await storageUsed(ws.id)) + adding > limit) throw new HttpError(413, 'storage_full', `Your organization's ${Math.round(limit / GB)} GB of file storage is full. Delete files you no longer need (Documents > Storage shows the largest) or move to a bigger plan.`);
}
