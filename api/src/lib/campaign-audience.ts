// Who a campaign goes to: the firm's own leads and contacts that the sender may see, one message per phone number,
// without the people who opted out. The count on screen and the real send both use this.
import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../db/client.js';
import { campaignRecipient, contact, contactTagLink, lead, user, type CampaignAudience, type CampaignChannel, type CampaignGroup, type CampaignParam } from '../db/schema/index.js';
import { labelOf, leadOptions } from '../modules/lead-options.js';
import { now } from './clock.js';
import { agreedToOffers } from './consent.js';
import type { WorkspaceContext } from './context.js';
import { contactBase, inPipelineSql, leadBase } from './counts.js';
import { marketingAddress, optedOut } from './marketing-choice.js';

/** What a blank in a message can be filled from. */
export const campaignFields = ['first_name', 'name', 'city', 'service', 'owner', 'organization'] as const;
export type CampaignField = (typeof campaignFields)[number];

export interface Person {
  leadId: string | null;
  contactId: string | null;
  name: string;
  address: string;
  params: string[];
}

export const leftOutReasons = ['no_address', 'duplicate', 'opted_out', 'no_consent', 'recent', 'missing_detail'] as const;
export type LeftOut = Record<(typeof leftOutReasons)[number], number>;

const groupWhere: Record<CampaignGroup, SQL> = {
  delivered: isNotNull(campaignRecipient.deliveredAt),
  read: isNotNull(campaignRecipient.readAt),
  replied: isNotNull(campaignRecipient.repliedAt),
  read_no_reply: and(isNotNull(campaignRecipient.readAt), isNull(campaignRecipient.repliedAt))!,
  not_delivered: eq(campaignRecipient.status, 'failed'),
};
export const campaignGroups = Object.keys(groupWhere) as CampaignGroup[];

const istDay = (d: string) => sql`(${d}::date)::timestamp at time zone 'Asia/Kolkata'`;
const added = (col: typeof lead.createdAt | typeof contact.createdAt, a: CampaignAudience) => [
  a.addedFrom ? gte(col, istDay(a.addedFrom)) : undefined,
  a.addedTo ? lt(col, sql`(${a.addedTo}::date + 1)::timestamp at time zone 'Asia/Kolkata'`) : undefined,
];
const ownedBy = (col: typeof lead.ownerId | typeof contact.ownerId, owners?: string[]) => {
  if (!owners?.length) return undefined;
  const people = owners.filter((o) => o !== 'unassigned');
  return or(people.length ? inArray(col, people) : undefined, owners.includes('unassigned') ? isNull(col) : undefined);
};
const inCity = (col: typeof lead.city | typeof contact.city, cities?: string[]) => (cities?.length ? inArray(sql`lower(trim(${col}))`, cities.map((c) => c.trim().toLowerCase())) : undefined);

/** WhatsApp refuses a value with line breaks, tabs or long runs of spaces. */
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

export function fillParams(params: CampaignParam[], fields: Record<CampaignField, string | null>): string[] | null {
  const out: string[] = [];
  for (const p of params) {
    const value = oneLine((p.kind === 'text' ? p.value : fields[p.value as CampaignField]) || p.fallback || '');
    if (!value) return null;
    out.push(value.slice(0, 1000));
  }
  return out;
}

export async function resolveAudience(ctx: WorkspaceContext, channel: CampaignChannel, input: CampaignAudience, params: CampaignParam[] = []): Promise<{ people: Person[]; leftOut: LeftOut; matched: number }> {
  let a = input;
  if (a.from) {
    const rows = await db
      .select({ leadId: campaignRecipient.leadId, contactId: campaignRecipient.contactId })
      .from(campaignRecipient)
      .where(and(eq(campaignRecipient.workspaceId, ctx.workspace.id), eq(campaignRecipient.campaignId, a.from.campaignId), groupWhere[a.from.group]));
    a = { ...a, who: 'both', leadIds: rows.flatMap((r) => (r.leadId ? [r.leadId] : [])), contactIds: rows.flatMap((r) => (!r.leadId && r.contactId ? [r.contactId] : [])) };
  }
  // Hand-picked records replace the filters. An empty hand-picked list means nobody, never everybody.
  const picked = a.leadIds !== undefined || a.contactIds !== undefined;

  type Row = { leadId: string | null; contactId: string | null; name: string; phone: string | null; city: string | null; service: string | null; owner: string | null };
  const found: Row[] = [];
  const wantLeads = picked ? Boolean(a.leadIds?.length) : a.who !== 'contacts';
  const wantContacts = picked ? Boolean(a.contactIds?.length) : a.who !== 'leads';
  if (wantLeads && ctx.permissions.has('leads.view')) {
    const where = picked
      ? inArray(lead.id, a.leadIds!)
      : and(
          a.statuses?.length
            ? or(
                inArray(lead.status, a.statuses.includes('contacted') ? [...a.statuses.filter((x) => x !== 'converted'), 'qualified'] : a.statuses.filter((x) => x !== 'converted')),
                // "In pipeline" is people still deciding; a booked client is reached through Contacts.
                a.statuses.includes('converted') ? inPipelineSql('"lead"') : undefined,
              )
            : undefined,
          a.sources?.length ? inArray(lead.source, a.sources) : undefined,
          a.services?.length ? inArray(lead.service, a.services) : undefined,
          inCity(lead.city, a.cities),
          ownedBy(lead.ownerId, a.owners),
          ...added(lead.createdAt, a),
        );
    // Newest first: of two leads with one number, the message goes on the newer, where a reply would land too.
    const rows = await db
      .select({ leadId: lead.id, contactId: lead.contactId, name: lead.name, phone: lead.phone, city: lead.city, service: lead.service, owner: user.name })
      .from(lead)
      .leftJoin(user, eq(user.id, lead.ownerId))
      .where(and(leadBase(ctx), eq(lead.isTest, false), where))
      .orderBy(desc(lead.createdAt));
    found.push(...rows);
  }
  if (wantContacts && ctx.permissions.has('contacts.view')) {
    const where = picked
      ? inArray(contact.id, a.contactIds!)
      : and(
          a.tagIds?.length ? sql`exists (select 1 from ${contactTagLink} where ${contactTagLink.contactId} = ${contact.id} and ${inArray(contactTagLink.tagId, a.tagIds)})` : undefined,
          inCity(contact.city, a.cities),
          ownedBy(contact.ownerId, a.owners),
          ...added(contact.createdAt, a),
        );
    const rows = await db
      .select({ contactId: contact.id, name: contact.name, phone: contact.phone, city: contact.city, owner: user.name })
      .from(contact)
      .leftJoin(user, eq(user.id, contact.ownerId))
      .where(and(contactBase(ctx), where))
      .orderBy(desc(contact.createdAt));
    found.push(...rows.map((r) => ({ ...r, leadId: null, service: null })));
  }

  const leftOut: LeftOut = { no_address: 0, duplicate: 0, opted_out: 0, no_consent: 0, recent: 0, missing_detail: 0 };
  const byAddress = new Map<string, Row>();
  for (const r of found) {
    const to = marketingAddress(r.phone);
    if (!to) leftOut.no_address++;
    else if (byAddress.has(to)) leftOut.duplicate++;
    else byAddress.set(to, r);
  }
  const all = [...byAddress.keys()];
  const stopped = await optedOut(ctx.workspace.id, channel, all);
  const agreed = a.agreedOnly ? await agreedToOffers(ctx.workspace.id, all) : null;
  const recent = new Set<string>();
  if (a.skipRecentDays) {
    const rows = await db
      .selectDistinct({ address: campaignRecipient.address })
      .from(campaignRecipient)
      .where(and(eq(campaignRecipient.workspaceId, ctx.workspace.id), gte(campaignRecipient.sentAt, new Date(now().getTime() - a.skipRecentDays * 86_400_000))));
    for (const r of rows) recent.add(r.address);
  }
  const people: Person[] = [];
  for (const [to, r] of byAddress) {
    if (stopped.has(to)) {
      leftOut.opted_out++;
      continue;
    }
    if (agreed && !agreed.has(to)) {
      leftOut.no_consent++;
      continue;
    }
    if (recent.has(to)) {
      leftOut.recent++;
      continue;
    }
    // A lead saved from a WhatsApp number alone has the number as its name: that is not a name to greet someone by.
    const name = /^[+\d\s-]+$/.test(r.name) ? null : r.name.trim();
    const values = fillParams(params, {
      first_name: name?.split(/\s+/)[0] ?? null,
      name,
      city: r.city,
      service: r.service && r.service !== 'other' ? labelOf(leadOptions.services, r.service) : null,
      owner: r.owner,
      organization: ctx.workspace.name,
    });
    if (!values) {
      leftOut.missing_detail++;
      continue;
    }
    people.push({ leadId: r.leadId, contactId: r.contactId, name: r.name, address: to, params: values });
  }
  return { people, leftOut, matched: found.length };
}
