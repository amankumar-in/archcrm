// Types and helpers for invoices (GST tax invoices and proformas).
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
  history?: import('../pages/purchase/pickers').HistoryItem[];
  unbilledExpenses?: Array<{ id: string; number: number; date: string; description: string; costCode: string; amount: number; taxable: number; gstRate: number }>;
  items: InvoiceItem[];
  payments: Array<{ id: string; src?: 'p' | 'i'; number?: number | null; amount: number; tds?: number; bankCharges?: number; depositTo?: string | null; receivedOn: string; mode: string; reference: string | null; byName?: string | null }>;
  credits?: Array<{ id: string; number: string | null; total: number; status: InvoiceStatus; invoiceDate: string }>;
  debits?: Array<{ id: string; number: string | null; total: number; status: InvoiceStatus; invoiceDate: string }>;
  related?: Array<{ id: string; number: string | null; kind: InvoiceKind; status: InvoiceStatus }>;
  projectBilling?: { contract: number | null; invoicedOther: number; received: number; unapplied: number } | null;
  paid: number;
  credited: number;
  balance: number;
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

export const invoiceStatusAppearance: Record<string, 'default' | 'inprogress' | 'success' | 'removed' | 'moved'> = {
  draft: 'default',
  issued: 'inprogress',
  partly_paid: 'moved',
  paid: 'success',
  void: 'removed',
};

/** UPI payment link (any UPI app) for the amount still due. */
export function upiLink(upi: string, payee: string, amount: number, note: string) {
  const p = new URLSearchParams({ pa: upi, pn: payee.slice(0, 50), am: amount.toFixed(2), cu: 'INR', tn: note.slice(0, 60) });
  return `upi://pay?${p.toString()}`;
}
