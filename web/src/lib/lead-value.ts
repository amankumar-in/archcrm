import { labels } from '../labels';

/** A lead's value is before GST or with it (Organization details); a contract is always with GST. Mirrors api/src/lib/lead-value.ts. */
type Firm = { dealValueIncludesGst?: boolean } | null | undefined;

export const contractFromLead = (w: Firm, value: number) => (w?.dealValueIncludesGst ? value : Math.round(value * 1.18));
export const leadValueOf = (w: Firm, q: { total: number; taxable: number }) => Math.round(w?.dealValueIncludesGst ? q.total : q.taxable);
/** "before GST" or "with GST", said beside every total of lead values. */
export const leadValueBasis = (w: Firm) => (w?.dealValueIncludesGst ? labels.jobBooking.withGst : labels.jobBooking.beforeGst);
