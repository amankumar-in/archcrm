// Who asked not to get marketing. A choice belongs to a phone number and covers every record that has it.
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { contact, contactActivity, lead, leadActivity, marketingChoice, type CampaignChannel, type ConsentWay } from '../db/schema/index.js';
import { now } from './clock.js';
import { addConsent, latestConsent } from './consent.js';
import { normalizePhone } from './phone.js';

/** The one form an address is stored and compared in. Null when nothing can be sent to it. */
export function marketingAddress(raw: string | null | undefined): string | null {
  return raw ? normalizePhone(raw) : null;
}

const squash = (text: string) => text.trim().toLowerCase().replace(/[.!"'“”।]+/g, '').replace(/\s+/g, ' ');
const STOP = new Set(['stop', 'unsubscribe', 'stop promotions', 'opt out', 'optout', 'stop messages', 'बंद करो', 'बंद करें', 'band karo']);
const START = new Set(['start', 'subscribe', 'unstop', 'start promotions', 'opt in', 'चालू करो', 'chalu karo']);

/** A reply that is only a stop or start word. "Stop by on Friday" is an ordinary message. */
export function choiceIn(text: string): 'stop' | 'start' | null {
  const t = squash(text);
  return STOP.has(t) ? 'stop' : START.has(t) ? 'start' : null;
}

/** Of these addresses, the ones that must not get marketing on this channel. */
export async function optedOut(workspaceId: string, channel: CampaignChannel, addresses: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (let i = 0; i < addresses.length; i += 5000) {
    const rows = await db
      .select({ address: marketingChoice.address })
      .from(marketingChoice)
      .where(and(eq(marketingChoice.workspaceId, workspaceId), eq(marketingChoice.channel, channel), eq(marketingChoice.optedOut, true), inArray(marketingChoice.address, addresses.slice(i, i + 5000))));
    for (const r of rows) out.add(r.address);
  }
  return out;
}

const channelName: Record<CampaignChannel, string> = { whatsapp: 'WhatsApp', sms: 'SMS' };

/**
 * Record a choice and write it on the timeline of every lead and contact with that address. Returns false when
 * nothing changed, so a repeated STOP or webhook adds no second line.
 */
export async function setMarketingChoice(input: { workspaceId: string; channel: CampaignChannel; address: string; optedOut: boolean; source: 'reply' | 'provider' | 'person'; userId?: string | null; proof?: { way: ConsentWay; givenAt?: Date; told?: string | null; note?: string | null } }): Promise<boolean> {
  const { workspaceId, channel, address } = input;
  const way = input.proof?.way ?? ({ reply: 'whatsapp_reply', provider: 'whatsapp_setting', person: 'switch' } as const)[input.source];
  const same = and(eq(marketingChoice.workspaceId, workspaceId), eq(marketingChoice.channel, channel), eq(marketingChoice.address, address));
  return db.transaction(async (tx) => {
    const [cur] = await tx.select().from(marketingChoice).where(same).for('update');
    // Nobody is opted out until they say so, so a first "start" is not a change.
    const matches = <T extends typeof lead | typeof contact>(t: T) => and(eq(t.workspaceId, workspaceId), or(eq(t.phone, address), eq(t.altPhone, address)));
    // The office's own switch says nothing about what the client agreed to, so it is not recorded as their answer.
    const own = input.source === 'person' && !input.proof;
    const line = async (leadId: string | null, contactId: string | null) => own ? undefined : addConsent(tx, { workspaceId, leadId, contactId, phone: address, purpose: 'offers', agreed: !input.optedOut, way, told: input.proof?.told, note: input.proof?.note, givenAt: input.proof?.givenAt, recordedBy: input.userId });
    if ((cur?.optedOut ?? false) === input.optedOut) {
      // No change for campaigns, but a first yes is worth keeping, and so is anything a person writes down by hand.
      const known = await latestConsent(tx, workspaceId, 'offers', address);
      if (!own && (input.proof || known !== !input.optedOut)) {
        const [l] = await tx.select({ id: lead.id, contactId: lead.contactId }).from(lead).where(matches(lead)).orderBy(desc(lead.createdAt)).limit(1);
        const [c] = l?.contactId ? [{ id: l.contactId }] : await tx.select({ id: contact.id }).from(contact).where(matches(contact)).limit(1);
        await line(l?.id ?? null, c?.id ?? null);
      }
      return false;
    }
    const values = { optedOut: input.optedOut, source: input.source, changedBy: input.userId ?? null, changedAt: now() };
    if (cur) await tx.update(marketingChoice).set(values).where(eq(marketingChoice.id, cur.id));
    else {
      const added = await tx.insert(marketingChoice).values({ workspaceId, channel, address, ...values }).onConflictDoNothing().returning({ id: marketingChoice.id });
      if (!added.length) return false;
    }
    const how = input.source === 'reply' ? ' They asked for this in a reply.' : input.source === 'provider' ? ` ${channelName[channel]} reported this.` : '';
    const body = own ? `${input.optedOut ? 'Taken out of' : 'Included in'} ${channelName[channel]} campaigns.` : `${input.optedOut ? `Opted out of offers on ${channelName[channel]}.` : `Opted back in to offers on ${channelName[channel]}.`}${how}`;
    const leads = await tx.select({ id: lead.id, contactId: lead.contactId }).from(lead).where(matches(lead)).orderBy(desc(lead.createdAt));
    const contacts = await tx.select({ id: contact.id }).from(contact).where(matches(contact));
    await line(leads[0]?.id ?? null, leads[0]?.contactId ?? contacts[0]?.id ?? null);
    const createdBy = input.userId ?? null;
    if (leads.length) await tx.insert(leadActivity).values(leads.map((l) => ({ workspaceId, leadId: l.id, type: 'note' as const, body, createdBy })));
    // A contact's page already shows its leads' lines, so only a contact without such a lead gets its own.
    const shown = new Set(leads.map((l) => l.contactId));
    const alone = contacts.filter((c) => !shown.has(c.id));
    if (alone.length) await tx.insert(contactActivity).values(alone.map((c) => ({ workspaceId, contactId: c.id, type: 'note' as const, body, createdBy })));
    return true;
  });
}
