// What the client's and vendor's pages share: the firm's look, what it chose to leave off, and the lists on them.
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { and, asc, desc, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import { db } from '../db/client.js';
import { deal, document, lead, project, projectPhoto, projectStage, punchItem, punchShare, purchaseBill, purchaseBillPayment, purchaseOrder, quotation, vendorBillUpload, vendorUpdate, type PortalPart, type workspace } from '../db/schema/index.js';
import { filePath } from '../routes/media.js';
import { quoteNumber } from '../routes/quotations.js';
import { now } from './clock.js';
import { notFound } from './errors.js';
import { billFigures, vendorFigures } from './figures.js';

type Workspace = typeof workspace.$inferSelect;
const today = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);

export const portalTokenOk = (t: string) => /^[A-Za-z0-9_-]{20,40}$/.test(t);
export const shows = (w: Workspace, part: PortalPart) => !(w.portal.hide ?? []).includes(part);
/** The look of a page. The welcome line is for clients only. */
export const brand = (w: Workspace, vendor = false) => ({ hasLogo: Boolean(w.logoKey), accent: w.portal.accent ?? w.quoteAccent, welcome: vendor ? null : (w.portal.welcome ?? null) });

export function sendLogo(reply: FastifyReply, w: Workspace) {
  if (!w.logoKey) throw notFound('Logo');
  const full = filePath(w.logoKey);
  const ext = path.extname(full).slice(1);
  reply.header('Content-Type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
  reply.header('Cache-Control', 'private, max-age=300');
  return reply.send(createReadStream(full));
}

export const newToken = () => randomBytes(18).toString('base64url');

/** Quotations sent to this client whose link still works, newest first; only the latest version of each. */
export async function clientQuotes(w: Workspace, contactId: string) {
  if (!shows(w, 'quotes')) return [];
  const rows = await db
    .select({ number: quotation.number, version: quotation.version, title: quotation.title, status: quotation.status, quoteDate: quotation.quoteDate, validUntil: quotation.validUntil, total: quotation.total, token: quotation.shareToken })
    .from(quotation)
    .where(
      and(
        eq(quotation.workspaceId, w.id),
        or(eq(quotation.contactId, contactId), and(isNull(quotation.contactId), sql`exists (select 1 from deal d where d.id = "quotation"."deal_id" and d.contact_id = ${contactId})`)),
        inArray(quotation.status, ['sent', 'accepted', 'rejected']),
        sql`${quotation.shareToken} is not null`,
        or(isNull(quotation.shareExpiresOn), sql`${quotation.shareExpiresOn} >= ${today()}`),
      ),
    )
    .orderBy(desc(quotation.quoteDate), desc(quotation.createdAt), desc(quotation.version));
  const seen = new Set<number>();
  return rows.filter((r) => !seen.has(r.number) && seen.add(r.number)).map((r) => ({ ...r, number: quoteNumber(r.number, r.version, w.quotePrefix), total: Number(r.total) }));
}

/** Documents sent to the client whose link still works: for one project, or everything of a contact's. */
export async function clientDocuments(w: Workspace, of: { contactId?: string | null; projectId?: string }) {
  if (!shows(w, 'documents')) return [];
  // A file sent to someone else (a vendor, a consultant) stays off the client's page even when it is on their project.
  const theirs = (list: SQL | undefined) => and(list, or(isNull(document.contactId), of.contactId ? eq(document.contactId, of.contactId) : undefined));
  const mine = of.projectId
    ? theirs(eq(document.projectId, of.projectId))
    : or(
        eq(document.contactId, of.contactId!),
        theirs(
          or(
        inArray(document.projectId, db.select({ id: project.id }).from(project).where(eq(project.contactId, of.contactId!))),
        inArray(document.dealId, db.select({ id: deal.id }).from(deal).where(eq(deal.contactId, of.contactId!))),
        inArray(document.leadId, db.select({ id: lead.id }).from(lead).where(eq(lead.contactId, of.contactId!))),
          ),
        ),
      );
  const rows = await db
    .select()
    .from(document)
    .where(and(eq(document.workspaceId, w.id), mine, isNull(document.deletedAt), sql`${document.sharedRevision} is not null`, sql`${document.shareToken} is not null`, or(isNull(document.shareExpiresOn), sql`${document.shareExpiresOn} >= ${today()}`)))
    .orderBy(desc(document.sentAt))
    .limit(200);
  // The answer shown is the one for the revision on the link.
  return rows.map((d) => ({ title: d.title, category: d.category, sentAt: d.sentAt, revision: d.sharedRevision, status: d.clientResponseRevision === d.sharedRevision && d.status !== 'for_approval' ? d.status : 'for_approval', token: d.shareToken! }));
}

/** Site photos the team chose to show this client. */
export async function clientPhotos(w: Workspace, projectId: string) {
  if (!shows(w, 'photos')) return [];
  const rows = await db
    .select({ id: projectPhoto.id, kind: projectPhoto.kind, caption: projectPhoto.caption, room: projectPhoto.room, stage: projectStage.name, phase: projectPhoto.phase, takenAt: projectPhoto.createdAt })
    .from(projectPhoto)
    .leftJoin(projectStage, eq(projectStage.id, projectPhoto.stageId))
    .where(and(eq(projectPhoto.projectId, projectId), eq(projectPhoto.sharedWithClient, true)))
    .orderBy(desc(projectPhoto.createdAt))
    .limit(500);
  return rows;
}

/** Everything a vendor sees on their page: orders with how far along they are, bills, payments and snags to fix. */
export async function vendorPortal(w: Workspace, vendorId: string) {
  const orders = await db
    .select()
    .from(purchaseOrder)
    .where(and(eq(purchaseOrder.workspaceId, w.id), eq(purchaseOrder.vendorId, vendorId), inArray(purchaseOrder.status, ['sent', 'partly_received', 'received'])))
    .orderBy(desc(purchaseOrder.orderDate), desc(purchaseOrder.number))
    .limit(200);
  // Every order on the page opens on its own link, so make one where it is missing.
  for (const o of orders)
    if (!o.shareToken) {
      o.shareToken = newToken();
      await db.update(purchaseOrder).set({ shareToken: o.shareToken }).where(and(eq(purchaseOrder.id, o.id), isNull(purchaseOrder.shareToken)));
    }
  const ids = orders.map((o) => o.id);
  const [updates, uploads, bills, payments, snags, figs] = await Promise.all([
    ids.length ? db.selectDistinctOn([vendorUpdate.orderId], { orderId: vendorUpdate.orderId, percent: vendorUpdate.percent }).from(vendorUpdate).where(inArray(vendorUpdate.orderId, ids)).orderBy(vendorUpdate.orderId, desc(vendorUpdate.createdAt)) : [],
    ids.length ? db.select({ billNumber: vendorBillUpload.billNumber, billDate: vendorBillUpload.billDate, amount: vendorBillUpload.amount, status: vendorBillUpload.status, reason: vendorBillUpload.rejectReason }).from(vendorBillUpload).where(and(inArray(vendorBillUpload.orderId, ids), sql`${vendorBillUpload.status} <> 'recorded'`)).orderBy(desc(vendorBillUpload.createdAt)) : [],
    db.select({ id: purchaseBill.id, billNumber: purchaseBill.vendorBillNumber, billDate: purchaseBill.billDate, dueDate: purchaseBill.dueDate, status: purchaseBill.status, total: purchaseBill.total }).from(purchaseBill).where(and(eq(purchaseBill.workspaceId, w.id), eq(purchaseBill.vendorId, vendorId), sql`${purchaseBill.status} not in ('draft', 'void')`)).orderBy(desc(purchaseBill.billDate)).limit(200),
    db.select({ date: purchaseBillPayment.paidOn, amount: purchaseBillPayment.amount, tds: purchaseBillPayment.tds, reference: purchaseBillPayment.reference, billNumber: purchaseBill.vendorBillNumber }).from(purchaseBillPayment).innerJoin(purchaseBill, eq(purchaseBill.id, purchaseBillPayment.billId)).where(and(eq(purchaseBill.workspaceId, w.id), eq(purchaseBill.vendorId, vendorId))).orderBy(desc(purchaseBillPayment.paidOn)).limit(200),
    db
      .select({ token: punchShare.token, project: project.name, open: sql<number>`count(${punchItem.id})::int` })
      .from(punchShare)
      .innerJoin(project, eq(project.id, punchShare.projectId))
      .leftJoin(punchItem, and(eq(punchItem.projectId, punchShare.projectId), eq(punchItem.vendorId, punchShare.vendorId), sql`${punchItem.status} = 'open'`))
      .where(and(eq(punchShare.workspaceId, w.id), eq(punchShare.vendorId, vendorId)))
      .groupBy(punchShare.token, project.name)
      .orderBy(asc(project.name)),
    vendorFigures([vendorId]),
  ]);
  const due = await billFigures(bills.map((b) => b.id));
  return {
    owed: figs.get(vendorId)?.payables ?? 0,
    orders: orders.map((o) => ({ number: `PO-${String(o.number).padStart(4, '0')}`, orderDate: o.orderDate, expectedDate: o.vendorDeliveryDate ?? o.expectedDate, status: o.status, total: Number(o.total), acknowledged: Boolean(o.acknowledgedAt), declined: Boolean(o.declinedAt), percent: updates.find((u) => u.orderId === o.id)?.percent ?? null, token: o.shareToken })),
    uploads,
    bills: bills.map(({ id, ...b }) => ({ ...b, total: Number(b.total), balance: due.get(id)?.due ?? 0 })),
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount), tds: Number(p.tds) })),
    snags: snags.filter((s) => s.open > 0),
  };
}

/** Progress posted by the vendor on one order, newest first, with its photos. */
export async function vendorUpdates(orderId: string) {
  const rows = await db.select({ id: vendorUpdate.id, percent: vendorUpdate.percent, note: vendorUpdate.note, byName: vendorUpdate.byName, createdAt: vendorUpdate.createdAt }).from(vendorUpdate).where(eq(vendorUpdate.orderId, orderId)).orderBy(desc(vendorUpdate.createdAt));
  const photos = rows.length ? await db.select({ id: projectPhoto.id, updateId: projectPhoto.vendorUpdateId }).from(projectPhoto).where(inArray(projectPhoto.vendorUpdateId, rows.map((r) => r.id))).orderBy(asc(projectPhoto.createdAt)) : [];
  return rows.map((r) => ({ ...r, photos: photos.filter((p) => p.updateId === r.id).map((p) => p.id) }));
}
