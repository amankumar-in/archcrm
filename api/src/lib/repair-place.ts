import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { invoice, project, projectMilestone, quotation, workspace } from '../db/schema/index.js';
import { stateLabel } from '../modules/india.js';
import { stepsOfTerms } from '../modules/quote-math.js';
import { setDraftPlace } from './place-change.js';
import { jobPlace, placeConflicts, quotePlace, stateOfQuote } from './place-of-supply.js';
import { logPurchase } from './purchase-log.js';
import { quoteNumber, recalcQuote } from '../routes/quotations.js';

/**
 * Certain: a draft whose site address says one state while the draft says another (it was given the organization's own state).
 * It takes the site's state and its tax is worked out again. Papers already sent, and drafts whose address does not say, are
 * only listed: a person decides on those.
 */
export async function repairPlace({ firm, apply }: { firm?: string; apply: boolean }) {
  const fixed: object[] = [];
  const needsAPerson: object[] = [];
  const firms = await db.select().from(workspace).where(firm ? eq(workspace.name, firm) : undefined);
  for (const w of firms) {
    for (const q of await db.select().from(quotation).where(and(eq(quotation.workspaceId, w.id), inArray(quotation.status, ['draft', 'approved', 'pending_approval', 'sent', 'accepted'])))) {
      const site = q.placeChosen ? null : await stateOfQuote(q);
      if (!site || site === q.placeOfSupply) continue;
      const row = { firm: w.name, paper: quoteNumber(q.number, q.version, w.quotePrefix), status: q.status, says: stateLabel(q.placeOfSupply), site: stateLabel(site) };
      if (q.status !== 'draft') needsAPerson.push(row);
      else {
        fixed.push(row);
        if (!apply) continue;
        await db.update(quotation).set({ placeOfSupply: site }).where(eq(quotation.id, q.id));
        await recalcQuote(w, { ...q, placeOfSupply: site });
        await logPurchase(w.id, 'quotation', q.id, `Place of supply changed from ${stateLabel(q.placeOfSupply) || 'none'} to ${stateLabel(site)}, the state of the site address`, null);
      }
    }
    for (const inv of await db.select().from(invoice).where(and(eq(invoice.workspaceId, w.id), sql`${invoice.status} <> 'void'`, inArray(invoice.kind, ['tax', 'proforma', 'retainer'])))) {
      const [p] = inv.projectId ? await db.select().from(project).where(eq(project.id, inv.projectId)) : [];
      const [q] = !p && inv.quotationId ? await db.select().from(quotation).where(eq(quotation.id, inv.quotationId)) : [];
      const site = p ? await jobPlace(p) : q ? await quotePlace(q) : null;
      const taxed = Number(inv.cgst) + Number(inv.sgst) + Number(inv.igst) > 0;
      if (site && site !== inv.placeOfSupply) {
        const row = { firm: w.name, paper: inv.number ?? 'draft invoice', client: inv.clientName, status: inv.status, says: stateLabel(inv.placeOfSupply), site: stateLabel(site) };
        if (inv.status !== 'draft') taxed && needsAPerson.push(row);
        else {
          fixed.push(row);
          if (!apply) continue;
          await setDraftPlace(w, inv, site);
          await logPurchase(w.id, 'invoice', inv.id, `Place of supply changed from ${stateLabel(inv.placeOfSupply) || 'none'} to ${stateLabel(site)}, the state of the site address`, null);
        }
      } else if (taxed && !site && (p || q) && inv.status === 'draft') needsAPerson.push({ firm: w.name, paper: 'draft invoice', client: inv.clientName, status: inv.status, says: stateLabel(inv.placeOfSupply), site: 'not in the address' });
      else if (taxed && inv.kind === 'tax' && inv.status !== 'draft') {
        const { quotation: other } = await placeConflicts(inv);
        if (other) needsAPerson.push({ firm: w.name, paper: inv.number, client: inv.clientName, status: inv.status, says: stateLabel(inv.placeOfSupply), quotation: quoteNumber(other.number, other.version, w.quotePrefix), quotationSays: stateLabel(other.place) });
      }
    }
  }
  // Until 23 Dec 2026 a project started from a quotation with no lead got the usual payment plan, not the one the client agreed.
  const otherSteps = [];
  for (const w of firms) {
    const jobs = await db.select({ p: project, q: quotation }).from(project).innerJoin(quotation, eq(quotation.projectId, project.id)).where(and(eq(project.workspaceId, w.id), eq(quotation.status, 'accepted'), sql`quotation_began(${quotation.workspaceId}, ${quotation.number}) <= ${project.createdAt}`));
    for (const { p, q } of jobs) {
      const agreed = stepsOfTerms(q.paymentTerms).map((x) => x.percent);
      const has = (await db.select({ percent: projectMilestone.percent }).from(projectMilestone).where(eq(projectMilestone.projectId, p.id)).orderBy(asc(projectMilestone.position))).map((x) => Number(x.percent));
      if (Math.abs(agreed.reduce((n, x) => n + x, 0) - 100) < 0.01 && has.length && agreed.join() !== has.join()) otherSteps.push({ firm: w.name, project: `P-${String(p.number).padStart(4, '0')}`, client: p.clientName, quotation: quoteNumber(q.number, q.version, w.quotePrefix), agreed: agreed.join(' / '), project_has: has.join(' / ') });
    }
  }
  return { applied: apply, fixed, needsAPerson, paymentStepsDiffer: otherSteps };
}
