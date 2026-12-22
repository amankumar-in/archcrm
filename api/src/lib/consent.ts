// The consent log: adding lines, and where a person stands (docs/research/consent-records.md).
import { and, desc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../db/client.js';
import { consentRecord, type ConsentPurpose, type ConsentWay } from '../db/schema/index.js';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Db = Tx | typeof db;

export interface ConsentLine {
  workspaceId: string;
  leadId?: string | null;
  contactId?: string | null;
  phone?: string | null;
  email?: string | null;
  purpose: ConsentPurpose;
  agreed: boolean;
  way: ConsentWay;
  place?: string | null;
  pageUrl?: string | null;
  told?: string | null;
  note?: string | null;
  recordedBy?: string | null;
  givenAt?: Date;
}

export async function addConsent(tx: Db, line: ConsentLine) {
  await tx.insert(consentRecord).values({ ...line, email: line.email?.toLowerCase() ?? null, place: line.place?.slice(0, 200) ?? null, pageUrl: line.pageUrl?.slice(0, 1000) ?? null });
}

const newest = [desc(consentRecord.givenAt), desc(consentRecord.createdAt)];

/** Where a number stands on a purpose: agreed, took it back, or nothing on record (null). */
export async function latestConsent(tx: Db, workspaceId: string, purpose: ConsentPurpose, phone: string): Promise<boolean | null> {
  const [row] = await tx
    .select({ agreed: consentRecord.agreed })
    .from(consentRecord)
    .where(and(eq(consentRecord.workspaceId, workspaceId), eq(consentRecord.purpose, purpose), eq(consentRecord.phone, phone)))
    .orderBy(...newest)
    .limit(1);
  return row?.agreed ?? null;
}

/** Of these numbers, the ones whose latest word on offers is yes. */
export async function agreedToOffers(workspaceId: string, phones: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (let i = 0; i < phones.length; i += 5000) {
    const rows = await db
      .selectDistinctOn([consentRecord.phone], { phone: consentRecord.phone, agreed: consentRecord.agreed })
      .from(consentRecord)
      .where(and(eq(consentRecord.workspaceId, workspaceId), eq(consentRecord.purpose, 'offers'), inArray(consentRecord.phone, phones.slice(i, i + 5000))))
      .orderBy(consentRecord.phone, ...newest);
    for (const r of rows) if (r.agreed && r.phone) out.add(r.phone);
  }
  return out;
}

export interface WhoseConsent {
  leadIds: string[];
  contactId: string | null;
  phone: string | null;
  email: string | null;
}

/** Every line about one person: on their records, or under their number or e-mail. */
export function linesAbout(workspaceId: string, who: WhoseConsent): SQL {
  return and(
    eq(consentRecord.workspaceId, workspaceId),
    or(
      who.leadIds.length ? inArray(consentRecord.leadId, who.leadIds) : undefined,
      who.contactId ? eq(consentRecord.contactId, who.contactId) : undefined,
      who.phone ? eq(consentRecord.phone, who.phone) : undefined,
      who.email ? eq(consentRecord.email, who.email.toLowerCase()) : undefined,
      sql`false`,
    ),
  )!;
}
export const newestFirst = newest;

/** What a form sent about consent: the note it showed, and the offers tick box with its words. */
export interface FormConsent {
  notice: string | null;
  offers: string | null;
}

const yes = (v: unknown) => v === true || ['yes', 'true', 'on', '1'].includes(String(v ?? '').trim().toLowerCase());
const words = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 1000) : null);

/** Reads consent_text, offers_consent and offers_text. A ticked box without its words uses the form's own wording. */
export function readFormConsent(body: Record<string, unknown>, wording: { offers?: string | null } = {}): FormConsent {
  return { notice: words(body.consent_text), offers: yes(body.offers_consent) ? (words(body.offers_text) ?? wording.offers ?? 'Agreed to offers') : null };
}

/** The lines for one form that was sent. Nothing is written for a tick box left empty. */
export async function addFormConsent(tx: Db, base: Omit<ConsentLine, 'purpose' | 'agreed' | 'told'>, given: FormConsent) {
  if (given.notice) await addConsent(tx, { ...base, purpose: 'contact', agreed: true, told: given.notice });
  if (given.offers) await addConsent(tx, { ...base, purpose: 'offers', agreed: true, told: given.offers });
}
