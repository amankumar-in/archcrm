// Project tools (Procore, Buildertrend): change orders, selections with allowances, punch list, RFIs,
// budget vs actual, Gantt links, and the client's project page where they approve and choose.
import { confirmations } from '../modules/confirmations.js';
import { rupees } from '../lib/purchase-log.js';
import { unbilledOn } from '../lib/unbilled.js';
import { extraMoney, projectMoney } from '../lib/client-money.js';
import { isJobQuote } from '../lib/already-billed.js';
import { randomBytes } from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { brand, clientDocuments, clientPhotos, shows } from '../lib/portal.js';
import { projectFigures, projectCosts } from '../lib/figures.js';
import {
  changeOrder,
  membership,
  project,
  projectBudgetLine,
  projectPhoto,
  projectReport,
  document,
  documentRevision,
  projectMilestone,
  projectPayment,
  projectSelection,
  projectSelectionOption,
  projectStage,
  punchItem,
  punchShare,
  contact,
  purchaseOrder,
  purchaseOrderItem,
  quotation,
  quoteWorkType,
  quotationItem,
  quoteLibraryItem,
  rfi,
  rfiResponse,
  task,
  taskCheckItem,
  siteMedia,
  siteRoom,
  siteRoomFeature,
  siteVisit,
  user,
  workspace,
  invoice,
} from '../db/schema/index.js';
import { jobFor } from '../modules/firm-kinds.js';
import { now } from '../lib/clock.js';
import { env } from '../env.js';
import { emailEnabled, sendMail, simpleEmail } from '../lib/mail.js';
import { rateLimit } from './public.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { notify } from '../lib/notify.js';
import { allGstRates } from '../modules/quote-math.js';
import { clientWarranty } from './warranty.js';
import { istToday, jobTemplates, linkStages, loadProject, planStages, projectNumber, scheduleFromTerms, stageTriggers, summarise, tagPastClient } from './projects.js';
import { boardStatuses, finishStageTasks } from './tasks.js';

const optText = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const optDate = z.iso.date().nullish().transform((v) => v || null);
const r2 = (n: number) => Math.round(n * 100) / 100;
const uuidOr404 = (id: string, what: string) => {
  const p = z.uuid().safeParse(id);
  if (!p.success) throw notFound(what);
  return p.data;
};

/** Default budget heads for Indian construction and interiors. */
export const costCodes = ['Civil', 'Masonry and plaster', 'Electrical', 'Plumbing', 'Flooring and tiling', 'Carpentry', 'False ceiling', 'Painting', 'Fabrication', 'Glass and aluminium', 'Hardware and fittings', 'Labour', 'Transport', 'Design fees', 'Other'] as const;

/** Budget head for a quotation line (Procore cost codes, Indian trades). The catalogue category decides first;
 *  only lines without one fall back to words in the line, with joinery checked before plumbing so "Blum fittings"
 *  on a kitchen never lands under Plumbing. */
export function costHeadFor(category: string | null | undefined, section: string | null | undefined, description = '') {
  const cat = (category ?? '').toLowerCase();
  const byCategory: Array<[RegExp, (typeof costCodes)[number]]> = [
    [/^services/, 'Design fees'],
    [/labour/, 'Labour'],
    [/structure|waterproof/, 'Civil'],
    [/masonry/, 'Masonry and plaster'],
    [/electrical/, 'Electrical'],
    [/plumbing/, 'Plumbing'],
    [/flooring/, 'Flooring and tiling'],
    [/painting/, 'Painting'],
    [/doors and windows/, 'Glass and aluminium'],
    [/interiors: ceiling/, 'False ceiling'],
    [/interiors: hardware/, 'Hardware and fittings'],
    [/interiors: (furniture|boards)/, 'Carpentry'],
  ];
  const hit = byCategory.find(([re]) => re.test(cat));
  if (hit) return hit[1];
  const text = `${description} ${section ?? ''}`.toLowerCase();
  const rules: Array<[RegExp, (typeof costCodes)[number]]> = [
    [/design fee|architect|structural design|approval drawing|3d view/, 'Design fees'],
    [/labour/, 'Labour'],
    [/kitchen|wardrobe|furniture|plywood|\bply\b|laminate|carpentry|tv unit|\bbed\b|shutter|vanity|cabinet|loft|study table|crockery/, 'Carpentry'],
    [/false ceiling|gypsum|\bcove\b|pop ceiling/, 'False ceiling'],
    [/paint|putty|emulsion|polish/, 'Painting'],
    [/hinge|drawer channel|tandem|handle|hardware/, 'Hardware and fittings'],
    [/electric|wiring|\bwire\b|switch|light|\bpoint\b|\bfan\b/, 'Electrical'],
    [/plumb|cpvc|upvc pipe|sanitary|\bwc\b|commode|bath fitting|cp fitting|basin|shower|diverter|geyser/, 'Plumbing'],
    [/floor|tile|granite|marble|countertop|skirting/, 'Flooring and tiling'],
    [/window|glass|aluminium|mirror/, 'Glass and aluminium'],
    [/\bdoor\b/, 'Carpentry'],
    [/brick|block|masonry|plaster/, 'Masonry and plaster'],
    [/cement|steel|tmt|sand|aggregate|concrete|waterproof|civil|foundation|demolition|debris/, 'Civil'],
  ];
  return rules.find(([re]) => re.test(text))?.[1] ?? 'Other';
}

async function nextNumber(table: typeof changeOrder | typeof punchItem | typeof rfi, projectId: string) {
  const [row] = await db.select({ n: sql<number>`coalesce(max(${table.number}), 0)::int` }).from(table).where(eq(table.projectId, projectId));
  return (row?.n ?? 0) + 1;
}

async function assertUser(ctx: WorkspaceContext, id: string | null | undefined) {
  if (!id) return;
  const [r] = await db.select({ id: membership.userId }).from(membership).where(and(eq(membership.userId, id), eq(membership.workspaceId, ctx.workspace.id)));
  if (!r) throw badRequest('Choose someone in your organization.');
}

/** Lines of the project's accepted quotation (linked to the project, or to its deal), with catalogue category and cost. */
async function acceptedLines(p: typeof project.$inferSelect) {
  const [q] = await db
    .select({ id: quotation.id })
    .from(quotation)
    .where(and(eq(quotation.workspaceId, p.workspaceId), eq(quotation.status, 'accepted'), or(eq(quotation.projectId, p.id), p.dealId ? eq(quotation.dealId, p.dealId) : undefined)))
    .orderBy(desc(quotation.version))
    .limit(1);
  if (!q) return [];
  const rows = await db
    .select({ i: quotationItem, category: quoteLibraryItem.category, purchaseRate: quoteLibraryItem.purchaseRate, vendorId: quoteLibraryItem.vendorId, vendorName: sql<string | null>`coalesce(${contact.company}, ${contact.name})` })
    .from(quotationItem)
    .leftJoin(quoteLibraryItem, eq(quoteLibraryItem.id, quotationItem.libraryItemId))
    .leftJoin(contact, eq(contact.id, quoteLibraryItem.vendorId))
    .where(eq(quotationItem.quotationId, q.id))
    .orderBy(asc(quotationItem.position));
  return rows.filter((r) => !r.i.optional || r.i.selected);
}

/** Everything on the project's tools tabs in one call. Money is hidden from roles without costs.view. */
async function toolsView(p: typeof project.$inferSelect, money: boolean) {
  const [cos, selections, options, punch, rfis, budget, orders, people] = await Promise.all([
    db.select().from(changeOrder).where(eq(changeOrder.projectId, p.id)).orderBy(desc(changeOrder.number)),
    db.select().from(projectSelection).where(eq(projectSelection.projectId, p.id)).orderBy(asc(projectSelection.position), asc(projectSelection.createdAt)),
    db
      .select({ o: projectSelectionOption })
      .from(projectSelectionOption)
      .innerJoin(projectSelection, eq(projectSelection.id, projectSelectionOption.selectionId))
      .where(eq(projectSelection.projectId, p.id))
      .orderBy(asc(projectSelectionOption.position)),
    db.select().from(punchItem).where(eq(punchItem.projectId, p.id)).orderBy(desc(punchItem.number)),
    db.select().from(rfi).where(eq(rfi.projectId, p.id)).orderBy(desc(rfi.number)),
    db.select().from(projectBudgetLine).where(eq(projectBudgetLine.projectId, p.id)).orderBy(asc(projectBudgetLine.position)),
    db
      .select({ id: purchaseOrder.id, number: purchaseOrder.number, costCode: purchaseOrder.costCode, status: purchaseOrder.status, total: purchaseOrder.total, taxable: sql<number>`(${purchaseOrder.subtotal} - ${purchaseOrder.discountTotal})::float` })
      .from(purchaseOrder)
      .where(and(eq(purchaseOrder.projectId, p.id), sql`${purchaseOrder.status} <> 'cancelled'`)),
    db.select({ id: user.id, name: user.name }).from(user).innerJoin(membership, eq(membership.userId, user.id)).where(eq(membership.workspaceId, p.workspaceId)),
  ]);  const vendorIds = [...new Set(punch.map((x) => x.vendorId).filter((x): x is string => Boolean(x)))];
  const vendorNames = new Map(vendorIds.length ? (await db.select({ id: contact.id, name: contact.name, company: contact.company }).from(contact).where(inArray(contact.id, vendorIds))).map((c) => [c.id, c.company ?? c.name] as const) : []);

  const nameOf = (id: string | null) => people.find((u) => u.id === id)?.name ?? null;
  // Spent = value received on site, from delivery quantities × PO rates (before GST).
  const spentRows = (
    await db.execute(sql`
      select o.cost_code as "costCode", coalesce(sum((l->>'quantity')::numeric * i.rate * (1 - i.discount_percent / 100)
        -- GST that cannot be claimed (the vendor has no GSTIN) is part of what it cost.
        * case when coalesce(o.vendor_gstin, '') <> '' or exists (select 1 from vendor_profile vp where vp.contact_id = o.vendor_id and vp.gst_treatment = 'registered') then 1 else 1 + i.gst_rate / 100 end), 0)::float as spent
      from purchase_receipt r join purchase_order o on o.id = r.order_id
      cross join lateral jsonb_array_elements(r.lines) l
      join purchase_order_item i on i.id = (l->>'itemId')::uuid
      where o.project_id = ${p.id} and o.status <> 'cancelled'
      group by o.cost_code`)
  ).rows as Array<{ costCode: string | null; spent: number }>;
  // Costs by head are the same rows as the project's cost list (bills without an order, expenses, labour and warehouse
  // stock beside the orders), so a head cannot look fine with money missing from it.
  const costs = money ? await projectCosts(p.id) : [];
  const headOf = (c: (typeof costs)[number]) => (c.kind === 'stock' ? costHeadFor(null, null, c.what) : (c.costCode ?? 'Other'));
  const byHead = (list: typeof costs) => list.reduce((m, c) => m.set(headOf(c), r2((m.get(headOf(c)) ?? 0) + c.amount)), new Map<string, number>());
  const total = byHead(costs);
  const direct = byHead(costs.filter((c) => c.kind !== 'order'));
  // What the client is paying for each head (the accepted quotation at selling price), for margin.
  const quotedByHead = new Map<string, number>();
  if (money) for (const l of await acceptedLines(p)) {
    const head = costHeadFor(l.category, l.i.section, l.i.description);
    quotedByHead.set(head, (quotedByHead.get(head) ?? 0) + Number(l.i.amount));
  }
  const heads = [...new Set([...budget.map((b) => b.costCode), ...orders.map((o) => o.costCode ?? 'Other'), ...total.keys()])];
  const budgetRows = heads.map((code) => {
    const line = budget.find((b) => b.costCode === code);
    const extra = direct.get(code) ?? 0;
    const committed = total.get(code) ?? 0;
    const spent = r2(spentRows.filter((r) => (r.costCode ?? 'Other') === code).reduce((s, r) => s + Number(r.spent), extra));
    const amount = line?.budget ?? 0;
    const quoted = r2(quotedByHead.get(code) ?? 0);
    const estimated = line?.estimated ?? false;
    return { id: line?.id ?? null, costCode: code, description: line?.description ?? null, budget: amount, estimated, committed, spent, remaining: r2(amount - committed), quoted, margin: quoted && !estimated && amount > 0 ? r2(quoted - amount) : null, position: line?.position ?? 999 };
  });
  const withGst = (c: typeof changeOrder.$inferSelect) => Math.round(c.amount * (1 + c.gstRate / 100));
  const approved = cos.filter((c) => c.status === 'approved').reduce((s, c) => s + withGst(c), 0);
  const hide = <T extends object>(rows: T[], keys: Array<keyof T>) => (money ? rows : rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, keys.includes(k as keyof T) ? null : v])) as T));
  // Trade tasks already made from the quotation ("Carpentry: <project>"), so the button to make them can go.
  const [trade] = await db.select({ n: sql<number>`count(*)::int` }).from(task).where(and(eq(task.projectId, p.id), sql`${task.title} like ${`%: ${p.name}`}`));
  return {
    costCodes,
    tradeTasksMade: (trade?.n ?? 0) > 0,
    changeOrders: hide(cos, ['amount']),
    changeSummary: money ? { approved: r2(approved), pending: r2(cos.filter((c) => c.status === 'sent').reduce((s, c) => s + withGst(c), 0)), revisedContract: p.contractValue === null ? null : r2(p.contractValue + approved), scheduleDays: cos.filter((c) => c.status === 'approved').reduce((s, c) => s + c.scheduleDays, 0) } : null,
    selections: selections.map((sel) => {
      const opts = options.filter((o) => o.o.selectionId === sel.id).map((o) => o.o);
      const chosen = opts.find((o) => o.id === sel.chosenOptionId);
      return { ...sel, allowance: money ? sel.allowance : null, overage: money && chosen ? r2(chosen.price - sel.allowance) : null, options: money ? opts : opts.map((o) => ({ ...o, price: null })) };
    }),
    punch: punch.map((x) => ({ ...x, assigneeName: nameOf(x.assigneeId), vendorName: vendorNames.get(x.vendorId ?? '') ?? null })),
    rfis: rfis.map((x) => ({ ...x, assigneeName: nameOf(x.assigneeId) })),
    budget: money ? budgetRows.sort((a, b) => a.position - b.position) : [],
    clientLink: Boolean(p.clientToken),
  };
}

/** The project's budget from its accepted quotation (replaces any budget it had). */
export async function budgetFromQuote(p: typeof project.$inferSelect, userId: string | null) {
  const lines = await acceptedLines(p);
  if (!lines.length) throw badRequest('This project has no accepted quotation yet.');
  // At cost only: the catalogue purchase rate times the quantity. A line without a purchase rate adds nothing (no made-up
  // margin), and its head is marked as an estimate so the team enters the budget or adds the rate. Design fees are the
  // firm's own work, not a purchase, so they have no budget line.
  const heads = new Map<string, { budget: number; missing: number; lines: number }>();
  for (const l of lines) {
    const head = costHeadFor(l.category, l.i.section, l.i.description);
    if (head === 'Design fees') continue;
    const h = heads.get(head) ?? { budget: 0, missing: 0, lines: 0 };
    h.lines += 1;
    if (l.purchaseRate) h.budget = r2(h.budget + Number(l.purchaseRate) * Number(l.i.quantity));
    else h.missing += 1;
    heads.set(head, h);
  }
  await db.transaction(async (tx) => {
    await tx.delete(projectBudgetLine).where(eq(projectBudgetLine.projectId, p.id));
    if (heads.size)
      await tx.insert(projectBudgetLine).values(
        [...heads.entries()].map(([costCode, h], position) => ({
          workspaceId: p.workspaceId,
          projectId: p.id,
          costCode,
          budget: Math.round(h.budget),
          estimated: h.missing > 0,
          description: h.missing ? (h.missing === h.lines ? 'No purchase rates in the catalogue: enter the budget' : `${h.missing} of ${h.lines} lines have no purchase rate: budget is incomplete`) : null,
          position,
          createdBy: userId,
        })),
      );
  });
  return { heads: heads.size };
}

/** Tasks per trade from the accepted quotation: one task for each cost head, listing its lines and rooms, linked to
 *  the matching stage and due when that stage ends. Tasks already there (same title) are skipped. */
export async function tasksFromQuote(p: typeof project.$inferSelect, userId: string | null) {
  const lines = await acceptedLines(p);
  if (!lines.length) throw badRequest('This project has no accepted quotation yet.');
  const groups = new Map<string, typeof lines>();
  for (const l of lines) {
    const head = costHeadFor(l.category, l.i.section, l.i.description);
    if (head === 'Design fees') continue;
    groups.set(head, [...(groups.get(head) ?? []), l]);
  }
  const [stages, existing, statuses] = await Promise.all([
    db.select().from(projectStage).where(eq(projectStage.projectId, p.id)),
    db.select({ title: task.title }).from(task).where(eq(task.projectId, p.id)),
    boardStatuses(p.workspaceId),
  ]);
  const column = statuses.find((st) => st.category === 'todo') ?? statuses[0]!;
  const words: Record<string, RegExp> = {
    Civil: /civil|structure|foundation/i,
    'Masonry and plaster': /masonry|plaster|civil/i,
    Electrical: /electric/i,
    Plumbing: /plumb/i,
    'Flooring and tiling': /floor|tile/i,
    Carpentry: /carpentry|modular|furniture|factory/i,
    'False ceiling': /ceiling/i,
    Painting: /paint|polish/i,
    'Glass and aluminium': /window|glass|install/i,
    'Hardware and fittings': /install|carpentry/i,
    Labour: /civil|site/i,
  };
  const titles = new Set(existing.map((e) => e.title));
  let created = 0;
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`tasks:${p.workspaceId}`}))`);
    const [max] = await tx.select({ n: sql<number>`coalesce(max(${task.number}), 0)::int` }).from(task).where(eq(task.workspaceId, p.workspaceId));
    const [pos] = await tx.select({ m: sql<number>`coalesce(max(${task.position}), 0)` }).from(task).where(and(eq(task.workspaceId, p.workspaceId), eq(task.statusId, column.id)));
    let n = max?.n ?? 0;
    let position = Number(pos?.m ?? 0);
    for (const [head, ls] of groups) {
      // Named as someone would say it; the project stands beside it, so it is not in the name. "Other" says what it is.
      const first = ls[0]!.i.description;
      const title = (head === 'Other' ? (ls.length > 1 ? `${first} and ${ls.length - 1} more` : first) : `${head} work`).slice(0, 200);
      // Ones made before were named "Carpentry: <project>".
      if (titles.has(title) || titles.has(`${head}: ${p.name}`)) continue;
      const stage = stages.find((st) => words[head]?.test(st.name));
      const rooms = [...new Set(ls.map((l) => l.i.section).filter(Boolean))];
      const [made] = await tx.insert(task).values({
        workspaceId: p.workspaceId,
        number: ++n,
        title,
        notes: ls.map((l) => `• ${l.i.section ? `${l.i.section}: ` : ''}${l.i.description} (${Number(l.i.quantity).toLocaleString('en-IN')} ${l.i.unit})`).join('\n'),
        location: rooms.join(', ') || null,
        statusId: column.id,
        status: 'open',
        position: ++position,
        projectId: p.id,
        dealId: p.dealId,
        leadId: p.leadId,
        stageId: stage?.id ?? null,
        // Due on the stage's last day, with no made-up time of day (midnight IST, shown as a date).
        dueAt: stage?.plannedEnd ? new Date(`${stage.plannedEnd}T18:29:00Z`) : null,
        assignedTo: p.supervisorId ?? p.managerId ?? null,
        createdBy: userId,
      }).returning({ id: task.id });
      // The checklist is the quoted lines this trade has to deliver.
      await tx.insert(taskCheckItem).values(ls.slice(0, 50).map((l, position) => ({ taskId: made!.id, position, text: `${l.i.section ? `${l.i.section}: ` : ''}${l.i.description} (${Number(l.i.quantity).toLocaleString('en-IN')} ${l.i.unit})`.slice(0, 300) })));
      created += 1;
    }
  });
  return { created };
}

/** Set a project up from its accepted quotation, whichever way it was started: link the quotation, add the job's
 *  stages if it has none, take the payment plan from the quotation's terms, fill the budget and make trade tasks.
 *  Each part is skipped when it is already there, so it is safe to run again (and it repairs older projects). */
export async function setupFromQuote(p: typeof project.$inferSelect, userId: string | null, quotationId?: string, withStages = true) {
  const done: string[] = [];
  if (quotationId) {
    const r = await db.update(quotation).set({ projectId: p.id }).where(and(eq(quotation.id, quotationId), eq(quotation.workspaceId, p.workspaceId), isNull(quotation.projectId))).returning({ id: quotation.id, total: quotation.total });
    if (r[0]) {
      await db.update(invoice).set({ projectId: p.id }).where(and(eq(invoice.workspaceId, p.workspaceId), isNull(invoice.projectId), eq(invoice.quotationId, quotationId)));
      await db.execute(sql`update customer_advance a set project_id = ${p.id} from invoice i where i.id = a.retainer_id and i.project_id = ${p.id} and a.project_id is null`);
    }
    if (r[0] && !p.contractValue) await db.update(project).set({ contractValue: Math.round(r[0].total) }).where(eq(project.id, p.id));
  }
  const [q] = await db
    .select()
    .from(quotation)
    .where(and(eq(quotation.workspaceId, p.workspaceId), eq(quotation.status, 'accepted'), or(eq(quotation.projectId, p.id), p.dealId ? eq(quotation.dealId, p.dealId) : undefined)))
    .orderBy(desc(quotation.version))
    .limit(1);
  // The state someone gave because the address does not say it goes with the job.
  if (q?.placeChosen && q.placeOfSupply && !p.placeOfSupply && (await isJobQuote(q, p))) await db.update(project).set({ placeOfSupply: q.placeOfSupply }).where(eq(project.id, p.id));
  let stages = await db.select().from(projectStage).where(eq(projectStage.projectId, p.id)).orderBy(asc(projectStage.position));
  // A job started without a known type ('custom') takes the template its quotation's work type points to.
  let jobType = p.jobType;
  if (withStages && !jobTemplates[jobType]) {
    const [wt] = q?.workTypeId ? await db.select({ name: quoteWorkType.name }).from(quoteWorkType).where(eq(quoteWorkType.id, q.workTypeId)) : [];
    const [firm] = await db.select({ type: workspace.firmType }).from(workspace).where(eq(workspace.id, p.workspaceId));
    const name = `${wt?.name ?? ''} ${q?.title ?? ''}`;
    jobType = /kitchen|wardrobe|modular/i.test(name) ? 'modular' : /renovat/i.test(name) ? 'renovation' : /architect/i.test(name) ? 'architecture' : /construct/i.test(name) ? 'construction' : /interior/i.test(name) ? 'full_home' : jobFor(firm?.type, null);
    await db.update(project).set({ jobType }).where(eq(project.id, p.id));
  }
  if (withStages && !stages.length) {
    const tpl = jobTemplates[jobType]!;
    const from = p.startDate ?? new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
    const rows = planStages(tpl.stages, from, p.targetDate).map((st) => ({ ...st, projectId: p.id }));
    stages = await db.insert(projectStage).values(rows).returning();
    await linkStages(db, stages);
    if (!p.targetDate) await db.update(project).set({ targetDate: rows[rows.length - 1]!.plannedEnd }).where(eq(project.id, p.id));
    done.push('stages');
  }
  const [hasMilestone] = await db.select({ id: projectMilestone.id }).from(projectMilestone).where(eq(projectMilestone.projectId, p.id)).limit(1);
  if (withStages && !hasMilestone) {
    const tpl = jobTemplates[jobType]!;
    const plan = stageTriggers(scheduleFromTerms(q?.paymentTerms ?? null), stages.map((st) => st.name)) ?? tpl.milestones;
    await db.insert(projectMilestone).values(plan.map((m, position) => ({ projectId: p.id, label: m.label, percent: m.percent, stageId: m.stage === null ? null : (stages[m.stage]?.id ?? null), position })));
    done.push('payment schedule');
  }
  const lines = await acceptedLines(p);
  if (lines.length) {
    const [hasBudget] = await db.select({ id: projectBudgetLine.id }).from(projectBudgetLine).where(eq(projectBudgetLine.projectId, p.id)).limit(1);
    if (!hasBudget) {
      await budgetFromQuote(p, userId);
      done.push('budget');
    }
    const { created } = await tasksFromQuote(p, userId);
    if (created) done.push('tasks');
  }
  return { done, quotationId: q?.id ?? null };
}

/** Make a reply the RFI's official answer. */
async function setRfiAnswer(item: typeof rfi.$inferSelect, body: string, by: string, responseId: string) {
  await db.update(rfiResponse).set({ official: false }).where(eq(rfiResponse.rfiId, item.id));
  await db.update(rfiResponse).set({ official: true }).where(eq(rfiResponse.id, responseId));
  await db.update(rfi).set({ answer: body, answeredAt: now(), answeredBy: by, status: item.status === 'closed' ? 'closed' : 'answered' }).where(eq(rfi.id, item.id));
}

export async function projectToolRoutes(app: FastifyInstance) {
  app.get<{ Params: { id: string } }>('/api/projects/:id/tools', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    return toolsView(p, ctx.permissions.has('costs.view'));
  });

  // ---------- Change orders ----------
  const coBody = z.object({
    title: z.string().trim().min(1, 'Enter a title.').max(160),
    description: optText(4000),
    reason: z.enum(['client_request', 'site_condition', 'design_change', 'selection_overage', 'other']).default('client_request'),
    amount: z.number().min(-1_000_000_000).max(1_000_000_000),
    gstRate: z.number().refine((v) => (allGstRates as readonly number[]).includes(v), 'Choose a valid GST rate.').default(18),
    scheduleDays: z.number().int().min(-365).max(365).default(0),
  });
  const loadCo = async (ctx: WorkspaceContext, p: typeof project.$inferSelect, id: string) => {
    const [row] = await db.select().from(changeOrder).where(and(eq(changeOrder.id, uuidOr404(id, 'Change order')), eq(changeOrder.projectId, p.id)));
    if (!row) throw notFound('Change order');
    return row;
  };
  app.post<{ Params: { id: string } }>('/api/projects/:id/change-orders', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertCan(ctx, 'costs.view');
    const p = await loadProject(ctx, request.params.id);
    const body = coBody.parse(request.body);
    const [row] = await db.insert(changeOrder).values({ ...body, workspaceId: ctx.workspace.id, projectId: p.id, number: await nextNumber(changeOrder, p.id), createdBy: ctx.user.id }).returning();
    return reply.code(201).send({ changeOrder: row });
  });
  app.patch<{ Params: { id: string; coId: string } }>('/api/projects/:id/change-orders/:coId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertCan(ctx, 'costs.view');
    const p = await loadProject(ctx, request.params.id);
    const co = await loadCo(ctx, p, request.params.coId);
    if (co.status !== 'draft') throw badRequest('Only a draft change order can be changed.');
    const [row] = await db.update(changeOrder).set(coBody.parse(request.body)).where(eq(changeOrder.id, co.id)).returning();
    return { changeOrder: row };
  });
  app.post<{ Params: { id: string; coId: string } }>('/api/projects/:id/change-orders/:coId/status', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertCan(ctx, 'costs.view');
    const p = await loadProject(ctx, request.params.id);
    const co = await loadCo(ctx, p, request.params.coId);
    const { status, note } = z.object({ status: z.enum(['draft', 'sent', 'approved', 'declined']), note: optText(1000) }).parse(request.body);
    const allowed: Record<string, string[]> = { draft: ['sent', 'approved'], sent: ['approved', 'declined', 'draft'], approved: [], declined: ['draft'] };
    if (!allowed[co.status]?.includes(status)) throw badRequest(`A ${co.status} change order cannot be marked ${status}.`);
    const [row] = await db
      .update(changeOrder)
      .set({ status, ...(status === 'sent' ? { sentAt: now() } : {}), ...(status === 'approved' || status === 'declined' ? { decidedAt: now(), decidedBy: ctx.user.name, decisionNote: note } : {}) })
      .where(eq(changeOrder.id, co.id))
      .returning();
    return { changeOrder: row };
  });
  app.delete<{ Params: { id: string; coId: string } }>('/api/projects/:id/change-orders/:coId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.delete');
    const p = await loadProject(ctx, request.params.id);
    const co = await loadCo(ctx, p, request.params.coId);
    if (co.status === 'approved') throw badRequest('An approved change order is part of the contract and cannot be deleted.');
    await db.delete(changeOrder).where(eq(changeOrder.id, co.id));
    return reply.code(204).send();
  });

  // ---------- Selections ----------
  const optionBody = z.object({ id: z.uuid().optional(), name: z.string().trim().min(1, 'Name the option.').max(160), brand: optText(120), description: optText(1000), price: z.number().min(0).max(1_000_000_000).default(0), libraryItemId: z.uuid().nullish().transform((v) => v || null) });
  const selectionBody = z.object({
    title: z.string().trim().min(1, 'Enter what the client is choosing.').max(160),
    room: optText(80),
    category: optText(80),
    allowance: z.number().min(0).max(1_000_000_000).default(0),
    dueDate: optDate,
    notes: optText(2000),
    options: z.array(optionBody).max(12).default([]),
  });
  const loadSelection = async (p: typeof project.$inferSelect, id: string) => {
    const [row] = await db.select().from(projectSelection).where(and(eq(projectSelection.id, uuidOr404(id, 'Selection')), eq(projectSelection.projectId, p.id)));
    if (!row) throw notFound('Selection');
    return row;
  };
  const saveOptions = async (selectionId: string, ws: string, options: z.infer<typeof optionBody>[]) => {
    const ids = options.map((o) => o.libraryItemId).filter((x): x is string => Boolean(x));
    if (ids.length) {
      const found = await db.select({ id: quoteLibraryItem.id }).from(quoteLibraryItem).where(and(eq(quoteLibraryItem.workspaceId, ws), inArray(quoteLibraryItem.id, ids)));
      if (found.length !== new Set(ids).size) throw badRequest('A catalogue item in the options does not exist.');
    }
    const existing = await db.select({ id: projectSelectionOption.id }).from(projectSelectionOption).where(eq(projectSelectionOption.selectionId, selectionId));
    const keep = new Set(options.map((o) => o.id).filter(Boolean));
    const drop = existing.filter((e) => !keep.has(e.id)).map((e) => e.id);
    if (drop.length) await db.delete(projectSelectionOption).where(inArray(projectSelectionOption.id, drop));
    for (const [position, { id, ...o }] of options.entries()) {
      if (id && existing.some((e) => e.id === id)) await db.update(projectSelectionOption).set({ ...o, position }).where(eq(projectSelectionOption.id, id));
      else await db.insert(projectSelectionOption).values({ ...o, position, selectionId });
    }
  };
  app.post<{ Params: { id: string } }>('/api/projects/:id/selections', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const { options, ...body } = selectionBody.parse(request.body);
    const [max] = await db.select({ n: sql<number>`coalesce(max(${projectSelection.position}), -1)::int` }).from(projectSelection).where(eq(projectSelection.projectId, p.id));
    const [row] = await db.insert(projectSelection).values({ ...body, workspaceId: ctx.workspace.id, projectId: p.id, position: (max?.n ?? -1) + 1, createdBy: ctx.user.id }).returning();
    await saveOptions(row!.id, ctx.workspace.id, options);
    return reply.code(201).send({ selection: row });
  });
  app.put<{ Params: { id: string; selId: string } }>('/api/projects/:id/selections/:selId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const sel = await loadSelection(p, request.params.selId);
    const { options, ...body } = selectionBody.parse(request.body);
    const [row] = await db.update(projectSelection).set(body).where(eq(projectSelection.id, sel.id)).returning();
    await saveOptions(sel.id, ctx.workspace.id, options);
    return { selection: row };
  });
  /** Record the client's choice (the team on their behalf). An overage over the allowance can become a change order. */
  app.post<{ Params: { id: string; selId: string } }>('/api/projects/:id/selections/:selId/choose', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const sel = await loadSelection(p, request.params.selId);
    const { optionId, approve } = z.object({ optionId: z.uuid().nullable(), approve: z.boolean().default(false) }).parse(request.body);
    if (optionId) {
      const [o] = await db.select().from(projectSelectionOption).where(and(eq(projectSelectionOption.id, optionId), eq(projectSelectionOption.selectionId, sel.id)));
      if (!o) throw badRequest('That option is not part of this selection.');
    }
    const [row] = await db
      .update(projectSelection)
      .set(optionId ? { chosenOptionId: optionId, status: approve ? 'approved' : 'chosen', chosenAt: now(), chosenBy: ctx.user.name, confirmationText: null } : { chosenOptionId: null, status: 'open', chosenAt: null, chosenBy: null })
      .where(eq(projectSelection.id, sel.id))
      .returning();
    return { selection: row };
  });
  /** Turn a selection's overage into a draft change order. */
  app.post<{ Params: { id: string; selId: string } }>('/api/projects/:id/selections/:selId/change-order', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertCan(ctx, 'costs.view');
    const p = await loadProject(ctx, request.params.id);
    const sel = await loadSelection(p, request.params.selId);
    const [o] = sel.chosenOptionId ? await db.select().from(projectSelectionOption).where(eq(projectSelectionOption.id, sel.chosenOptionId)) : [];
    if (!o) throw badRequest('The client has not chosen an option yet.');
    const overage = r2(o.price - sel.allowance);
    if (overage === 0) throw badRequest('The chosen option is within the allowance.');
    const [row] = await db
      .insert(changeOrder)
      .values({
        workspaceId: ctx.workspace.id,
        projectId: p.id,
        number: await nextNumber(changeOrder, p.id),
        title: `${sel.title}: ${o.name}${o.brand ? `, ${o.brand}` : ''}`,
        description: `Allowance ₹${sel.allowance.toLocaleString('en-IN')}, chosen ₹${o.price.toLocaleString('en-IN')}.`,
        reason: 'selection_overage',
        amount: overage,
        selectionId: sel.id,
        createdBy: ctx.user.id,
      })
      .returning();
    return reply.code(201).send({ changeOrder: row });
  });
  app.delete<{ Params: { id: string; selId: string } }>('/api/projects/:id/selections/:selId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.delete');
    const p = await loadProject(ctx, request.params.id);
    const sel = await loadSelection(p, request.params.selId);
    await db.delete(projectSelection).where(eq(projectSelection.id, sel.id));
    return reply.code(204).send();
  });

  // ---------- Punch list ----------
  const punchBody = z.object({
    title: z.string().trim().min(1, 'Describe what needs fixing.').max(200),
    description: optText(2000),
    location: optText(80),
    trade: optText(60),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
    assigneeId: optText(64),
    dueDate: optDate,
    vendorId: z.uuid().nullish(),
    photoId: z.uuid().nullish(),
    fixPhotoId: z.uuid().nullish(),
  });
  /** The contractor must be the firm's contact and the photos this project's. */
  const checkPunchRefs = async (ctx: WorkspaceContext, p: typeof project.$inferSelect, b: { vendorId?: string | null; photoId?: string | null; fixPhotoId?: string | null }) => {
    if (b.vendorId) {
      const [c] = await db.select({ id: contact.id }).from(contact).where(and(eq(contact.id, b.vendorId), eq(contact.workspaceId, ctx.workspace.id)));
      if (!c) throw badRequest('That contractor is not in your contacts.');
    }
    for (const id of [b.photoId, b.fixPhotoId]) {
      if (!id) continue;
      const [ph] = await db.select({ id: projectPhoto.id }).from(projectPhoto).where(and(eq(projectPhoto.id, id), eq(projectPhoto.projectId, p.id)));
      if (!ph) throw badRequest('That photo is not on this project.');
    }
  };
  const loadPunch = async (p: typeof project.$inferSelect, id: string) => {
    const [row] = await db.select().from(punchItem).where(and(eq(punchItem.id, uuidOr404(id, 'Snag')), eq(punchItem.projectId, p.id)));
    if (!row) throw notFound('Snag');
    return row;
  };
  app.post<{ Params: { id: string } }>('/api/projects/:id/punch', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const body = punchBody.parse(request.body);
    await assertUser(ctx, body.assigneeId);
    await checkPunchRefs(ctx, p, body);
    const [row] = await db.insert(punchItem).values({ ...body, workspaceId: ctx.workspace.id, projectId: p.id, number: await nextNumber(punchItem, p.id), createdBy: ctx.user.id }).returning();
    if (body.assigneeId) await notify([body.assigneeId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `assigned you a snag at ${p.name}`, recordType: 'project', recordLabel: `${projectNumber(p.number)} ${p.name}`, link: `/app/projects/${p.id}?tab=punch`, snippet: body.title });
    return reply.code(201).send({ item: row });
  });
  app.patch<{ Params: { id: string; itemId: string } }>('/api/projects/:id/punch/:itemId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const item = await loadPunch(p, request.params.itemId);
    const body = punchBody.partial().extend({ status: z.enum(['open', 'ready_for_review', 'closed']).optional() }).parse(request.body);
    await assertUser(ctx, body.assigneeId);
    await checkPunchRefs(ctx, p, body);
    const closing = body.status === 'closed' && item.status !== 'closed';
    const [row] = await db
      .update(punchItem)
      .set({ ...body, ...(closing ? { closedAt: now(), closedBy: ctx.user.id } : body.status && body.status !== 'closed' ? { closedAt: null, closedBy: null } : {}) })
      .where(eq(punchItem.id, item.id))
      .returning();
    return { item: row };
  });
  app.delete<{ Params: { id: string; itemId: string } }>('/api/projects/:id/punch/:itemId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.delete');
    const p = await loadProject(ctx, request.params.id);
    const item = await loadPunch(p, request.params.itemId);
    await db.delete(punchItem).where(eq(punchItem.id, item.id));
    return reply.code(204).send();
  });

  /** A contractor's link to their snags on this project: they mark each fixed with a photo, without signing in. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/punch/share', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const { vendorId } = z.object({ vendorId: z.uuid() }).parse(request.body);
    const [c] = await db.select().from(contact).where(and(eq(contact.id, vendorId), eq(contact.workspaceId, ctx.workspace.id)));
    if (!c) throw badRequest('That contractor is not in your contacts.');
    const [existing] = await db.select().from(punchShare).where(and(eq(punchShare.projectId, p.id), eq(punchShare.vendorId, c.id)));
    const token = existing?.token ?? randomBytes(18).toString('base64url');
    if (!existing) await db.insert(punchShare).values({ workspaceId: ctx.workspace.id, projectId: p.id, vendorId: c.id, token });
    return { link: `/snags/${token}`, phone: c.phone, name: c.company ?? c.name };
  });

  // ---------- RFIs ----------
  const rfiBody = z.object({
    subject: z.string().trim().min(1, 'Enter a subject.').max(200),
    question: z.string().trim().min(1, 'Write the question.').max(4000),
    assigneeId: optText(64),
    askedTo: optText(120),
    dueDate: optDate,
    costImpact: z.enum(['none', 'yes', 'unknown']).default('unknown'),
    scheduleImpact: z.enum(['none', 'yes', 'unknown']).default('unknown'),
    drawingRef: optText(120),
  });
  const loadRfi = async (p: typeof project.$inferSelect, id: string) => {
    const [row] = await db.select().from(rfi).where(and(eq(rfi.id, uuidOr404(id, 'RFI')), eq(rfi.projectId, p.id)));
    if (!row) throw notFound('RFI');
    return row;
  };
  app.post<{ Params: { id: string } }>('/api/projects/:id/rfis', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const body = rfiBody.parse(request.body);
    await assertUser(ctx, body.assigneeId);
    const [row] = await db.insert(rfi).values({ ...body, workspaceId: ctx.workspace.id, projectId: p.id, number: await nextNumber(rfi, p.id), createdBy: ctx.user.id }).returning();
    if (body.assigneeId) await notify([body.assigneeId], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'assigned', action: `asked you an RFI on ${p.name}`, recordType: 'project', recordLabel: `${projectNumber(p.number)} ${p.name}`, link: `/app/projects/${p.id}?tab=rfis`, snippet: body.subject });
    return reply.code(201).send({ rfi: row });
  });
  app.patch<{ Params: { id: string; rfiId: string } }>('/api/projects/:id/rfis/:rfiId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const item = await loadRfi(p, request.params.rfiId);
    const body = rfiBody.partial().extend({ status: z.enum(['open', 'answered', 'closed']).optional(), answer: optText(4000) }).parse(request.body);
    await assertUser(ctx, body.assigneeId);
    const answering = body.answer && !item.answer;
    const [row] = await db
      .update(rfi)
      .set({ ...body, ...(answering ? { answeredAt: now(), answeredBy: ctx.user.name, status: body.status ?? 'answered' } : {}) })
      .where(eq(rfi.id, item.id))
      .returning();
    if (answering && item.createdBy) await notify([item.createdBy], { workspaceId: ctx.workspace.id, actorId: ctx.user.id, kind: 'comment', action: `answered your RFI on ${p.name}`, recordType: 'project', recordLabel: `${projectNumber(p.number)} ${p.name}`, link: `/app/projects/${p.id}?tab=rfis`, snippet: item.subject });
    return { rfi: row };
  });
  app.get<{ Params: { id: string; rfiId: string } }>('/api/projects/:id/rfis/:rfiId/responses', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    const item = await loadRfi(p, request.params.rfiId);
    const responses = await db.select().from(rfiResponse).where(eq(rfiResponse.rfiId, item.id)).orderBy(asc(rfiResponse.createdAt));
    return { responses, link: item.shareToken ? `/rfi/${item.shareToken}` : null, askedToEmail: item.askedToEmail, sentAt: item.sentAt };
  });

  /** A reply from the team; marked official, it becomes the RFI's answer. */
  app.post<{ Params: { id: string; rfiId: string } }>('/api/projects/:id/rfis/:rfiId/responses', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const item = await loadRfi(p, request.params.rfiId);
    const body = z.object({ body: z.string().trim().min(1, 'Write the reply.').max(4000), official: z.boolean().default(false) }).parse(request.body);
    const [row] = await db.insert(rfiResponse).values({ rfiId: item.id, body: body.body, authorName: ctx.user.name, userId: ctx.user.id, official: body.official }).returning();
    if (body.official) await setRfiAnswer(item, body.body, ctx.user.name, row!.id);
    return reply.code(201).send({ response: row });
  });

  /** Mark a reply (often the consultant's) as the official answer. */
  app.post<{ Params: { id: string; rfiId: string; responseId: string } }>('/api/projects/:id/rfis/:rfiId/responses/:responseId/official', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const item = await loadRfi(p, request.params.rfiId);
    const [r] = await db.select().from(rfiResponse).where(and(eq(rfiResponse.id, uuidOr404(request.params.responseId, 'Reply')), eq(rfiResponse.rfiId, item.id)));
    if (!r) throw notFound('Reply');
    await setRfiAnswer(item, r.body, r.authorName, r.id);
    return { ok: true };
  });

  /** Send the RFI to someone outside the firm (structural or MEP consultant, the client): they answer on a link. */
  app.post<{ Params: { id: string; rfiId: string } }>('/api/projects/:id/rfis/:rfiId/send', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const item = await loadRfi(p, request.params.rfiId);
    const body = z.object({ email: z.email('Enter a valid e-mail.'), name: optText(120) }).parse(request.body);
    const token = item.shareToken ?? randomBytes(18).toString('base64url');
    const firm = ctx.workspace.legalName || ctx.workspace.name;
    const url = `${env.WEB_ORIGINS[0] ?? ''}/rfi/${token}`;
    const mail = simpleEmail({
      greeting: `Dear ${body.name || item.askedTo || 'Sir/Madam'},`,
      body: `${firm} has a question on ${p.name}: ${item.subject}.${item.dueDate ? ` We need the answer by ${item.dueDate}.` : ''} Please read it and answer on the link below. No sign-in is needed.`,
      action: 'Read and answer',
      url,
      footer: firm,
    });
    if (emailEnabled()) await sendMail({ to: body.email, subject: `RFI-${item.number}: ${item.subject} (${p.name})`, text: mail.text, html: mail.html, fromName: firm, replyTo: { address: ctx.user.email, name: ctx.user.name } });
    await db.update(rfi).set({ shareToken: token, askedToEmail: body.email, askedTo: item.askedTo ?? body.name ?? null, sentAt: now() }).where(eq(rfi.id, item.id));
    return { link: `/rfi/${token}`, emailed: emailEnabled() };
  });

  app.delete<{ Params: { id: string; rfiId: string } }>('/api/projects/:id/rfis/:rfiId', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.delete');
    const p = await loadProject(ctx, request.params.id);
    const item = await loadRfi(p, request.params.rfiId);
    await db.delete(rfi).where(eq(rfi.id, item.id));
    return reply.code(204).send();
  });

  // ---------- RFI link for people outside the firm ----------
  const sharedRfi = async (token: string) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) throw notFound('RFI');
    const [row] = await db.select({ r: rfi, p: project, w: workspace }).from(rfi).innerJoin(project, eq(project.id, rfi.projectId)).innerJoin(workspace, eq(workspace.id, rfi.workspaceId)).where(eq(rfi.shareToken, token));
    if (!row) throw notFound('RFI');
    return row;
  };
  app.get<{ Params: { token: string } }>('/api/public/rfis/:token', async (request) => {
    const { r, p, w } = await sharedRfi(request.params.token);
    const responses = await db.select({ id: rfiResponse.id, body: rfiResponse.body, authorName: rfiResponse.authorName, external: rfiResponse.external, official: rfiResponse.official, createdAt: rfiResponse.createdAt }).from(rfiResponse).where(eq(rfiResponse.rfiId, r.id)).orderBy(asc(rfiResponse.createdAt));
    return {
      firm: w.legalName || w.name,
      project: p.name,
      rfi: { number: r.number, subject: r.subject, question: r.question, drawingRef: r.drawingRef, dueDate: r.dueDate, status: r.status, askedTo: r.askedTo, answer: r.answer },
      responses,
    };
  });
  app.post<{ Params: { token: string } }>('/api/public/rfis/:token/responses', async (request, reply) => {
    rateLimit(`rfi:${request.ip}`, 10);
    const { r, p } = await sharedRfi(request.params.token);
    if (r.status === 'closed') throw badRequest('This RFI is closed.');
    const body = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(120), body: z.string().trim().min(1, 'Write your answer.').max(4000) }).parse(request.body);
    const [row] = await db.insert(rfiResponse).values({ rfiId: r.id, body: body.body, authorName: body.name, external: true }).returning();
    // The first answer from outside becomes the answer until the team marks another one official.
    if (!r.answer) await setRfiAnswer(r, body.body, body.name, row!.id);
    const to = [r.assigneeId, r.createdBy].filter((x): x is string => Boolean(x));
    if (to.length) await notify([...new Set(to)], { workspaceId: r.workspaceId, actorId: null, kind: 'comment', action: `${body.name} answered an RFI on ${p.name}`, recordType: 'project', recordLabel: `${projectNumber(p.number)} ${p.name}`, link: `/app/projects/${p.id}?tab=rfis`, snippet: r.subject });
    return reply.code(201).send({ ok: true });
  });

  // ---------- Budget ----------
  app.put<{ Params: { id: string } }>('/api/projects/:id/budget', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertCan(ctx, 'costs.view');
    const p = await loadProject(ctx, request.params.id);
    const { lines } = z
      .object({ lines: z.array(z.object({ costCode: z.string().trim().min(1, 'Name the cost head.').max(80), description: optText(200), budget: z.number().min(0).max(10_000_000_000) })).max(60) })
      .parse(request.body);
    if (new Set(lines.map((l) => l.costCode.toLowerCase())).size !== lines.length) throw badRequest('Each cost head can appear once.');
    await db.transaction(async (tx) => {
      await tx.delete(projectBudgetLine).where(eq(projectBudgetLine.projectId, p.id));
      if (lines.length) await tx.insert(projectBudgetLine).values(lines.map((l, position) => ({ ...l, position, workspaceId: ctx.workspace.id, projectId: p.id, createdBy: ctx.user.id })));
    });
    return { ok: true };
  });

  /** Budget from the accepted quotation: each line goes to its cost head, at cost where the catalogue knows it. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/budget/from-quote', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertCan(ctx, 'costs.view');
    const p = await loadProject(ctx, request.params.id);
    return budgetFromQuote(p, ctx.user.id);
  });

  /** The accepted quotation's lines with what has been ordered on POs so far, for "Create PO from BOQ". */
  app.get<{ Params: { id: string } }>('/api/projects/:id/boq', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'purchase.view');
    const p = await loadProject(ctx, request.params.id);
    const lines = await acceptedLines(p);
    const ids = lines.map((l) => l.i.id);
    const ordered = ids.length
      ? await db
          .select({ id: purchaseOrderItem.quotationItemId, qty: sql<number>`sum(${purchaseOrderItem.quantity})::float` })
          .from(purchaseOrderItem)
          .innerJoin(purchaseOrder, eq(purchaseOrder.id, purchaseOrderItem.orderId))
          .where(and(inArray(purchaseOrderItem.quotationItemId, ids), sql`${purchaseOrder.status} <> 'cancelled'`))
          .groupBy(purchaseOrderItem.quotationItemId)
      : [];
    return {
      lines: lines.map((l) => ({
        id: l.i.id,
        section: l.i.section,
        description: l.i.description,
        brand: l.i.brand,
        unit: l.i.unit,
        quantity: Number(l.i.quantity),
        ordered: ordered.find((o) => o.id === l.i.id)?.qty ?? 0,
        costHead: costHeadFor(l.category, l.i.section, l.i.description),
        purchaseRate: l.purchaseRate === null ? null : Number(l.purchaseRate),
        vendorId: ctx.permissions.has('costs.view') ? l.vendorId : null,
        vendorName: ctx.permissions.has('costs.view') ? l.vendorName : null,
      })),
    };
  });

  /** Tasks per trade from the accepted quotation (Buildertrend's schedule from estimate). Safe to run again. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/tasks/from-quote', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    assertCan(ctx, 'tasks.create');
    const p = await loadProject(ctx, request.params.id);
    return tasksFromQuote(p, ctx.user.id);
  });

  // ---------- One booking logic for every way into a project ----------
  app.post<{ Params: { id: string } }>('/api/projects/:id/setup-from-quote', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const body = z.object({ quotationId: z.uuid().optional() }).parse(request.body ?? {});
    return setupFromQuote(p, ctx.user.id, body.quotationId);
  });

  // ---------- Gantt ----------
  /** Move or resize a stage on the timeline, set its link and progress; linked stages after it move along. */
  app.patch<{ Params: { id: string; stageId: string } }>('/api/projects/:id/stages/:stageId/schedule', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const stageId = uuidOr404(request.params.stageId, 'Stage');
    const body = z
      .object({ plannedStart: z.iso.date().nullable().optional(), plannedEnd: z.iso.date().nullable().optional(), dependsOnId: z.uuid().nullish(), progress: z.number().int().min(0).max(100).optional(), shiftLinked: z.boolean().default(true) })
      .parse(request.body);
    const stages = await db.select().from(projectStage).where(eq(projectStage.projectId, p.id));
    const stage = stages.find((s) => s.id === stageId);
    if (!stage) throw notFound('Stage');
    if (body.plannedStart && body.plannedEnd && body.plannedEnd < body.plannedStart) throw badRequest('The end date must be on or after the start date.');
    if (body.dependsOnId) {
      if (body.dependsOnId === stageId || !stages.some((s) => s.id === body.dependsOnId)) throw badRequest('Choose another stage of this project.');
      // No loops: walking predecessors from the new one must never reach this stage.
      let cur: string | null | undefined = body.dependsOnId;
      const seen = new Set<string>();
      while (cur && !seen.has(cur)) {
        if (cur === stageId) throw badRequest('That link would make a loop.');
        seen.add(cur);
        cur = stages.find((s) => s.id === cur)?.dependsOnId;
      }
    }
    const day = 86_400_000;
    const delta = stage.plannedEnd && body.plannedEnd ? Math.round((Date.parse(body.plannedEnd) - Date.parse(stage.plannedEnd)) / day) : 0;
    await db.transaction(async (tx) => {
      await tx
        .update(projectStage)
        .set({
          ...(body.plannedStart !== undefined ? { plannedStart: body.plannedStart } : {}),
          ...(body.plannedEnd !== undefined ? { plannedEnd: body.plannedEnd } : {}),
          ...(body.dependsOnId !== undefined ? { dependsOnId: body.dependsOnId ?? null } : {}),
          ...(body.progress !== undefined ? { progress: body.progress } : {}),
          // The first time dates are set becomes the baseline.
          ...(!stage.baselineStart && body.plannedStart ? { baselineStart: stage.plannedStart ?? body.plannedStart } : {}),
          ...(!stage.baselineEnd && body.plannedEnd ? { baselineEnd: stage.plannedEnd ?? body.plannedEnd } : {}),
        })
        .where(eq(projectStage.id, stageId));
      if (body.shiftLinked && delta) {
        // Push (or pull) every stage that follows this one through links by the same number of days.
        const shift = (d: string | null) => (d ? new Date(Date.parse(d) + delta * day).toISOString().slice(0, 10) : d);
        const queue = [stageId];
        const moved = new Set<string>();
        while (queue.length) {
          const from = queue.shift()!;
          for (const s of stages.filter((x) => x.dependsOnId === from && !moved.has(x.id) && x.status !== 'done')) {
            moved.add(s.id);
            await tx.update(projectStage).set({ plannedStart: shift(s.plannedStart), plannedEnd: shift(s.plannedEnd) }).where(eq(projectStage.id, s.id));
            queue.push(s.id);
          }
        }
      }
    });
    return { ok: true };
  });

  // ---------- Site: visits and measured rooms ----------
  /** Visits for the project, its deal or its lead, with the rooms measured on each (latest visit first). */
  app.get<{ Params: { id: string } }>('/api/projects/:id/site', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    const visits = await db
      .select({ id: siteVisit.id, number: siteVisit.number, purpose: siteVisit.purpose, status: siteVisit.status, scheduledAt: siteVisit.scheduledAt, address: siteVisit.address, outcome: siteVisit.outcome, assignedName: user.name })
      .from(siteVisit)
      .leftJoin(user, eq(user.id, siteVisit.assignedTo))
      .where(and(eq(siteVisit.workspaceId, ctx.workspace.id), or(eq(siteVisit.projectId, p.id), p.dealId ? eq(siteVisit.dealId, p.dealId) : undefined, p.leadId ? eq(siteVisit.leadId, p.leadId) : undefined)))
      .orderBy(desc(siteVisit.scheduledAt));
    const ids = visits.map((v) => v.id);
    const [rooms, media] = ids.length
      ? await Promise.all([
          db.select().from(siteRoom).where(inArray(siteRoom.visitId, ids)).orderBy(asc(siteRoom.position)),
          db.select({ visitId: siteMedia.visitId, n: sql<number>`count(*)::int` }).from(siteMedia).where(inArray(siteMedia.visitId, ids)).groupBy(siteMedia.visitId),
        ])
      : [[], []];
    // Each room's doors, windows, beams and service points, for the designer and the estimator.
    const feats = rooms.length ? await db.select().from(siteRoomFeature).where(inArray(siteRoomFeature.roomId, rooms.map((r) => r.id))).orderBy(asc(siteRoomFeature.position)) : [];
    return { visits: visits.map((v) => ({ ...v, rooms: rooms.filter((r) => r.visitId === v.id).map((r) => ({ ...r, features: feats.filter((f) => f.roomId === r.id) })), mediaCount: media.find((m) => m.visitId === v.id)?.n ?? 0 })) };
  });

  // ---------- Photos and 3D (Houzz Pro / Buildertrend / Procore photos) ----------
  /** Every picture of the job in one place: project uploads, daily-report and delivery photos, site-visit photos
   *  and videos (with their room), and image or 3D documents. Each item says where it came from. */
  app.get<{ Params: { id: string } }>('/api/projects/:id/media', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    const linked = or(eq(siteVisit.projectId, p.id), p.dealId ? eq(siteVisit.dealId, p.dealId) : undefined, p.leadId ? eq(siteVisit.leadId, p.leadId) : undefined);
    const [photos, visitMedia, docs, stages] = await Promise.all([
      db
        .select({ ph: projectPhoto, reportDate: projectReport.reportDate, byName: user.name })
        .from(projectPhoto)
        .leftJoin(projectReport, eq(projectReport.id, projectPhoto.reportId))
        .leftJoin(user, eq(user.id, projectPhoto.createdBy))
        .where(eq(projectPhoto.projectId, p.id))
        .orderBy(desc(projectPhoto.createdAt)),
      db
        .select({ m: siteMedia, room: siteRoom.name, visitAt: siteVisit.scheduledAt, purpose: siteVisit.purpose })
        .from(siteMedia)
        .innerJoin(siteVisit, eq(siteVisit.id, siteMedia.visitId))
        .leftJoin(siteRoom, eq(siteRoom.id, siteMedia.roomId))
        .where(and(eq(siteVisit.workspaceId, ctx.workspace.id), linked))
        .orderBy(desc(siteMedia.createdAt)),
      db
        .select({ d: document, rev: documentRevision })
        .from(document)
        .innerJoin(documentRevision, and(eq(documentRevision.documentId, document.id), eq(documentRevision.revision, document.currentRevision)))
        .where(
          and(
            eq(document.workspaceId, ctx.workspace.id),
            or(eq(document.projectId, p.id), p.dealId ? eq(document.dealId, p.dealId) : undefined, p.leadId ? eq(document.leadId, p.leadId) : undefined),
            or(sql`${documentRevision.mimeType} like 'image/%'`, eq(documentRevision.mimeType, 'model/gltf-binary')),
          ),
        ),
      db.select({ id: projectStage.id, name: projectStage.name }).from(projectStage).where(eq(projectStage.projectId, p.id)),
    ]);
    const items = [
      ...photos.map(({ ph, reportDate, byName }) => ({
        id: `photo:${ph.id}`,
        photoId: ph.id,
        url: `/api/projects/${p.id}/photos/${ph.id}`,
        kind: ph.kind,
        source: ph.vendorUpdateId ? 'vendor' : ph.receiptId ? 'delivery' : ph.reportId ? 'report' : 'upload',
        room: ph.room,
        stage: stages.find((st) => st.id === ph.stageId)?.name ?? null,
        stageId: ph.stageId,
        phase: ph.phase,
        caption: ph.caption,
        fileName: ph.fileName,
        takenAt: reportDate ? `${reportDate}T12:00:00.000Z` : ph.createdAt.toISOString(),
        byName,
        editable: true,
        shared: ph.sharedWithClient,
      })),
      ...visitMedia.map(({ m, room, visitAt }) => ({
        id: `visit:${m.id}`,
        photoId: null,
        url: `/api/media/${m.id}`,
        kind: m.kind,
        source: 'visit',
        room,
        stage: null,
        stageId: null,
        phase: 'before' as const,
        caption: m.caption,
        fileName: m.fileName,
        takenAt: (visitAt ?? m.createdAt).toISOString(),
        byName: null,
        editable: false,
        shared: false,
      })),
      ...docs.map(({ d, rev }) => ({
        id: `doc:${d.id}`,
        photoId: null,
        url: `/api/documents/${d.id}/revisions/${rev.revision}/file`,
        kind: rev.mimeType === 'model/gltf-binary' ? 'model' : d.category === 'render' || d.category === '3d_view' ? 'render' : 'photo',
        source: 'document',
        room: null,
        stage: null,
        stageId: null,
        phase: null,
        caption: d.title,
        fileName: rev.fileName,
        takenAt: rev.createdAt.toISOString(),
        byName: null,
        editable: false,
        shared: false,
      })),
    ].sort((a, b) => b.takenAt.localeCompare(a.takenAt));
    const cover = p.coverPhotoId ? items.find((i) => i.photoId === p.coverPhotoId) : items.find((i) => i.kind === 'photo' || i.kind === 'render');
    return { items, coverId: cover?.id ?? null, stages };
  });

  /** Sort a picture into an album: room, stage, before/after, kind and caption. */
  app.patch<{ Params: { id: string; photoId: string } }>('/api/projects/:id/photos/:photoId', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const photoId = uuidOr404(request.params.photoId, 'Photo');
    const body = z
      .object({ room: optText(80), stageId: z.uuid().nullish(), phase: z.enum(['before', 'after']).nullish(), kind: z.enum(['photo', 'render', 'pano']).optional(), caption: optText(300) })
      .parse(request.body);
    const [row] = await db.update(projectPhoto).set({ ...body, stageId: body.stageId ?? null, phase: body.phase ?? null }).where(and(eq(projectPhoto.id, photoId), eq(projectPhoto.projectId, p.id))).returning();
    if (!row) throw notFound('Photo');
    return { photo: row };
  });

  /** The project's cover picture, shown on cards and the header. Null goes back to the latest photo. */
  app.put<{ Params: { id: string } }>('/api/projects/:id/cover', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const { photoId } = z.object({ photoId: z.uuid().nullable() }).parse(request.body);
    if (photoId) {
      const [ph] = await db.select({ id: projectPhoto.id }).from(projectPhoto).where(and(eq(projectPhoto.id, photoId), eq(projectPhoto.projectId, p.id)));
      if (!ph) throw badRequest('Choose a photo of this project.');
    }
    await db.update(project).set({ coverPhotoId: photoId }).where(eq(project.id, p.id));
    return { ok: true };
  });

  // ---------- Close-out (Procore and Buildertrend project close-out) ----------
  /** What still stands between this project and handover: unfinished stages, open snags and tasks, money due. */
  app.get<{ Params: { id: string } }>('/api/projects/:id/closeout', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.view');
    const p = await loadProject(ctx, request.params.id);
    const money = ctx.permissions.has('costs.view');
    const [[stages], [snags], [tasks], figs] = await Promise.all([
      db.select({ n: sql<number>`count(*)::int` }).from(projectStage).where(and(eq(projectStage.projectId, p.id), sql`${projectStage.status} <> 'done'`)),
      db.select({ n: sql<number>`count(*)::int` }).from(punchItem).where(and(eq(punchItem.projectId, p.id), sql`${punchItem.status} <> 'closed'`)),
      db.select({ n: sql<number>`count(*)::int` }).from(task).where(and(eq(task.projectId, p.id), eq(task.status, 'open'))),
      projectFigures([p.id]),
    ]);
    const fig = figs.get(p.id);
    const unbilled = await unbilledOn(p);
    return {
      openStages: stages?.n ?? 0,
      openSnags: snags?.n ?? 0,
      openTasks: tasks?.n ?? 0,
      balance: money && fig?.balance != null ? Math.max(0, Math.round(fig.balance)) : null,
      // Someone who does not see money is told that there is some, not how much.
      unbilled: money ? unbilled : { amount: null, received: null, items: [], open: unbilled.amount > 0 },
      reviewUrl: ctx.workspace.googleReviewUrl,
    };
  });

  /** Mark the project complete after the handover checklist; the client becomes a past client. */
  app.post<{ Params: { id: string } }>('/api/projects/:id/complete', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    const { checklist, finishStages, billedElsewhere } = z.object({ checklist: z.array(z.string().trim().max(120)).max(20).default([]), finishStages: z.boolean().default(false), billedElsewhere: z.boolean().default(false) }).parse(request.body ?? {});
    const elsewhere = billedElsewhere && ctx.permissions.has('costs.view');
    if (p.status === 'completed') {
      if (elsewhere) await db.update(project).set({ billedElsewhere: true }).where(eq(project.id, p.id));
      return { ok: true };
    }
    const unbilled = await unbilledOn(p);
    if (unbilled.amount > 0 && !elsewhere) throw badRequest(ctx.permissions.has('costs.view') ? `${rupees(unbilled.amount)} of this job is not billed. Raise the invoice first, or confirm that it is billed outside ArchCRM.` : 'Some of this job is not billed. Ask the owner or accounts to bill it first.');
    // A job is not complete while its schedule says work is still to do: finish the stages first, or confirm here.
    const open = await db.select({ id: projectStage.id }).from(projectStage).where(and(eq(projectStage.projectId, p.id), sql`${projectStage.status} <> 'done'`));
    if (open.length && !finishStages) throw badRequest(`${open.length} ${open.length === 1 ? 'stage is' : 'stages are'} not done. Mark them done, or confirm that the work is finished.`);
    if (open.length) await db.update(projectStage).set({ status: 'done', progress: 100 }).where(inArray(projectStage.id, open.map((o) => o.id)));
    const stageIds = await db.select({ id: projectStage.id }).from(projectStage).where(eq(projectStage.projectId, p.id));
    await finishStageTasks(ctx.workspace.id, ctx.user.id, stageIds.map((x) => x.id));
    const today = new Date(now().getTime() + 330 * 60_000).toISOString().slice(0, 10);
    await db.update(project).set({ status: 'completed', completedOn: today, billedElsewhere: p.billedElsewhere || (elsewhere && unbilled.amount > 0), notes: [p.notes, checklist.length ? `Handover checklist (${today}): ${checklist.join('; ')}` : null, elsewhere && unbilled.amount > 0 ? `${rupees(unbilled.amount)} billed outside ArchCRM, confirmed by ${ctx.user.name} (${today})` : null].filter(Boolean).join('\n') || null }).where(eq(project.id, p.id));
    if (p.contactId) await tagPastClient(ctx.workspace.id, p.contactId);
    return { ok: true };
  });

  // ---------- Client project page ----------
  app.post<{ Params: { id: string } }>('/api/projects/:id/client-link', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'projects.edit');
    const p = await loadProject(ctx, request.params.id);
    let token = p.clientToken;
    if (!token) {
      token = randomBytes(18).toString('base64url');
      await db.update(project).set({ clientToken: token }).where(eq(project.id, p.id));
    }
    return { token, phone: p.clientPhone };
  });

  const shared = async (token: string) => {
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) throw notFound('Project');
    const [row] = await db.select({ p: project, w: workspace }).from(project).innerJoin(workspace, eq(workspace.id, project.workspaceId)).where(eq(project.clientToken, token));
    if (!row) throw notFound('Project');
    return row;
  };

  /** What the client sees: progress, schedule, payments, change orders to approve and selections to make. */
  app.get<{ Params: { token: string } }>('/api/public/projects/:token', async (request, reply) => {
    const { p, w } = await shared(request.params.token);
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Robots-Tag', 'noindex');
    const extra = await extraMoney(p);
    const [stages, money, tools] = await Promise.all([
      db.select({ id: projectStage.id, name: projectStage.name, status: projectStage.status, plannedStart: projectStage.plannedStart, plannedEnd: projectStage.plannedEnd, actualStart: projectStage.actualStart, actualEnd: projectStage.actualEnd, progress: projectStage.progress }).from(projectStage).where(eq(projectStage.projectId, p.id)).orderBy(asc(projectStage.position)),
      projectMoney(p),
      toolsView(p, true),
    ]);
    // The same figures the team sees: the contract with approved changes, what was received and what is left.
    const fig = (await projectFigures([p.id])).get(p.id);
    return {
      firm: { name: w.legalName || w.name, phone: w.phone, email: w.email },
      brand: brand(w),
      photos: await clientPhotos(w, p.id),
      documents: await clientDocuments(w, { projectId: p.id, contactId: p.contactId }),
      project: { name: p.name, number: projectNumber(p.number), clientName: p.clientName, siteAddress: p.siteAddress, status: p.status, startDate: p.startDate, targetDate: p.targetDate },
      stages,
      // The same figure the team sees: weighted by the days each stage takes.
      progress: summarise(await db.select().from(projectStage).where(eq(projectStage.projectId, p.id)), p, istToday()).progress,
      payments: {
        contract: shows(w, 'value') ? (fig?.contract ?? null) : null,
        received: shows(w, 'value') ? (fig?.received ?? 0) + (fig?.refunded ?? 0) : 0,
        refunded: shows(w, 'value') ? (fig?.refunded ?? 0) : 0,
        balance: shows(w, 'value') ? (fig?.balance ?? null) : null,
        /** Approved changes, billed on their own: with the steps they add up to the contract. */
        changes: shows(w, 'value') && fig?.contract != null && p.contractValue !== null ? fig.contract - p.contractValue : 0,
        due: shows(w, 'value') ? money.due + extra.due : 0,
        extra: shows(w, 'value') ? extra : { received: 0, due: 0 },
        schedule: shows(w, 'value') ? money.steps : [],
      },
      changeOrders: tools.changeOrders.filter((c) => c.status !== 'draft').map(({ createdBy: _c, workspaceId: _w, ...c }) => c),
      selections: tools.selections.map(({ createdBy: _c, workspaceId: _w, ...s }) => s),
      confirmations: { changeOrder: confirmations.changeOrder, selection: confirmations.selection },
      // After handover: what is under warranty and the claims raised (Buildertrend's client portal).
      warranty: p.status === 'completed' ? await clientWarranty(p.id) : null,
      // Daily reports the team chose to share (Buildertrend's client-visible daily logs).
      updates: await db
        .select({ date: projectReport.reportDate, workDone: projectReport.workDone, weather: projectReport.weather, nextPlan: projectReport.nextPlan })
        .from(projectReport)
        .where(and(eq(projectReport.projectId, p.id), eq(projectReport.sharedWithClient, true)))
        .orderBy(desc(projectReport.reportDate))
        .limit(20),
    };
  });

  app.post<{ Params: { token: string; coId: string } }>('/api/public/projects/:token/change-orders/:coId', async (request) => {
    const { p } = await shared(request.params.token);
    const body = z.object({ decision: z.enum(['approved', 'declined']), name: z.string().trim().min(1, 'Enter your name.').max(120), note: optText(1000) }).parse(request.body);
    const [co] = await db.select().from(changeOrder).where(and(eq(changeOrder.id, uuidOr404(request.params.coId, 'Change order')), eq(changeOrder.projectId, p.id)));
    if (!co) throw notFound('Change order');
    if (co.status !== 'sent') throw badRequest('This change order is not waiting for your answer.');
    await db.update(changeOrder).set({ status: body.decision, decidedAt: now(), decidedBy: `${body.name} (client)`, decisionNote: body.note, confirmationText: body.decision === 'approved' ? confirmations.changeOrder : null }).where(eq(changeOrder.id, co.id));
    await notify([p.managerId, co.createdBy], { workspaceId: p.workspaceId, actorId: null, kind: body.decision === 'approved' ? 'accepted' : 'rejected', action: `${p.clientName} ${body.decision} the extra work “${co.title}”, ₹${Number(co.amount).toLocaleString('en-IN')}`, recordType: 'project', recordLabel: `CO-${co.number} ${co.title}`, link: `/app/projects/${p.id}?tab=changes`, snippet: body.note });
    return { status: body.decision };
  });

  app.post<{ Params: { token: string; selId: string } }>('/api/public/projects/:token/selections/:selId', async (request) => {
    const { p } = await shared(request.params.token);
    const body = z.object({ optionId: z.uuid(), name: z.string().trim().min(1, 'Enter your name.').max(120) }).parse(request.body);
    const [sel] = await db.select().from(projectSelection).where(and(eq(projectSelection.id, uuidOr404(request.params.selId, 'Selection')), eq(projectSelection.projectId, p.id)));
    if (!sel) throw notFound('Selection');
    if (sel.status === 'approved') throw badRequest('This choice is already approved.');
    const [o] = await db.select().from(projectSelectionOption).where(and(eq(projectSelectionOption.id, body.optionId), eq(projectSelectionOption.selectionId, sel.id)));
    if (!o) throw badRequest('That option is not part of this choice.');
    await db.update(projectSelection).set({ chosenOptionId: o.id, status: 'chosen', chosenAt: now(), chosenBy: `${body.name} (client)`, confirmationText: confirmations.selection }).where(eq(projectSelection.id, sel.id));
    await notify([p.managerId, sel.createdBy], { workspaceId: p.workspaceId, actorId: null, kind: 'comment', action: `${p.clientName} chose ${o.name} for ${sel.title}`, recordType: 'project', recordLabel: `${sel.title}`, link: `/app/projects/${p.id}?tab=selections`, snippet: o.brand });
    return { status: 'chosen' };
  });
}
