// Who asked not to get marketing. A choice belongs to a phone number or e-mail and covers every record that has it.
import { and, eq, inArray, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { contact, contactActivity, lead, leadActivity, marketingChoice, type CampaignChannel } from '../db/schema/index.js';
import { now } from './clock.js';
import { normalizePhone } from './phone.js';

/** The one form an address is stored and compared in. Null when nothing can be sent to it. */
export function marketingAddress(channel: CampaignChannel, raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (channel === 'email') {
    const e = raw.trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
  }
  return normalizePhone(raw);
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

const channelName: Record<CampaignChannel, string> = { whatsapp: 'WhatsApp', email: 'e-mail', sms: 'SMS' };

/**
 * Record a choice and write it on the timeline of every lead and contact with that address. Returns false when
 * nothing changed, so a repeated STOP or webhook adds no second line.
 */
export async function setMarketingChoice(input: { workspaceId: string; channel: CampaignChannel; address: string; optedOut: boolean; source: 'reply' | 'provider' | 'person'; userId?: string | null }): Promise<boolean> {
  const { workspaceId, channel, address } = input;
  const same = and(eq(marketingChoice.workspaceId, workspaceId), eq(marketingChoice.channel, channel), eq(marketingChoice.address, address));
  return db.transaction(async (tx) => {
    const [cur] = await tx.select().from(marketingChoice).where(same).for('update');
    // Nobody is opted out until they say so, so a first "start" is not a change.
    if ((cur?.optedOut ?? false) === input.optedOut) return false;
    const values = { optedOut: input.optedOut, source: input.source, changedBy: input.userId ?? null, changedAt: now() };
    if (cur) await tx.update(marketingChoice).set(values).where(eq(marketingChoice.id, cur.id));
    else {
      const added = await tx.insert(marketingChoice).values({ workspaceId, channel, address, ...values }).onConflictDoNothing().returning({ id: marketingChoice.id });
      if (!added.length) return false;
    }
    const how = input.source === 'reply' ? ' They asked for this in a reply.' : input.source === 'provider' ? ` ${channelName[channel]} reported this.` : '';
    const body = `${input.optedOut ? `Opted out of offers on ${channelName[channel]}.` : `Opted back in to offers on ${channelName[channel]}.`}${how}`;
    const leads = await tx.select({ id: lead.id, contactId: lead.contactId }).from(lead).where(and(eq(lead.workspaceId, workspaceId), channel === 'email' ? eq(lead.email, address) : or(eq(lead.phone, address), eq(lead.altPhone, address))));
    const contacts = await tx.select({ id: contact.id }).from(contact).where(and(eq(contact.workspaceId, workspaceId), channel === 'email' ? eq(contact.email, address) : or(eq(contact.phone, address), eq(contact.altPhone, address))));
    const createdBy = input.userId ?? null;
    if (leads.length) await tx.insert(leadActivity).values(leads.map((l) => ({ workspaceId, leadId: l.id, type: 'note' as const, body, createdBy })));
    // A contact's page already shows its leads' lines, so only a contact without such a lead gets its own.
    const shown = new Set(leads.map((l) => l.contactId));
    const alone = contacts.filter((c) => !shown.has(c.id));
    if (alone.length) await tx.insert(contactActivity).values(alone.map((c) => ({ workspaceId, contactId: c.id, type: 'note' as const, body, createdBy })));
    return true;
  });
}
