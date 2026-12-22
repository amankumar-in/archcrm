// The client behind a record, and the automation steps that write to them: an approved WhatsApp template and an e-mail.
// Anyone who opted out gets neither, and what is sent goes on the client's timeline (docs/research/automations.md).
import { and, desc, eq, inArray, notInArray, or, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { consentRecord, contact, contactActivity, deal, dealActivity, lead, leadActivity, marketingChoice, membership, project, user, workspace, type AutomationObject, type CampaignParam } from '../db/schema/index.js';
import { labelOf, leadOptions } from '../modules/lead-options.js';
import { fillParams } from './campaign-audience.js';
import { reasonFor } from './campaigns.js';
import { newestFirst } from './consent.js';
import { marketingAddress, setMarketingChoice } from './marketing-choice.js';
import { emailLog, fillTemplate as fillText, sendAs } from './messages.js';
import { fillTemplate, sendTemplateMessage, waAccount } from './whatsapp.js';

type Row = Record<string, unknown> & { id: string };

export interface Client {
  name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  service: string | null;
  ownerId: string | null;
  /** Where a message to them is written down. */
  on: { kind: 'lead' | 'deal' | 'contact'; id: string } | null;
}

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Who a message about this record goes to. A deal and a project use their contact, else the lead they came from. */
export async function clientOf(object: AutomationObject, r: Row): Promise<Client | null> {
  if (object === 'task') return null;
  if (object === 'lead') return { name: text(r.name) ?? '', phone: text(r.phone), email: text(r.email), city: text(r.city), service: text(r.service), ownerId: text(r.ownerId), on: { kind: 'lead', id: r.id } };
  if (object === 'contact') return { name: text(r.name) ?? '', phone: text(r.phone), email: text(r.email), city: text(r.city), service: null, ownerId: text(r.ownerId), on: { kind: 'contact', id: r.id } };
  const [c] = text(r.contactId) ? await db.select().from(contact).where(eq(contact.id, String(r.contactId))) : [];
  let leadId = text(r.leadId);
  if (object === 'project' && text(r.dealId)) leadId = (await db.select({ id: deal.leadId }).from(deal).where(eq(deal.id, String(r.dealId))))[0]?.id ?? leadId;
  const [l] = leadId ? await db.select().from(lead).where(eq(lead.id, leadId)) : [];
  if (object === 'deal') {
    return { name: c?.name ?? l?.name ?? '', phone: c?.phone ?? l?.phone ?? null, email: c?.email ?? l?.email ?? null, city: c?.city ?? l?.city ?? null, service: l?.service ?? null, ownerId: text(r.ownerId), on: { kind: 'deal', id: r.id } };
  }
  return {
    name: text(r.clientName) ?? c?.name ?? l?.name ?? '',
    phone: text(r.clientPhone) ?? c?.phone ?? l?.phone ?? null,
    email: c?.email ?? l?.email ?? null,
    city: c?.city ?? l?.city ?? null,
    service: l?.service ?? null,
    ownerId: text(r.managerId),
    on: c ? { kind: 'contact', id: c.id } : l ? { kind: 'lead', id: l.id } : null,
  };
}

/**
 * Why someone must not be written to: they opted out on any channel, or their latest word in the consent records is no.
 * A choice is kept by number, so it is looked up under every number they have. Null when they may be written to.
 */
async function saidStop(workspaceId: string, c: Client): Promise<string | null> {
  const numbers = new Set<string>();
  const add = (raw: string | null) => {
    const n = marketingAddress(raw);
    if (n) numbers.add(n);
  };
  add(c.phone);
  // An e-mail address says who it is just as well: their other records may hold the number they wrote STOP from.
  if (c.email) {
    for (const t of [lead, contact]) {
      for (const r of await db.select({ phone: t.phone, altPhone: t.altPhone }).from(t).where(and(eq(t.workspaceId, workspaceId), sql`lower(${t.email}) = ${c.email.toLowerCase()}`))) {
        add(r.phone);
        add(r.altPhone);
      }
    }
  }
  // A yes from a form doesn't undo a no: anyone can type anyone's number or e-mail into one.
  const last = await db
    .selectDistinctOn([consentRecord.purpose], { purpose: consentRecord.purpose, agreed: consentRecord.agreed })
    .from(consentRecord)
    .where(
      and(
        eq(consentRecord.workspaceId, workspaceId),
        or(eq(consentRecord.agreed, false), notInArray(consentRecord.way, ['form', 'booking', 'api'])),
        or(
          numbers.size ? inArray(consentRecord.phone, [...numbers]) : undefined,
          c.email ? eq(consentRecord.email, c.email.toLowerCase()) : undefined,
          c.on?.kind === 'lead' ? eq(consentRecord.leadId, c.on.id) : undefined,
          c.on?.kind === 'contact' ? eq(consentRecord.contactId, c.on.id) : undefined,
          sql`false`,
        ),
      ),
    )
    .orderBy(consentRecord.purpose, ...newestFirst);
  if (last.some((x) => x.purpose === 'contact' && !x.agreed)) return 'they asked not to be contacted';
  if (last.some((x) => !x.agreed)) return 'they opted out';
  if (!numbers.size) return null;
  const [row] = await db
    .select({ id: marketingChoice.id })
    .from(marketingChoice)
    .where(and(eq(marketingChoice.workspaceId, workspaceId), eq(marketingChoice.optedOut, true), inArray(marketingChoice.address, [...numbers])))
    .limit(1);
  return row ? 'they opted out' : null;
}

async function keep(workspaceId: string, on: Client['on'], type: 'whatsapp' | 'email', body: string) {
  // No author, so it doesn't count as someone having answered the lead.
  if (on?.kind === 'lead') await db.insert(leadActivity).values({ workspaceId, leadId: on.id, type, outcome: 'automation', body });
  else if (on?.kind === 'contact') await db.insert(contactActivity).values({ workspaceId, contactId: on.id, type, outcome: 'automation', body });
  else if (on?.kind === 'deal') await db.insert(dealActivity).values({ workspaceId, dealId: on.id, type, body });
}

/** The person an automated e-mail comes from: the record's owner, else whoever made the automation. */
async function senderFor(workspaceId: string, ids: Array<string | null>) {
  for (const id of ids) {
    if (!id) continue;
    const [u] = await db.select({ name: user.name, email: user.email }).from(user).innerJoin(membership, and(eq(membership.userId, user.id), eq(membership.workspaceId, workspaceId), eq(membership.status, 'active'))).where(eq(user.id, id));
    if (u) return u;
  }
  return null;
}

/** A step that did nothing on purpose. The history says why, and the other steps still run. */
export class Skipped extends Error {}

const plainReason: Record<string, string> = {
  not_on_whatsapp: 'their number is not on WhatsApp',
  opted_out: 'they turned off offers on WhatsApp',
  limited_by_meta: 'WhatsApp is not delivering more messages of this kind to them now',
};

export interface StepContext {
  workspaceId: string;
  object: AutomationObject;
  record: Row;
  automationName: string;
  createdBy: string | null;
  /** Fills {{message.…}} from the message that started the run. */
  fill: (s: string) => string;
}

interface Template { name: string; language: string; body: string; params: CampaignParam[] }

/** What goes in the template's blanks for this client. Null when one would stay empty. */
async function paramsFor(s: StepContext, c: Client, tpl: Template): Promise<string[] | null> {
  const [firm] = await db.select({ name: workspace.name }).from(workspace).where(eq(workspace.id, s.workspaceId));
  const owner = await senderFor(s.workspaceId, [c.ownerId]);
  return fillParams(tpl.params.map((p) => (p.kind === 'text' ? { ...p, value: s.fill(p.value) } : p)), {
    first_name: c.name.split(/\s+/)[0] || null,
    name: c.name || null,
    city: c.city,
    service: c.service ? labelOf(leadOptions.services, c.service) : null,
    owner: owner?.name ?? null,
    organization: firm?.name ?? null,
  });
}

/** The e-mail as this client gets it, and who it comes from. */
async function emailFor(s: StepContext, c: Client, mail: { subject: string; body: string }) {
  const sender = await senderFor(s.workspaceId, [c.ownerId, s.createdBy]);
  const [firm] = await db.select({ name: workspace.name, phone: workspace.phone }).from(workspace).where(eq(workspace.id, s.workspaceId));
  const vars = { name: c.name, first_name: c.name.split(/\s+/)[0], firm: firm?.name, organization: firm?.name, me: sender?.name, owner: sender?.name, my_phone: firm?.phone, city: c.city };
  return { sender, firm: firm?.name ?? '', subject: fillText(s.fill(mail.subject), vars).replace(/\s+/g, ' ').trim() || firm?.name || 'ArchCRM', body: fillText(s.fill(mail.body), vars).trim() };
}

/** The message a step will send, for the person who is asked to approve it. */
export async function previewStep(s: StepContext, step: { type: 'whatsapp'; template: Template } | { type: 'email'; subject: string; body: string }): Promise<{ subject: string | null; body: string } | null> {
  const c = await clientOf(s.object, s.record);
  if (!c) return null;
  if (step.type === 'email') {
    const { subject, body } = await emailFor(s, c, step);
    return { subject, body };
  }
  const params = await paramsFor(s, c, step.template);
  return { subject: null, body: params ? fillTemplate(step.template.body, params) : step.template.body };
}

export async function sendTemplateStep(s: StepContext, tpl: Template): Promise<string> {
  const c = await clientOf(s.object, s.record);
  if (!c?.phone || !marketingAddress(c.phone)) throw new Skipped('WhatsApp not sent: there is no mobile number.');
  const stop = await saidStop(s.workspaceId, c);
  if (stop) throw new Skipped(`WhatsApp not sent: ${stop}.`);
  const account = await waAccount(s.workspaceId);
  if (!account) throw new Error('WhatsApp is not connected. Connect it in Settings > WhatsApp.');
  const params = await paramsFor(s, c, tpl);
  if (!params) throw new Skipped('WhatsApp not sent: a blank in the template has nothing to fill it.');
  try {
    await sendTemplateMessage(account, c.phone, { name: tpl.name, language: tpl.language, params });
  } catch (err) {
    const { graphCode: code, message } = err as Error & { graphCode?: number };
    if (code === 131050) await setMarketingChoice({ workspaceId: s.workspaceId, channel: 'whatsapp', address: marketingAddress(c.phone)!, optedOut: true, source: 'provider' });
    const why = plainReason[reasonFor(code)];
    if (why) throw new Skipped(`WhatsApp not sent: ${why}.`);
    throw new Error(`WhatsApp not sent: ${message}`);
  }
  await keep(s.workspaceId, c.on, 'whatsapp', `Automation: ${s.automationName}\n\n${fillTemplate(tpl.body, params)}`);
  return 'WhatsApp sent';
}

export async function sendEmailStep(s: StepContext, mail: { subject: string; body: string }): Promise<string> {
  const c = await clientOf(s.object, s.record);
  if (!c?.email) throw new Skipped('E-mail not sent: there is no e-mail address.');
  const stop = await saidStop(s.workspaceId, c);
  if (stop) throw new Skipped(`E-mail not sent: ${stop}.`);
  const { sender, firm, subject, body } = await emailFor(s, c, mail);
  if (!sender) throw new Error('E-mail not sent: the record has no owner who still works here.');
  if (!body) throw new Skipped('E-mail not sent: nothing was left to say once the blanks were filled.');
  await sendAs(sender, firm, c.email, subject, body);
  await keep(s.workspaceId, c.on, 'email', emailLog(subject, body));
  return 'E-mail sent';
}

/** The newest record of this kind with that mobile number, e-mail or ID. */
export async function recordBy(workspaceId: string, object: AutomationObject, by: 'phone' | 'email' | 'id', raw: string): Promise<string | null> {
  const value = raw.trim();
  if (by === 'id') {
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) return null;
    const r = await db.execute(sql`select id from ${sql.raw(`"${object}"`)} where id = ${value} and workspace_id = ${workspaceId}`);
    return (r.rows[0] as { id: string } | undefined)?.id ?? null;
  }
  const phone = by === 'phone' ? marketingAddress(value) : null;
  if (object === 'task' || (by === 'phone' ? !phone : !value.includes('@'))) return null;
  const same = <T extends typeof lead | typeof contact>(t: T) => (phone ? or(eq(t.phone, phone), eq(t.altPhone, phone))! : sql`lower(${t.email}) = ${value.toLowerCase()}`);
  if (object === 'lead') return (await db.select({ id: lead.id }).from(lead).where(and(eq(lead.workspaceId, workspaceId), same(lead), sql`${lead.archivedAt} is null`)).orderBy(desc(lead.createdAt)).limit(1))[0]?.id ?? null;
  if (object === 'contact') return (await db.select({ id: contact.id }).from(contact).where(and(eq(contact.workspaceId, workspaceId), same(contact))).orderBy(desc(contact.createdAt)).limit(1))[0]?.id ?? null;
  const people = sql`(select id from contact where workspace_id = ${workspaceId} and ${same(contact)})`;
  const leads = sql`(select id from lead where workspace_id = ${workspaceId} and ${same(lead)})`;
  if (object === 'deal') return (await db.select({ id: deal.id }).from(deal).where(and(eq(deal.workspaceId, workspaceId), sql`${deal.archivedAt} is null`, sql`(${deal.contactId} in ${people} or ${deal.leadId} in ${leads})`)).orderBy(desc(deal.createdAt)).limit(1))[0]?.id ?? null;
  return (await db.select({ id: project.id }).from(project).where(and(eq(project.workspaceId, workspaceId), sql`${project.archivedAt} is null`, phone ? sql`(${project.contactId} in ${people} or ${project.clientPhone} = ${phone})` : sql`${project.contactId} in ${people}`)).orderBy(desc(project.createdAt)).limit(1))[0]?.id ?? null;
}
