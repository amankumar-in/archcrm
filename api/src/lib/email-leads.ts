// Reads leads out of portal notification emails (Sulekha, 99acres, MagicBricks, Housing.com,
// NoBroker, Houzz, JustDial, IndiaMART, or any enquiry email) that a firm forwards to its address.
// Portals change their email layouts, so this reads "Label: value" lines rather than fixed positions,
// and falls back to the first phone number and email address in the message.
import PostalMime from 'postal-mime';
import type { CapturedLead } from './capture.js';
import { firstPhone } from './capture.js';

export const portalDomains: Array<{ kind: string; pattern: RegExp }> = [
  { kind: 'indiamart', pattern: /indiamart\.com/i },
  { kind: 'justdial', pattern: /justdial\.com|jdmart/i },
  { kind: 'sulekha', pattern: /sulekha\.(com|in)/i },
  { kind: '99acres', pattern: /99acres\.com/i },
  { kind: 'magicbricks', pattern: /magicbricks\.com/i },
  { kind: 'housing', pattern: /housing\.com/i },
  { kind: 'nobroker', pattern: /nobroker\.(in|com)/i },
  { kind: 'houzz', pattern: /houzz\.(com|in)/i },
];

export interface ParsedEmail {
  recipients: string[];
  from: string | null;
  subject: string;
  messageId: string | null;
  text: string;
  /** Portal this email came from, or null. */
  portal: string | null;
  lead: CapturedLead;
  /** Gmail sends a confirmation email before it forwards anything; we surface its code. */
  gmailConfirmation: { code: string | null; link: string | null } | null;
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h\d|table)>/gi, '\n')
    .replace(/<\/(td|th)>/gi, ' : ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *: *(: *)+/g, ': ')
    .replace(/\n\s*\n+/g, '\n');
}

const labelRules: Array<{ field: keyof CapturedLead; pattern: RegExp }> = [
  { field: 'email', pattern: /^(e-?mail|email id|email address)$/i },
  { field: 'phone', pattern: /^(mobile|mobile no\.?|mobile number|phone|phone no\.?|phone number|contact|contact no\.?|contact number|cell|whatsapp|call)$/i },
  { field: 'name', pattern: /^(name|buyer name|customer name|client name|sender name|contact name|contact person|full name|enquirer|enquired by|lead name)$/i },
  { field: 'city', pattern: /^(city|location|buyer city|customer city)$/i },
  { field: 'locality', pattern: /^(locality|area|address|project|project name|property|society|property location|preferred locality)$/i },
  { field: 'budget', pattern: /^(budget|price|price range|budget range)$/i },
  { field: 'configuration', pattern: /^(bhk|configuration|bedrooms|property configuration|unit type)$/i },
  { field: 'propertyType', pattern: /^(property type|type of property)$/i },
  { field: 'service', pattern: /^(service|category|service required|requirement type|product|looking for|interested in)$/i },
  { field: 'message', pattern: /^(requirement|requirements|message|enquiry|enquiry details|query|description|comments|details|buyer requirement|customer requirement)$/i },
];

const portalAddress = /@(indiamart|justdial|sulekha|99acres|magicbricks|housing|nobroker|houzz|google|gmail-forwarding)\./i;

/** Reads "Label: value" (or "Label - value", or a label line followed by its value) pairs. */
export function readLabelled(text: string): CapturedLead {
  const out: CapturedLead = { extra: [] };
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    let label: string | undefined;
    let value: string | undefined;
    const m = /^([A-Za-z][A-Za-z .()/'-]{1,40}?)\s*(?::|-|–|=)\s*(.*)$/.exec(line);
    if (m) {
      label = m[1]!.trim();
      value = m[2]!.trim();
      if (!value && lines[i + 1] && !/[:=]/.test(lines[i + 1]!.slice(0, 40))) value = lines[++i];
    }
    value = value?.replace(/[\s:|]+$/, '').trim();
    if (!label || !value) continue;
    const rule = labelRules.find((r) => r.pattern.test(label!.replace(/\s+/g, ' ')));
    if (!rule) continue;
    if (rule.field === 'phone' && !firstPhone(value)) continue;
    if (rule.field === 'email' && !/@/.test(value)) continue;
    if (!out[rule.field]) (out as Record<string, unknown>)[rule.field] = value.slice(0, 2000);
  }
  return out;
}

/** Name from subjects like "Rahul Sharma is interested in your listing" or "Enquiry from Rahul Sharma". */
export function nameFromSubject(subject: string): string | null {
  const m =
    /^(?:fwd?:\s*)*(?:new\s+)?(?:enquiry|inquiry|lead|response|query)\s+(?:from|by)\s+(.{2,60}?)(?:\s+(?:for|on|about|-)\b.*)?$/i.exec(subject) ??
    /^(?:fwd?:\s*)*(.{2,60}?)\s+(?:is interested|has enquired|enquired|has shown interest|wants|sent you|contacted you|has responded|responded)/i.exec(subject);
  const name = m?.[1]?.trim();
  return name && !/\d{5,}|@/.test(name) ? name : null;
}

export async function parseLeadEmail(raw: string | Uint8Array | ArrayBuffer, envelopeTo?: string[]): Promise<ParsedEmail> {
  const email = await PostalMime.parse(raw);
  const text = (email.text?.trim() ? email.text : htmlToText(email.html ?? '')).slice(0, 100_000);
  const from = email.from && 'address' in email.from ? (email.from.address ?? null) : null;
  const subject = email.subject ?? '';
  const recipients = [
    ...(envelopeTo ?? []),
    ...(email.to ?? []).flatMap((a) => ('address' in a && a.address ? [a.address] : [])),
    ...(email.deliveredTo ? [email.deliveredTo] : []),
    ...email.headers.filter((h) => /^(x-forwarded-to|x-original-to|delivered-to)$/i.test(h.key)).map((h) => h.value),
  ].map((a) => a.trim().toLowerCase());

  // Gmail forwarding confirmation: show the code to the firm so they can finish turning on forwarding.
  if (/forwarding-noreply@google\.com/i.test(from ?? '') || /gmail forwarding confirmation/i.test(subject)) {
    const code = /confirmation code:\s*(\d{6,12})/i.exec(text)?.[1] ?? /\((#|\s)?(\d{6,12})\)/.exec(subject)?.[2] ?? null;
    const link = /(https:\/\/mail(?:-settings)?\.google\.com\/mail\/[^\s<>"]+)/i.exec(text)?.[1] ?? null;
    return { recipients, from, subject, messageId: email.messageId ?? null, text, portal: null, lead: {}, gmailConfirmation: { code, link } };
  }

  const haystack = [from ?? '', subject, text.slice(0, 20_000)].join('\n');
  const portal = portalDomains.find((p) => p.pattern.test(from ?? ''))?.kind ?? portalDomains.find((p) => p.pattern.test(haystack))?.kind ?? null;

  const lead = readLabelled(text);
  if (!lead.name) lead.name = nameFromSubject(subject);
  if (!lead.phone) {
    // First phone number in the message that is not in a portal footer line.
    const candidates = text.split(/\r?\n/).filter((l) => !/(customer care|helpline|toll free|support|unsubscribe|call us)/i.test(l));
    for (const line of candidates) {
      const m = line.match(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/);
      if (m && firstPhone(m[0])) {
        lead.phone = m[0];
        break;
      }
    }
  }
  if (!lead.email) {
    const ignore = new Set(recipients);
    const found = [...text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)].map((m) => m[0].toLowerCase());
    lead.email = found.find((e) => !ignore.has(e) && !portalAddress.test(e) && e !== from?.toLowerCase()) ?? null;
  }
  // A mail written by the client, not by a portal: the sender is the person to answer.
  if (!lead.email && !lead.phone && !portal && from && !/^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?|alerts?)\b/i.test(from)) {
    lead.email = from.toLowerCase();
    if (!lead.name && email.from && 'name' in email.from && email.from.name) lead.name = email.from.name;
  }
  if (!lead.message) {
    const body = text.replace(/\n{2,}/g, '\n').trim();
    lead.message = [subject, body.slice(0, 600)].filter(Boolean).join('\n');
  }
  lead.formName = subject.replace(/^(?:fwd?:\s*)+/i, '').slice(0, 200) || null;
  return { recipients, from, subject, messageId: email.messageId ?? null, text, portal, lead, gmailConfirmation: null };
}
