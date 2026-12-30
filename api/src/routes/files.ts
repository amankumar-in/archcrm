// Every file in the firm in one place (Drive's "all files", Houzz's Files & Photos): documents, quotation
// attachments, vendor bills, expense receipts, site-visit photos and project photos, each with the record it belongs
// to, so a file is found from Documents and opens back on its record. Plus a largest-first storage view.
import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { storageLimit, storageUsed } from '../lib/storage.js';
import { assertCan, requireMember } from '../lib/context.js';

type Source = 'document' | 'quote' | 'bill' | 'expense' | 'visit' | 'photo';
interface FileRow {
  id: string;
  source: Source;
  name: string;
  mime: string | null;
  size: number | null;
  at: string;
  record_id: string | null;
  record_label: string | null;
  owner_id: string | null;
}

async function allFiles(workspaceId: string, seeMoney: boolean) {
  const rows = (
    await db.execute(sql`
      select * from (
        select d.id, 'document' as source, coalesce(r.file_name, d.title) as name, r.mime_type as mime, r.size_bytes::bigint as size, r.created_at as at,
          coalesce(d.project_id, d.deal_id, d.lead_id) as record_id, d.title as record_label, d.current_revision::text as owner_id
        from document d join document_revision r on r.document_id = d.id and r.revision = d.current_revision
        where d.workspace_id = ${workspaceId} and d.deleted_at is null
        union all
        select a.id, 'quote', a.file_name, a.mime_type, a.size_bytes, a.created_at, q.id, case when q.number < 110000000 then 'Q-' || lpad(q.number::text, 4, '0') || ' ' else '' end || q.title, null
        from quotation_attachment a join quotation q on q.id = a.quotation_id where q.workspace_id = ${workspaceId}
        union all
        select v.id, 'visit', m.file_name, m.mime_type, m.size_bytes, m.created_at, v.id, 'SV-' || lpad(v.number::text, 4, '0') || ' ' || v.contact_name, m.id::text
        from site_media m join site_visit v on v.id = m.visit_id where v.workspace_id = ${workspaceId}
        union all
        select ph.id, 'photo', ph.file_name, ph.mime_type, ph.size_bytes, ph.created_at, p.id, p.name, null
        from project_photo ph join project p on p.id = ph.project_id where p.workspace_id = ${workspaceId}
        ${seeMoney ? sql`
        union all
        select b.id, 'bill', b.attachment_name, b.attachment_type, b.attachment_size, b.created_at, b.id, 'BILL-' || lpad(b.number::text, 4, '0') || ' ' || b.vendor_name, null
        from purchase_bill b where b.workspace_id = ${workspaceId} and b.attachment_key is not null
        union all
        select e.id, 'expense', e.receipt_name, e.receipt_type, e.receipt_size, e.created_at, e.id, 'EXP-' || lpad(e.number::text, 4, '0') || ' ' || e.description, null
        from expense e where e.workspace_id = ${workspaceId} and e.receipt_key is not null` : sql``}
      ) f order by at desc limit 1000`)
  ).rows as unknown as FileRow[];
  return rows.map((r) => {
    const link =
      r.source === 'document' ? `/app/documents/${r.id}` : r.source === 'quote' ? `/app/quotations/${r.record_id}` : r.source === 'visit' ? `/app/site-visits/${r.record_id}` : r.source === 'photo' ? `/app/projects/${r.record_id}/photos` : r.source === 'bill' ? `/app/purchase/bills/${r.id}` : `/app/purchase/expenses`;
    const url =
      r.source === 'document'
        ? `/api/documents/${r.id}/revisions/${r.owner_id}/file`
        : r.source === 'quote'
          ? `/api/quotations/${r.record_id}/attachments/${r.id}`
          : r.source === 'visit'
            ? `/api/media/${r.owner_id}`
            : r.source === 'photo'
              ? `/api/projects/${r.record_id}/photos/${r.id}`
              : r.source === 'bill'
                ? `/api/purchase-bills/${r.id}/attachment`
                : `/api/expenses/${r.id}/receipt`;
    return { id: `${r.source}:${r.id}`, source: r.source, name: r.name, mime: r.mime, size: r.size === null ? null : Number(r.size), at: new Date(r.at).toISOString(), recordLabel: r.record_label, link, url };
  });
}

export async function fileRoutes(app: FastifyInstance) {
  app.get('/api/files', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const q = z.object({ q: z.string().trim().max(100).optional(), source: z.enum(['document', 'quote', 'bill', 'expense', 'visit', 'photo']).optional() }).parse(request.query);
    let files = await allFiles(ctx.workspace.id, ctx.permissions.has('costs.view'));
    if (q.source) files = files.filter((f) => f.source === q.source);
    if (q.q) {
      const needle = q.q.toLowerCase();
      files = files.filter((f) => f.name.toLowerCase().includes(needle) || (f.recordLabel ?? '').toLowerCase().includes(needle));
    }
    return { files };
  });

  /** Storage used, by kind, with the largest files first (Drive's Storage view). */
  app.get('/api/files/storage', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'documents.view');
    const files = await allFiles(ctx.workspace.id, ctx.permissions.has('costs.view'));
    const sized = files.filter((f) => f.size !== null);
    const bySource = Object.entries(sized.reduce<Record<string, number>>((m, f) => ({ ...m, [f.source]: (m[f.source] ?? 0) + (f.size ?? 0) }), {})).map(([source, bytes]) => ({ source, bytes }));
    return { usedBytes: await storageUsed(ctx.workspace.id), limitBytes: storageLimit(ctx.workspace), totalBytes: sized.reduce((x, f) => x + (f.size ?? 0), 0), bySource, largest: [...sized].sort((a, b) => (b.size ?? 0) - (a.size ?? 0)).slice(0, 50) };
  });
}
