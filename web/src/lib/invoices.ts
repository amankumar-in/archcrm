// Types and helpers for invoices (GST tax invoices and proformas).
import { labels } from '../labels';

export type InvoiceStatus = 'draft' | 'pending_approval' | 'issued' | 'partly_paid' | 'paid' | 'written_off' | 'void';
export type InvoiceKind = 'tax' | 'proforma' | 'credit_note' | 'debit_note' | 'retainer';

export interface InvoiceRow {
  id: string;
  kind: InvoiceKind;
  number: string | null;
  status: InvoiceStatus;
  clientName: string;
  projectId: string | null;
  projectName: string | null;
  invoiceDate: string;
  dueDate: string | null;
  total: number;
  paid: number;
  credited: number;
  balance: number;
  overdue: boolean;
  overdueDays?: number;
  dueToday?: boolean;
  viewedAt?: string | null;
  writeOffAmount?: number | null;
  /** The step of the project's payment schedule this invoice bills. */
  milestoneId?: string | null;
}

export interface InvoiceItem {
  id?: string;
  description: string;
  hsnSac: string | null;
  unit: string;
  quantity: number;
  rate: number;
  discountPercent: number;
  discountAmount?: number | null;
  gstRate: number;
  amount?: number;
}

export interface InvoiceDetail {
  /** Whether this person answers its approval. */
  canApprove: boolean;
  invoice: {
    id: string;
    branchId?: string | null;
    kind: InvoiceKind;
    number: string | null;
    status: InvoiceStatus;
    projectId?: string | null;
    contactId?: string | null;
    milestoneId?: string | null;
    proformaId?: string | null;
    creditForId?: string | null;
    creditReason?: string | null;
    clientName: string;
    clientAddress: string | null;
    siteAddress?: string | null;
    clientGstin: string | null;
    clientPhone: string | null;
    clientEmail: string | null;
    placeOfSupply: string | null;
    invoiceDate: string;
    dueDate: string | null;
    subtotal: number;
    discountTotal: number;
    taxable: number;
    cgst: number;
    sgst: number;
    igst: number;
    roundOff: number;
    total: number;
    notes: string | null;
    terms: string | null;
    voidReason: string | null;
    shared: boolean;
    viewedAt?: string | null;
    writtenOffOn?: string | null;
    writeOffAmount?: number | null;
    writeOffReason?: string | null;
    expectedPaymentDate?: string | null;
    reminderSentAt?: string | null;
    irn?: string | null;
    irnAckNo?: string | null;
    irnAckDate?: string | null;
    irnQr?: string | null;
    irnCancelledAt?: string | null;
    submittedBy?: string | null;
    approvedAt?: string | null;
  };
  online?: boolean;
  /** Retainer invoices of the same job that nobody has paid. */
  unpaidRetainers?: Array<{ id: string; number: string | null; total: number }>;
  history?: import('../pages/purchase/pickers').HistoryItem[];
  unbilledExpenses?: Array<{ id: string; number: number; date: string; description: string; costCode: string; amount: number; taxable: number; gstRate: number }>;
  items: InvoiceItem[];
  payments: Array<{ id: string; src?: 'p' | 'i'; number?: number | null; amount: number; tds?: number; bankCharges?: number; depositTo?: string | null; receivedOn: string; mode: string; reference: string | null; byName?: string | null }>;
  credits?: Array<{ id: string; number: string | null; total: number; status: InvoiceStatus; invoiceDate: string }>;
  debits?: Array<{ id: string; number: string | null; total: number; status: InvoiceStatus; invoiceDate: string }>;
  related?: Array<{ id: string; number: string | null; kind: InvoiceKind; status: InvoiceStatus; invoiceDate?: string }>;
  projectBilling?: { contract: number | null; invoicedOther: number; received: number; unapplied: number; /** Money on the project not on an invoice, by the payment step it was received for. */ held?: Array<{ label: string | null; amount: number }> } | null;
  paid: number;
  credited: number;
  balance: number;
  /** What the client is asked for: the balance less money they have on account. A draft counts the advance it will use. */
  ask: { due: number; account: number };
  /** Where its place of supply differs from the site's state or the accepted quotation (the team's page only). */
  place?: { billing: string | null; site: string | null; quotation: { id: string; number: number; version: number; place: string } | null } | null;
  overdue: boolean;
  interState: boolean;
  taxBreakup: Array<{ rate: number; taxable: number; cgst: number; sgst: number; igst: number; tax: number }>;
  project: { id: string; name: string; number: number } | null;
  firm: {
    name: string;
    invoiceTemplate?: 'standard' | 'compact' | 'detailed';
    branchName?: string | null;
    legalName: string | null;
    gstin: string | null;
    pan: string | null;
    addressLine: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    phone: string | null;
    email: string | null;
    website: string | null;
    hasLogo: boolean;
    gstRates: number[];
    bank: { name: string | null; number: string | null; ifsc: string | null; bank: string | null; branch: string | null; upi: string | null };
  };
}

/** How an invoice stands, in one word and one colour, the same on the list, its own page and a project. */
export function invoiceState(x: { status: string; overdue?: boolean; overdueDays?: number; paid?: number; credited?: number }): { label: string; look: 'default' | 'success' | 'removed' | 'moved' } {
  const t = labels.invoices;
  if (x.overdue) return { label: x.overdueDays ? t.overdueBy(x.overdueDays) : t.overdue, look: 'removed' };
  // Settled by a credit note, not by money: it is closed, but nobody paid it.
  if (x.status === 'paid' && !x.paid && x.credited) return { label: t.creditedState, look: 'default' };
  return { label: t.status[x.status] ?? x.status, look: x.status === 'paid' ? 'success' : x.status === 'pending_approval' ? 'moved' : 'default' };
}

/** UPI payment link (any UPI app) for the amount still due. */
export function upiLink(upi: string, payee: string, amount: number, note: string) {
  const p = new URLSearchParams({ pa: upi, pn: payee.slice(0, 50), am: amount.toFixed(2), cu: 'INR', tn: note.slice(0, 60) });
  return `upi://pay?${p.toString()}`;
}
