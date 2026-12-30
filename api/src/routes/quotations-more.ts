import { firmAt } from '../lib/branches.js';
// The rest of Zoho Books Quotes and PandaDoc for an interior firm: approvals (total or discount above the firm's limit),
// Send Email, Convert to Invoice, attachments, the activity log and comments, link controls, what happens on
// acceptance (retainer invoice, automatic invoice) and the firm's quote preferences.
import { approvesFor, askedFor } from '../lib/record-access.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import multipart from '@fastify/multipart';
import { and, asc, eq, isNotNull, lte, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import { db } from '../db/client.js';
import { invoice, quotation, quotationAttachment, quotationItem, quoteLibraryItem, workspace } from '../db/schema/index.js';
type Workspace = typeof workspace.$inferSelect;
import { env } from '../env.js';
import { now } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, forbidden, HttpError, notFound } from '../lib/errors.js';
import { emailEnabled, sendMail, simpleEmail } from '../lib/mail.js';
import { notify } from '../lib/notify.js';
import { assertNotBilled } from '../lib/already-billed.js';
import { invoiceLines } from '../lib/quote-lines.js';
import { paymentSteps } from '../modules/quote-math.js';
import { assertPlace, placeMissing, quotePlace } from '../lib/place-of-supply.js';
import { logPurchase, ownerIds, purchaseHistory } from '../lib/purchase-log.js';
import { gstOf, numberAndIssue, saveItems } from './invoices.js';
import { filePath } from './media.js';
import { applyStatus, sentToLead, quoteNumber } from './quotations.js';

type Quote = typeof quotation.$inferSelect;
const istToday = () => new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const label = (q: Quote, prefix = 'Q') => `${quoteNumber(q.number, q.version, prefix)} ${q.title}`;
const ATTACH_MAX = 10 * 1024 * 1024;
const attachTypes: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx', 'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'model/gltf-binary': 'glb' };

/** Why a quotation needs an owner's approval before it is sent, or null when it does not. */
export function approvalReason(w: Workspace, q: Quote) {
  const discountPct = q.subtotal > 0 ? (q.discountTotal / q.subtotal) * 100 : 0;
  if (w.quoteApprovalLimit !== null && q.total > w.quoteApprovalLimit) return `the total ${rupees(q.total)} is above the ${rupees(w.quoteApprovalLimit)} limit`;
  if (w.quoteMaxDiscount !== null && discountPct > Number(w.quoteMaxDiscount) + 0.005) return `the discount (${discountPct.toFixed(1)}%) is above the ${Number(w.quoteMaxDiscount)}% limit`;
  return null;
}

/** A quotation goes out only once the state its GST depends on is known. */
export const assertQuotePlace = async (w: Workspace, q: Quote) => assertPlace((await firmAt(w, q.branchId)).state, q.placeOfSupply, gstOf(q));

/**
 * A line from the designer's list that nobody has priced would be given away at ₹0: the quotation does not go to the
 * client until each has a rate. To include one free, a rate with a 100% discount says so on purpose.
 */
export async function assertPriced(quotationId: string) {
  const rows = await db
    .select({ section: quotationItem.section, description: quotationItem.description })
    .from(quotationItem)
    .where(and(eq(quotationItem.quotationId, quotationId), isNotNull(quotationItem.designLineId), lte(quotationItem.rate, 0)));
  if (!rows.length) return;
  const names = rows.slice(0, 5).map((r) => (r.section ? `${r.description} (${r.section})` : r.description));
  const more = rows.length > names.length ? ` and ${rows.length - names.length} more` : '';
  throw badRequest(`Give a rate before this goes to the client: ${names.join(', ')}${more}.`);
}

/** Hold a quotation for approval when the firm's rules say so (owners send straight away). Returns the held quote. */
export async function holdForApproval(ctx: WorkspaceContext, q: Quote) {
  if (q.approvedAt || ctx.role.key === OWNER_ROLE_KEY) return null;
  const why = approvalReason(ctx.workspace, q);
  if (!why) return null;
  const [held] = await db.update(quotation).set({ status: 'pending_approval', submittedBy: ctx.user.id }).where(eq(quotation.id, q.id)).returning();
  await logPurchase(ctx.workspace.id, 'quotation', q.id, `Submitted for approval: ${why}`, ctx.user.id);
  await notify(await askedFor(ctx, 'quotations.edit'), { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `asks you to approve ${q.clientName}’s quotation, ₹${q.total.toLocaleString('en-IN')}`, recordType: 'quotation', recordLabel: label(q, ctx.workspace.quotePrefix), link: `/app/quotations/${q.id}`, snippet: why });
  return held!;
}

/** Make the tax invoice for an accepted quotation (draft, or issued when asked and possible) and mark it Invoiced. */
async function makeInvoice(w: Workspace, q: Quote, userId: string | null, issue: boolean) {
  const [row] = await db.transaction(async (tx) => {
    await assertNotBilled(tx, w.id, { quote: q, quoteLabel: quoteNumber(q.number, q.version, w.quotePrefix) });
    return tx
    .insert(invoice)
    .values({ workspaceId: w.id, kind: 'tax', contactId: q.contactId, projectId: q.projectId, dealId: q.dealId, quotationId: q.id, clientName: q.clientName, clientAddress: q.clientAddress, siteAddress: q.siteAddress, clientGstin: q.clientGstin, clientPhone: q.clientPhone, clientEmail: q.clientEmail, placeOfSupply: await quotePlace(q), invoiceDate: istToday(), dueDate: addDays(istToday(), 15), notes: q.notes, terms: q.paymentTerms, createdBy: userId ?? q.createdBy })
    .returning();
  });
  await saveItems(row!, await invoiceLines(q), w);
  let inv = (await db.select().from(invoice).where(eq(invoice.id, row!.id)))[0]!;
  const at = await firmAt(w, inv.branchId);
  if (issue && (at.gstin || gstOf(inv) === 0) && !placeMissing(at.state, inv.placeOfSupply, gstOf(inv)) && (w.invoiceApprovalLimit === null || Number(inv.total) <= w.invoiceApprovalLimit)) inv = await numberAndIssue(w.id, inv);
  await db.update(quotation).set({ invoicedAt: now() }).where(eq(quotation.id, q.id));
  await logPurchase(w.id, 'quotation', q.id, `Converted to invoice ${inv.number ?? '(draft)'}`, userId);
  return inv;
}

/**
 * After the client (or the team) accepts: the retainer invoice for the agreed advance, and the automatic invoice.
 * When the advance is already in hand it is recorded on the booking, and the project's first invoice is settled by it,
 * so no retainer invoice is raised: one advance must never show as two invoices, one of them unpaid.
 */
export async function afterAccepted(w: Workspace, q: Quote, userId: string | null, advanceReceived = false) {
  await logPurchase(w.id, 'quotation', q.id, `Accepted${q.signedName ? ` by ${q.signedName}` : ''} for ${rupees(q.total)}`, userId);
  // One paper asks for money, never two. When the client agreed to pay an advance first, that is what is asked for; with no
  // advance, or once it is in, the organization's automatic invoice bills the whole quotation.
  // A new version of an accepted quotation does not ask for the advance again.
  const [asked] = await db.select({ id: invoice.id }).from(invoice).innerJoin(quotation, eq(quotation.id, invoice.quotationId)).where(and(eq(invoice.workspaceId, w.id), eq(quotation.number, q.number), eq(invoice.kind, 'retainer'), sql`${invoice.status} <> 'void'`)).limit(1);
  const share = Number(q.retainerPercent ?? 0);
  if (!advanceReceived && !asked && share > 0 && (share < 100 || w.quoteAutoInvoice === 'none')) {
    // The same rupees the payment schedule shows for its first step.
    const [first] = paymentSteps(q.paymentTerms, q.total);
    const amount = first && Math.abs(first.percent - share) < 0.005 ? first.amount : Math.round((q.total * share) / 100);
    const [ret] = await db
      .insert(invoice)
      .values({ workspaceId: w.id, kind: 'retainer', contactId: q.contactId, projectId: q.projectId, dealId: q.dealId, quotationId: q.id, clientName: q.clientName, clientAddress: q.clientAddress, siteAddress: q.siteAddress, clientPhone: q.clientPhone, clientEmail: q.clientEmail, placeOfSupply: await quotePlace(q), invoiceDate: istToday(), dueDate: addDays(istToday(), 7), createdBy: userId ?? q.createdBy })
      .returning();
    await saveItems(ret!, [{ description: `Advance: ${share}% of quotation ${quoteNumber(q.number, q.version, w.quotePrefix)}`, hsnSac: null, unit: 'lumpsum', quantity: 1, rate: amount, discountPercent: 0, gstRate: 0 }], w);
    // Someone in the team asked for it when they accepted, or the organization chose to issue on acceptance. Otherwise it
    // waits as a draft: a numbered invoice is never issued without a person deciding it.
    const issued = userId || w.quoteAutoInvoice === 'issue' ? await numberAndIssue(w.id, (await db.select().from(invoice).where(eq(invoice.id, ret!.id)))[0]!) : null;
    await logPurchase(w.id, 'quotation', q.id, `Advance invoice ${issued ? issued.number : '(draft)'} raised for ${rupees(amount)}`, userId);
    return;
  }
  if (asked && !advanceReceived) return;
  if (w.quoteAutoInvoice !== 'none') {
    try {
      await makeInvoice(w, q, userId, w.quoteAutoInvoice === 'issue');
    } catch (e) {
      // An earlier version is billed already: the acceptance stands, and that invoice is the one to change.
      if (!(e instanceof HttpError && e.code === 'already_billed')) throw e;
      await logPurchase(w.id, 'quotation', q.id, e.message, userId);
    }
  }
}

async function load(ctx: WorkspaceContext, id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw notFound('Quotation');
  const [q] = await db.select().from(quotation).where(and(eq(quotation.id, parsed.data), eq(quotation.workspaceId, ctx.workspace.id)));
  if (!q) throw notFound('Quotation');
  return q;
}

export async function quotationMoreRoutes(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: ATTACH_MAX, files: 1, fields: 2 } });

  /** An owner approves a held quotation (it can then be sent) or sends it back to draft with a reason. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/approval', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await load(ctx, request.params.id);
    if (!approvesFor(ctx, q.submittedBy, 'quotations.edit')) throw forbidden('This quotation is approved by the manager of the person who sent it, or an owner.');
    if (q.status !== 'pending_approval') throw badRequest('This quotation is not waiting for approval.');
    const body = z.object({ decision: z.enum(['approve', 'reject']), reason: z.string().trim().max(500).optional() }).parse(request.body);
    if (body.decision === 'reject' && !body.reason) throw badRequest('Say why, so the quotation can be changed.');
    const [row] = await db
      .update(quotation)
      .set(body.decision === 'approve' ? { status: 'approved', approvedAt: now(), approvedBy: ctx.user.id } : { status: 'draft' })
      .where(eq(quotation.id, q.id))
      .returning();
    await logPurchase(ctx.workspace.id, 'quotation', q.id, body.decision === 'approve' ? 'Approved: ready to send to the client' : `Sent back to draft: ${body.reason}`, ctx.user.id);
    await notify([q.submittedBy, q.createdBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: body.decision === 'approve' ? 'accepted' : 'rejected', action: `${body.decision === 'approve' ? 'approved' : 'sent back'} ${q.clientName}’s quotation, ₹${q.total.toLocaleString('en-IN')}`, recordType: 'quotation', recordLabel: label(q, ctx.workspace.quotePrefix), link: `/app/quotations/${q.id}`, snippet: body.reason ?? null });
    return { quotation: row };
  });

  /** Send Email (Zoho's Mails > Send Email): to the client and others, with the link to view and accept. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/email', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    if (!emailEnabled()) throw new HttpError(503, 'no_email', 'Email is not set up for ArchCRM yet. Share the quotation on WhatsApp instead.');
    const body = z.object({ to: z.array(z.email()).min(1).max(10), cc: z.array(z.email()).max(10).default([]), subject: z.string().trim().min(1).max(200), message: z.string().trim().min(1).max(5000) }).parse(request.body);
    let q = await load(ctx, request.params.id);
    if (q.status === 'pending_approval') throw badRequest('This quotation is waiting for an owner’s approval.');
    if (q.status === 'draft') {
      if (q.total <= 0) throw badRequest('Add items with rates before sending the quotation.');
      await assertQuotePlace(ctx.workspace, q);
      await assertPriced(q.id);
      if (await holdForApproval(ctx, q)) throw new HttpError(409, 'pending_approval', 'This quotation needs an owner’s approval before it goes to the client. It has been sent for approval.');
    }
    if (q.status === 'approved') await assertPriced(q.id);
    if (q.status === 'draft' || q.status === 'approved') q = await applyStatus(ctx.workspace, ctx.user.id, await sentToLead(ctx, q), 'sent', false);
    let token = q.shareToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(quotation).set({ shareToken: token, shareExpiresOn: q.shareExpiresOn ?? addDays(q.validUntil ?? istToday(), 90) }).where(eq(quotation.id, q.id));
    }
    const url = `${env.WEB_ORIGINS[0] ?? ''}/q/${token}`;
    const firm = ctx.workspace.legalName || ctx.workspace.name;
    const mail = simpleEmail({ greeting: `Hello ${q.clientName},`, body: body.message, action: 'View and accept the quotation', url, footer: firm });
    for (const to of [...body.to, ...body.cc]) await sendMail({ to, subject: body.subject, text: mail.text, html: mail.html });
    await logPurchase(ctx.workspace.id, 'quotation', q.id, `Emailed to ${body.to.join(', ')}${body.cc.length ? ` (cc ${body.cc.join(', ')})` : ''}`, ctx.user.id);
    return { ok: true };
  });

  /** Convert to Invoice: a tax invoice from the accepted quotation's lines, opened as a draft. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/invoice', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'invoices.create');
    const q = await load(ctx, request.params.id);
    if (q.status !== 'accepted' && q.status !== 'sent') throw badRequest('Send the quotation, or mark it accepted, before invoicing it.');
    if (q.total <= 0) throw badRequest('This quotation has no items with rates, so there is nothing to bill.');
    const inv = await makeInvoice(ctx.workspace, q, ctx.user.id, false);
    // A draft that asked for this quotation's advance and was never sent would ask for part of the same money again.
    const [unsent] = await db.delete(invoice).where(and(eq(invoice.workspaceId, ctx.workspace.id), eq(invoice.kind, 'retainer'), eq(invoice.status, 'draft'), eq(invoice.quotationId, q.id))).returning({ id: invoice.id });
    if (unsent) await logPurchase(ctx.workspace.id, 'quotation', q.id, 'Draft advance invoice removed: the whole quotation is billed', ctx.user.id);
    return { invoice: inv };
  });

  /** Turn off the client's link (Zoho's Disable All Active Links), or set when it stops working. */
  app.post<{ Params: { id: string } }>('/api/quotations/:id/link', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await load(ctx, request.params.id);
    const body = z.object({ disable: z.boolean().default(false), expiresOn: z.iso.date().nullish() }).parse(request.body);
    if (body.disable) {
      await db.update(quotation).set({ shareToken: null }).where(eq(quotation.id, q.id));
      await logPurchase(ctx.workspace.id, 'quotation', q.id, 'Client link turned off', ctx.user.id);
      return { ok: true };
    }
    await db.update(quotation).set({ shareExpiresOn: body.expiresOn ?? null }).where(eq(quotation.id, q.id));
    return { ok: true };
  });

  /** Activity (Zoho's Activity tab), internal comments, and, for people who see costs, each line's cost and margin. */
  app.get<{ Params: { id: string } }>('/api/quotations/:id/activity', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = await load(ctx, request.params.id);
    const [history, files, costs] = await Promise.all([
      purchaseHistory('quotation', q.id),
      db.select().from(quotationAttachment).where(eq(quotationAttachment.quotationId, q.id)).orderBy(asc(quotationAttachment.createdAt)),
      ctx.permissions.has('costs.view')
        ? db.select({ id: quotationItem.id, purchaseRate: quoteLibraryItem.purchaseRate }).from(quotationItem).leftJoin(quoteLibraryItem, eq(quoteLibraryItem.id, quotationItem.libraryItemId)).where(eq(quotationItem.quotationId, q.id))
        : Promise.resolve([]),
    ]);
    return { history, attachments: files.map(({ storageKey: _k, ...f }) => f), costs: costs.map((c) => ({ id: c.id, purchaseRate: c.purchaseRate === null ? null : Number(c.purchaseRate) })) };
  });

  app.post<{ Params: { id: string } }>('/api/quotations/:id/attachments', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await load(ctx, request.params.id);
    const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(quotationAttachment).where(eq(quotationAttachment.quotationId, q.id));
    if ((count?.n ?? 0) >= 5) throw badRequest('A quotation can have up to 5 files.');
    const file = await request.file();
    if (!file) throw badRequest('Choose a file.');
    const ext = attachTypes[file.mimetype] ?? (file.filename.toLowerCase().endsWith('.glb') ? 'glb' : null);
    if (!ext) {
      file.file.resume();
      throw badRequest('Attach a PDF, image, spreadsheet, Word file or 3D model (.glb).');
    }
    const key = path.join(ctx.workspace.id, 'quotes', `${randomUUID()}.${ext}`);
    const target = filePath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await pipeline(file.file, createWriteStream(target));
    const { size } = await stat(target);
    if (file.file.truncated || size > ATTACH_MAX) {
      await rm(target, { force: true });
      throw new HttpError(413, 'too_large', 'Files can be up to 10 MB each.');
    }
    const [row] = await db.insert(quotationAttachment).values({ quotationId: q.id, storageKey: key, fileName: file.filename.slice(0, 200) || `file.${ext}`, mimeType: file.mimetype, sizeBytes: size, createdBy: ctx.user.id }).returning();
    await logPurchase(ctx.workspace.id, 'quotation', q.id, `File attached: ${row!.fileName}`, ctx.user.id);
    return reply.code(201).send({ attachment: { ...row, storageKey: undefined } });
  });

  app.patch<{ Params: { id: string; fileId: string } }>('/api/quotations/:id/attachments/:fileId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await load(ctx, request.params.id);
    const { shared } = z.object({ shared: z.boolean() }).parse(request.body);
    await db.update(quotationAttachment).set({ shared }).where(and(eq(quotationAttachment.id, z.uuid().parse(request.params.fileId)), eq(quotationAttachment.quotationId, q.id)));
    return { ok: true };
  });

  app.delete<{ Params: { id: string; fileId: string } }>('/api/quotations/:id/attachments/:fileId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.edit');
    const q = await load(ctx, request.params.id);
    const [gone] = await db.delete(quotationAttachment).where(and(eq(quotationAttachment.id, z.uuid().parse(request.params.fileId)), eq(quotationAttachment.quotationId, q.id))).returning();
    if (gone) await rm(filePath(gone.storageKey), { force: true });
    return reply.code(204).send();
  });

  app.get<{ Params: { id: string; fileId: string } }>('/api/quotations/:id/attachments/:fileId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'quotations.view');
    const q = await load(ctx, request.params.id);
    const [f] = await db.select().from(quotationAttachment).where(and(eq(quotationAttachment.id, z.uuid().parse(request.params.fileId)), eq(quotationAttachment.quotationId, q.id)));
    if (!f) throw notFound('File');
    reply.header('Content-Type', f.mimeType);
    reply.header('Content-Disposition', `inline; filename="${f.fileName.replace(/"/g, '')}"`);
    return reply.send(createReadStream(filePath(f.storageKey)));
  });

  /** Quote preferences (Zoho's Settings > Quotes), owners only. */
  app.put('/api/quote-settings', async (request) => {
    const ctx = await requireMember(request);
    if (ctx.role.key !== OWNER_ROLE_KEY) throw forbidden('Only an owner can change quotation settings.');
    const body = z
      .object({
        quotePrefix: z.string().trim().min(1).max(8).regex(/^[A-Za-z0-9/-]+$/, 'Use letters, digits, - or /.'),
        quoteNextNumber: z.number().int().min(1).max(9_999_999).nullable(),
        quoteValidityDays: z.number().int().min(1).max(365),
        quoteClientAccept: z.boolean(),
        quoteEditAccepted: z.boolean(),
        quoteAutoInvoice: z.enum(['none', 'draft', 'issue']),
        quoteHideZero: z.boolean(),
        quoteTemplate: z.enum(['standard', 'compact', 'detailed']),
        quoteAccent: z.enum(['blue', 'teal', 'green', 'orange', 'red', 'gray']),
        quoteApprovalLimit: z.number().int().min(0).max(1_000_000_000).nullable(),
        quoteMaxDiscount: z.number().min(0).max(100).nullable(),
        defaultQuoteNotes: z.string().trim().max(4000).nullable(),
        defaultQuoteTerms: z.string().trim().max(4000).nullable(),
      })
      .parse(request.body);
    await db.update(workspace).set(body).where(eq(workspace.id, ctx.workspace.id));
    return body;
  });

}
