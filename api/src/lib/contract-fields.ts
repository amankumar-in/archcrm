import { quoteNumber } from './quote-number.js';
import { contractFromLead } from './lead-value.js';
import { firmAt, firmFor } from './branches.js';
// The merge fields a contract can use, filled from the project, deal or lead it is made for (PandaDoc's variables).
// Money is written the Indian way and amounts in words, so a contract never carries a bare number.
import { and, asc, desc, eq, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { contact, deal, lead, project, projectMilestone, quotation } from '../db/schema/index.js';
import { now } from './clock.js';
import { formatPhone } from './phone.js';
import type { WorkspaceContext } from './context.js';
import { resolveLinks } from './spine.js';
import { stepDues, stepsOfTerms } from '../modules/quote-math.js';

export const contractFields = [
  { group: 'Client', fields: [['client_name', 'Client name'], ['client_phone', 'Client phone'], ['client_email', 'Client e-mail'], ['client_address', 'Client address'], ['client_gstin', 'Client GSTIN']] },
  { group: 'Work', fields: [['project_name', 'Project name'], ['project_number', 'Project number'], ['site_address', 'Site address'], ['start_date', 'Start date'], ['finish_date', 'Finish date'], ['area', 'Area']] },
  { group: 'Money', fields: [['contract_value', 'Contract value, with GST'], ['contract_value_words', 'Contract value in words'], ['value_before_gst', 'Value before GST'], ['gst_amount', 'GST amount'], ['quotation_number', 'Quotation number'], ['quotation_date', 'Quotation date'], ['scope', 'Scope from the quotation'], ['payment_schedule', 'Payment schedule']] },
  { group: 'Organization', fields: [['firm_name', 'Organization name'], ['firm_address', 'Organization address'], ['firm_gstin', 'GSTIN'], ['firm_pan', 'PAN'], ['firm_phone', 'Phone'], ['firm_email', 'E-mail'], ['firm_bank', 'Bank details'], ['my_name', 'Your name']] },
  { group: 'Date', fields: [['today', 'Today’s date']] },
] as const;
const known: Map<string, string> = new Map(contractFields.flatMap((g) => g.fields.map(([k, label]) => [k, label] as [string, string])));

const FIELD = /\{\{\s*([a-z_]+)\s*\}\}/g;
export const fieldsIn = (body: string) => [...new Set([...body.matchAll(FIELD)].map((m) => m[1]!))];
export const unknownFields = (body: string) => [...new Set([...body.matchAll(/\{\{([^}]*)\}\}/g)].map((m) => m[1]!.trim()))].filter((k) => !known.has(k));
export const fieldLabel = (k: string) => known.get(k) ?? k;
/** Fill what is known; a field without a value stays as a blank to complete by hand. */
export const mergeContract = (body: string, values: Record<string, string>) => body.replace(FIELD, (_m, k: string) => values[k] || '____________');

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const day = (d: string | Date | null | undefined) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '');

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
/** 1234567 → Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven */
export function indianWords(n: number): string {
  const v = Math.floor(Math.abs(n));
  if (v === 0) return 'Zero';
  const two = (x: number) => (x < 20 ? ones[x]! : `${tens[Math.floor(x / 10)]}${x % 10 ? ` ${ones[x % 10]}` : ''}`);
  const parts: string[] = [];
  const crore = Math.floor(v / 10_000_000);
  if (crore) parts.push(`${indianWords(crore)} Crore`);
  const lakh = Math.floor((v % 10_000_000) / 100_000);
  if (lakh) parts.push(`${two(lakh)} Lakh`);
  const thousand = Math.floor((v % 100_000) / 1000);
  if (thousand) parts.push(`${two(thousand)} Thousand`);
  const hundred = Math.floor((v % 1000) / 100);
  if (hundred) parts.push(`${ones[hundred]} Hundred`);
  if (v % 100) parts.push(two(v % 100));
  return parts.join(' ');
}

export async function contractValues(ctx: WorkspaceContext, input: { projectId?: string | null; dealId?: string | null; leadId?: string | null; contactId?: string | null }) {
  const links = await resolveLinks(ctx.workspace.id, input);
  const [[p], [d], [l]] = await Promise.all([
    links.projectId ? db.select().from(project).where(eq(project.id, links.projectId)) : Promise.resolve([]),
    links.dealId ? db.select().from(deal).where(and(eq(deal.id, links.dealId), eq(deal.workspaceId, ctx.workspace.id))) : Promise.resolve([]),
    links.leadId ? db.select().from(lead).where(and(eq(lead.id, links.leadId), eq(lead.workspaceId, ctx.workspace.id))) : Promise.resolve([]),
  ]);
  // The branch that does the work signs, with its own address and GSTIN.
  const from = (p ?? d ?? l)?.branchId;
  const ws = from ? await firmAt(ctx.workspace, from) : await firmFor(ctx);
  // Someone who is only a contact has no lead or project to read the client from.
  const contactId = p?.contactId ?? l?.contactId ?? input.contactId ?? null;
  const [c] = contactId ? await db.select().from(contact).where(eq(contact.id, contactId)) : [];
  // The quotation agreed, else the latest one sent.
  const linked = [p ? eq(quotation.projectId, p.id) : undefined, d ? eq(quotation.dealId, d.id) : undefined, !d && l ? eq(quotation.leadId, l.id) : undefined].filter(Boolean);
  const quotes = linked.length ? await db.select().from(quotation).where(and(eq(quotation.workspaceId, ws.id), or(...linked))).orderBy(desc(quotation.createdAt)) : [];
  const q = quotes.find((x) => x.status === 'accepted') ?? quotes.find((x) => x.status === 'sent') ?? null;
  // Money needs the same permission here as on the quotation itself.
  const money = ctx.permissions.has('quotations.view') || ctx.permissions.has('costs.view');
  const total = money ? (p?.contractValue ?? (q ? Number(q.total) : d?.value ? contractFromLead(ws, Number(d.value)) : null)) : null;
  const steps = p ? await db.select().from(projectMilestone).where(eq(projectMilestone.projectId, p.id)).orderBy(asc(projectMilestone.position)) : [];
  // The same rupees as the quotation and the project's payment schedule.
  const terms = stepsOfTerms(q?.paymentTerms);
  const everyLine = terms.length === (q?.paymentTerms ?? '').split('\n').filter((x) => x.trim()).length;
  const agreed = steps.length ? steps.map((m) => ({ label: m.label, percent: Number(m.percent) })) : everyLine ? terms : [];
  const dues = stepDues(total, agreed);
  const schedule = agreed.length && money ? agreed.map((m, i) => `- ${m.label}: ${m.percent}%${dues[i] ? `, ${inr(dues[i])}` : ''}`).join('\n') : (q?.paymentTerms ?? '');
  const values: Record<string, string> = {
    client_name: p?.clientName ?? q?.clientName ?? c?.name ?? l?.name ?? d?.name ?? '',
    client_phone: formatPhone(p?.clientPhone ?? q?.clientPhone ?? l?.phone ?? c?.phone),
    client_email: q?.clientEmail ?? l?.email ?? c?.email ?? '',
    client_address: q?.clientAddress ?? ([l?.locality, l?.city].filter(Boolean).join(', ') || c?.city || ''),
    client_gstin: q?.clientGstin ?? '',
    project_name: p?.name ?? q?.title ?? d?.name ?? '',
    project_number: p ? `P-${String(p.number).padStart(4, '0')}` : '',
    site_address: p?.siteAddress ?? q?.siteAddress ?? [l?.locality, l?.city].filter(Boolean).join(', '),
    start_date: day(p?.startDate),
    finish_date: day(p?.targetDate),
    area: q?.area ? `${Number(q.area).toLocaleString('en-IN')} sq ft` : (l?.carpetArea ?? l?.custom?.built_up_area) ? `${Number(l?.carpetArea ?? l?.custom?.built_up_area).toLocaleString('en-IN')} sq ft` : '',
    contract_value: total ? inr(total) : '',
    contract_value_words: total ? `Rupees ${indianWords(Math.round(total))} Only` : '',
    value_before_gst: !money ? '' : q ? inr(Number(q.taxable)) : total ? inr(Math.round(total / 1.18)) : '',
    gst_amount: !money ? '' : q ? inr(Number(q.cgst) + Number(q.sgst) + Number(q.igst)) : total ? inr(total - Math.round(total / 1.18)) : '',
    quotation_number: q ? quoteNumber(q.number, 1, ws.quotePrefix || 'Q') : '',
    quotation_date: day(q?.quoteDate),
    scope: q?.scope ?? '',
    payment_schedule: schedule,
    firm_name: ws.legalName || ws.name,
    firm_address: [ws.addressLine, ws.city, ws.pincode].filter(Boolean).join(', '),
    firm_gstin: ws.gstin ?? '',
    firm_pan: ws.pan ?? '',
    firm_phone: formatPhone(ws.phone),
    firm_email: ws.email ?? '',
    firm_bank: ws.bankAccountNumber ? [ws.bankAccountName, `A/c ${ws.bankAccountNumber}`, ws.bankName, ws.bankIfsc ? `IFSC ${ws.bankIfsc}` : null].filter(Boolean).join(', ') : '',
    my_name: ctx.user.name,
    today: day(now()),
  };
  return { values, links };
}
