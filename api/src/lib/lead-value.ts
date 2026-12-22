// A lead's value is before GST or with it, as the firm chose in Organization details. A project's contract, its payment
// schedule and every invoice are always with GST. These two are the only way from one to the other.
import type { workspace } from '../db/schema/index.js';

type Firm = Pick<typeof workspace.$inferSelect, 'dealValueIncludesGst'>;

/** GST on interior work when no quotation says otherwise (the same 18% invoices and the project's margin use). */
const GST = 0.18;

/** What the client pays in all, from a lead's value. */
export const contractFromLead = (w: Firm, value: number) => (w.dealValueIncludesGst ? value : Math.round(value * (1 + GST)));

/** A lead's value, from what a quotation comes to. */
export const leadValueOf = (w: Firm, q: { total: number; taxable: number }) => Math.round(w.dealValueIncludesGst ? q.total : q.taxable);

/** A lead's value, from a project's contract with no quotation behind it. */
export const leadValueFromContract = (w: Firm, contract: number) => (w.dealValueIncludesGst ? contract : Math.round(contract / (1 + GST)));
