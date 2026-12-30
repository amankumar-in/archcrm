// Place of supply: the one answer to "which state is this work in", for quotations, projects, invoices, advances and Tally.
// Work on a building is supplied where the building is (IGST Act s.12(3)), so it is read from the site address. When the
// address does not say, a person is asked. The firm's own state is never assumed.
import { and, asc, desc, eq, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { contact, deal, lead, project, quotation } from '../db/schema/index.js';
import { stateFromAddress, stateFromGstin } from '../modules/india.js';
import { badRequest } from './errors.js';

type Quote = typeof quotation.$inferSelect;
type Project = typeof project.$inferSelect;

/** A client billed with no site: where they are registered, else the state or address on their contact. */
export const stateOfContact = (c: Pick<typeof contact.$inferSelect, 'gstin' | 'state' | 'address' | 'city'>) => stateFromGstin(c.gstin) ?? c.state ?? stateFromAddress([c.address, c.city].filter(Boolean).join(', '));

/** The state of a site: its address, else the area and city of its lead. The client's own state counts only when no other site is given. */
export async function stateOfSite(at: { address: string | null; leadId?: string | null; dealId?: string | null; contactId?: string | null }): Promise<string | null> {
  const said = stateFromAddress(at.address);
  if (said) return said;
  const leadId = at.leadId ?? (at.dealId ? (await db.select({ id: deal.leadId }).from(deal).where(eq(deal.id, at.dealId)))[0]?.id : null);
  const [l] = leadId ? await db.select({ locality: lead.locality, city: lead.city }).from(lead).where(eq(lead.id, leadId)) : [];
  const fromLead = l && stateFromAddress([l.locality, l.city].filter(Boolean).join(', '));
  if (fromLead) return fromLead;
  const [c] = at.contactId ? await db.select().from(contact).where(eq(contact.id, at.contactId)) : [];
  const own = c && (!at.address || at.address === [c.address, c.city].filter(Boolean).join(', '));
  return own ? stateOfContact(c) : null;
}

/** The site a quotation is for: its site address, or the client's address when no other is written. */
export const stateOfQuote = (q: Pick<Quote, 'siteAddress' | 'clientAddress' | 'leadId' | 'dealId' | 'contactId'>) => stateOfSite({ address: q.siteAddress || q.clientAddress, leadId: q.leadId, dealId: q.dealId, contactId: q.contactId });

/** Place of supply of a project and everything billed on it: what a person answered, else its site, else what the client's quotation says. */
export async function jobPlace(p: Pick<Project, 'id' | 'workspaceId' | 'placeOfSupply' | 'siteAddress' | 'leadId' | 'dealId' | 'contactId'>): Promise<string | null> {
  if (p.placeOfSupply) return p.placeOfSupply;
  const site = await stateOfSite({ address: p.siteAddress, leadId: p.leadId, dealId: p.dealId, contactId: p.contactId });
  if (site) return site;
  const [q] = await db.select().from(quotation).where(and(eq(quotation.workspaceId, p.workspaceId), eq(quotation.status, 'accepted'), or(eq(quotation.projectId, p.id), p.dealId ? eq(quotation.dealId, p.dealId) : undefined))).orderBy(asc(quotation.createdAt), desc(quotation.version)).limit(1);
  // A quotation whose own address was clear was for another address.
  return q && !(await stateOfQuote(q)) ? q.placeOfSupply : null;
}

/** Place of supply for an invoice made from a quotation. */
export async function quotePlace(q: Quote): Promise<string | null> {
  if (q.placeChosen) return q.placeOfSupply;
  const [p] = q.projectId ? await db.select().from(project).where(eq(project.id, q.projectId)) : [];
  return (p && (await jobPlace(p))) ?? (await stateOfQuote(q)) ?? q.placeOfSupply;
}

/** What an invoice's place of supply does not agree with: its site's state, or the quotation the client accepted. For the team only. */
export async function placeConflicts(inv: { workspaceId: string; placeOfSupply: string | null; projectId: string | null; quotationId: string | null; siteAddress: string | null; clientAddress: string | null }): Promise<{ billing: string | null; site: string | null; quotation: { id: string; number: number; version: number; place: string } | null }> {
  if (!inv.placeOfSupply) return { billing: null, site: null, quotation: null };
  const [p] = inv.projectId ? await db.select().from(project).where(eq(project.id, inv.projectId)) : [];
  const [q] = inv.quotationId || p ? await db.select().from(quotation).where(and(eq(quotation.workspaceId, inv.workspaceId), inv.quotationId ? eq(quotation.id, inv.quotationId) : or(eq(quotation.projectId, p!.id), p!.dealId ? eq(quotation.dealId, p!.dealId) : undefined), eq(quotation.status, 'accepted'))).orderBy(asc(quotation.createdAt)).limit(1) : [];
  const site = p ? await jobPlace(p) : q ? await stateOfQuote(q) : null;
  // With no site to explain it, a bill to another state is worth a look.
  const billing = site || inv.siteAddress ? null : stateFromAddress(inv.clientAddress);
  return {
    billing: billing && billing !== inv.placeOfSupply ? billing : null,
    site: site && site !== inv.placeOfSupply ? site : null,
    quotation: q?.placeOfSupply && Number(q.cgst) + Number(q.sgst) + Number(q.igst) > 0 && q.placeOfSupply !== inv.placeOfSupply ? { id: q.id, number: q.number, version: q.version, place: q.placeOfSupply } : null,
  };
}

/** GST cannot be split into CGST + SGST or IGST until the state is known. */
export const placeMissing = (firmState: string | null, place: string | null, gst: number) => Boolean(firmState && gst > 0 && !place);
export function assertPlace(firmState: string | null, place: string | null, gst: number) {
  if (placeMissing(firmState, place, gst)) throw badRequest('Choose the place of supply: the state the site is in.');
}
