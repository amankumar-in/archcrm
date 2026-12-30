import type { DesignLine } from './design-list';
import { labels } from '../labels';
import { formatFeetInches } from './measure';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api, openUnsaved } from './api';
import type { WardrobePlan } from './wardrobe';

export interface QuoteItem {
  id?: string;
  section: string;
  description: string;
  material?: string | null;
  brand?: string | null;
  finish?: string | null;
  product?: string | null;
  designLineId?: string | null;
  visitItemId?: string | null;
  visitSeed?: string | null;
  libraryItemId?: string | null;
  details?: string | null;
  lengthFt?: number | null;
  widthFt?: number | null;
  optional?: boolean;
  selected?: boolean;
  hsnSac: string | null;
  unit: string;
  quantity: number;
  rate: number;
  discountPercent: number;
  discountAmount?: number | null;
  clientQty?: boolean;
  gstRate: number;
  amount?: number;
}

export interface Quotation {
  /** The design's material list as last brought in. */
  designSnapshot?: DesignLine[] | null;
  /** The words the client confirms; empty on one accepted before there were any. */
  confirmation?: string | null;
  branchId?: string | null;
  id: string;
  number: number;
  version: number;
  dealId: string | null;
  contactId: string | null;
  title: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'sent' | 'accepted' | 'rejected' | 'superseded';
  quoteDate: string;
  validUntil: string | null;
  placeOfSupply: string | null;
  /** A person picked the state. Otherwise it is read from the site address. */
  placeChosen?: boolean;
  clientName: string;
  clientAddress: string | null;
  clientGstin: string | null;
  clientPhone: string | null;
  clientEmail?: string | null;
  siteAddress?: string | null;
  scope?: string | null;
  discountType?: 'percent' | 'amount';
  discountValue?: number;
  adjustment?: number;
  reverseCharge?: boolean;
  shipping?: number;
  shippingGstRate?: number;
  retainerPercent?: number | null;
  shareExpiresOn?: string | null;
  shared?: boolean;
  invoicedAt?: string | null;
  approvedAt?: string | null;
  signedName?: string | null;
  signature?: string | null;
  signedAt?: string | null;
  updatedAt?: string;
  plans?: { kitchen?: unknown; wardrobes?: WardrobePlan[] } | null;
  notes: string | null;
  terms: string | null;
  paymentTerms: string | null;
  workTypeId: string | null;
  tierId: string | null;
  projectId?: string | null;
  leadId?: string | null;
  area: number | null;
  templateId: string | null;
  referenceNumber: string | null;
  salespersonId: string | null;
  viewedAt: string | null;
  sentAt: string | null;
  decidedAt: string | null;
  workTypeName?: string | null;
  tierName?: string | null;
  areaBasis?: 'built_up' | 'carpet' | 'plot' | null;
  salespersonName?: string | null;
  subtotal: number;
  discountTotal: number;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  roundOff: number;
  total: number;
  createdByName?: string | null;
}

/** What a client has paid and what is asked of them now, worked out by the server. */
export interface ClientMoney {
  steps: Array<{ label: string; percent: number; amount: number; received: number; due: boolean; by?: string | null }>;
  received: number;
  refunded?: number;
  due: number;
  cancelled: boolean;
  running?: boolean;
}

export interface QuoteDetail {
  quotation: Quotation;
  items: QuoteItem[];
  /** On a client's old link: the token of the newer version they have been sent. */
  newer?: string | null;
  /** Whether this person answers its approval. */
  canApprove: boolean;
  versions: Array<{ id: string; version: number; status: string; total: number }>;
  rooms: Array<{ name: string; lengthFt: number | null; widthFt: number | null; heightFt: number | null }>;
  interState: boolean;
  /** Once accepted: each payment step with what has come in, and what is left to pay now. */
  money?: ClientMoney | null;
  /** Extra work on a project already running: agreed, billed and paid on its own. */
  extra?: boolean;
  /** The state the site address is in, for the team. */
  site?: string | null;
  firm: {
    quoteTemplate?: 'standard' | 'compact' | 'detailed';
    quoteAccent?: string;
    quoteHideZero?: boolean;
    quotePrefix?: string;
    firmType?: string;
    name: string;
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
    dealValueIncludesGst: boolean;
    bank: { name: string | null; number: string | null; ifsc: string | null; bank: string | null; branch: string | null; upi: string | null };
  };
}

/** The firm's quote number prefix (Settings > Quotations), set when the workspace or a shared quote loads. */
let quotePrefix = 'Q';
export const setQuotePrefix = (p: string | null | undefined) => {
  quotePrefix = p || 'Q';
};
// Numbers above this carry the year, the lead's code and the count within the lead (see the API's quote-number).
const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const BLOCK = 110_000_000;
export const quoteNumber = (n: number, v: number) => {
  const rev = v > 1 ? ` v${v}` : '';
  if (n < BLOCK) return `${quotePrefix}-${String(n).padStart(4, '0')}${rev}`;
  const year = 2024 + Math.floor(n / BLOCK);
  const c = Math.floor((n % BLOCK) / 100);
  const code = [3, 2, 1, 0].map((i) => LETTERS[Math.floor(c / LETTERS.length ** i) % LETTERS.length]).join('');
  return `${quotePrefix}/${String(year % 100).padStart(2, '0')}${String((year + 1) % 100).padStart(2, '0')}/${code}-${String(n % 100).padStart(2, '0')}${rev}`;
};

export const inr2 = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Signed money, "− ₹0.25" with a real minus sign, as on the discount line. */
/** Rupees in full for lists and headings: paise only where there are any. */
export const inrFull = (n: number) => (Number.isInteger(Math.round(n * 100) / 100) ? `₹${Math.round(n).toLocaleString('en-IN')}` : inr2(n));
export const inrSigned = (n: number) => (n < 0 ? `− ${inr2(-n)}` : inr2(n));

export interface LibraryItem {
  id: string;
  category: string;
  material: string | null;
  brand: string | null;
  tierId: string | null;
  workTypeId: string | null;
  preferred: boolean;
  description: string;
  sku: string | null;
  hsnSac: string | null;
  unit: string;
  rate: number;
  purchaseRate: number | null;
  /** Who the firm buys it from. Empty for people who cannot see cost prices. */
  vendorId: string | null;
  vendorName: string | null;
  productUrl: string | null;
  leadDays: number | null;
  gstRate: number;
  active: boolean;
}

export interface WorkType {
  id: string;
  name: string;
  areaBasis: 'built_up' | 'carpet' | 'plot';
  sac: string | null;
  gstRate: number;
  position: number;
  active: boolean;
}
export interface Tier {
  id: string;
  name: string;
  description: string | null;
  position: number;
  active: boolean;
}
export interface TierRate {
  workTypeId: string;
  tierId: string;
  ratePerSqft: number;
  inclusions: string | null;
}
export interface TemplateSummary {
  id: string;
  name: string;
  workTypeId: string | null;
  description: string | null;
  title: string | null;
  notes: string | null;
  terms: string | null;
  paymentTerms: string | null;
  validDays: number;
  active: boolean;
  lineCount: number;
  sections: string[];
  updatedAt: string;
}
export interface TemplateLine {
  section: string;
  material: string | null;
  description: string;
  hsnSac: string | null;
  unit: string;
  quantityBasis: 'fixed' | 'per_sqft';
  quantity: number;
  rate: number;
  gstRate: number;
}
export interface Catalogue {
  /** False for those without quotations: the same items, with no rates. */
  priced?: boolean;
  workTypes: WorkType[];
  tiers: Tier[];
  rates: TierRate[];
  items: LibraryItem[];
  templates: TemplateSummary[];
}

export function useQuoteCatalogue(enabled = true) {
  return useQuery({ queryKey: ['quote-catalogue'], queryFn: () => api<Catalogue>('/api/quote-catalogue'), enabled, staleTime: 60_000 });
}

/** The catalogue item for a material at a tier: the tier's preferred brand, any brand of the tier, else an any-tier item. Same rule as the API. */
export function pickForTier(items: LibraryItem[], material: string, tierId: string | null) {
  const same = items.filter((i) => i.active && i.material === material);
  const inTier = same.filter((i) => i.tierId === tierId);
  return inTier.find((i) => i.preferred) ?? inTier[0] ?? same.find((i) => i.tierId === null) ?? (tierId ? undefined : same[0]);
}

/** Brands that can stand in for a material: the tier's first, then the rest. */
export function brandsFor(items: LibraryItem[], material: string, tierId: string | null) {
  return items
    .filter((i) => i.active && i.material === material)
    .sort((a, b) => Number(b.tierId === tierId) - Number(a.tierId === tierId) || Number(b.preferred) - Number(a.preferred) || a.rate - b.rate);
}

export const rateFor = (rates: TierRate[], workTypeId: string | null, tierId: string | null) =>
  rates.find((r) => r.workTypeId === workTypeId && r.tierId === tierId);

/** Effective status as Zoho shows it: a sent quotation past its date is Expired; one the client opened is Viewed. */
export function displayStatus(q: { status: string; validUntil: string | null; viewedAt?: string | null; invoicedAt?: string | null }, today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)) {
  if (q.status === 'accepted' && q.invoicedAt) return 'invoiced';
  if (q.status === 'sent' && q.validUntil && q.validUntil < today) return 'expired';
  if (q.status === 'sent' && q.viewedAt) return 'viewed';
  return q.status;
}

export const inr0 = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export function useQuoteLibrary(enabled = true) {
  return useQuery({ queryKey: ['quote-items'], queryFn: () => api<{ items: LibraryItem[] }>('/api/quote-items'), enabled });
}

/** Floor area of a measured room in sq ft, when both sides are known. */
export const roomArea = (r: { lengthFt: number | null; widthFt: number | null }) =>
  r.lengthFt && r.widthFt ? Math.round(Number(r.lengthFt) * Number(r.widthFt) * 100) / 100 : null;

export function useQuoteOptions() {
  return useQuery({
    queryKey: ['quote-options'],
    queryFn: () =>
      api<{ units: Array<{ key: string; label: string }>; gstRates: number[]; allGstRates: number[]; defaultTerms: string; defaultPaymentTerms: string }>('/api/quotations/options'),
    staleTime: Infinity,
  });
}

export const statusAppearance: Record<string, 'default' | 'inprogress' | 'success' | 'removed' | 'moved'> = {
  draft: 'default',
  pending_approval: 'moved',
  approved: 'default',
  invoiced: 'success',
  sent: 'inprogress',
  viewed: 'inprogress',
  expired: 'moved',
  accepted: 'success',
  rejected: 'removed',
  superseded: 'moved',
};

/** "New quotation" from anywhere: opens the draft; it is stored when something is typed. From a deal, lead or project, the client is filled in. */
export function useNewQuote() {
  const navigate = useNavigate();
  return async (from: { dealId?: string; leadId?: string; projectId?: string; visitId?: string; contactId?: string; changeOrderId?: string } = {}) => {
    navigate(`/app/quotations/${await openUnsaved('quotations', '/api/quotations', from)}`);
  };
}

/** One-line address: line breaks become commas ("Flat 4, Pune 411038\nKothrud" → "Flat 4, Pune 411038, Kothrud"). */
/** An address on one line. Parts a later line repeats ("Kothrud, Pune" after "Paud Road, Kothrud, Pune 411038") are left out. */
export function oneLineAddress(a: string | null | undefined) {
  const parts: string[] = [];
  for (const piece of (a ?? '').split(/\s*(?:[\r\n]+|,)\s*/)) {
    const p = piece.trim().replace(/,$/, '');
    if (!p) continue;
    const esc = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[\\s,])${esc}($|[\\s,])`, 'i').test(parts.join(', '))) continue;
    parts.push(p);
  }
  return parts.join(', ');
}

/** A room's size is said on the first line drafted from it, not under every line of that room. */
export const detailsOnce = (lines: Array<{ details?: string | null }>, n: number) => {
  const d = lines[n]?.details;
  return d && d.startsWith('Room ') && lines.slice(0, n).some((x) => x.details === d) ? null : d;
};
/** The make and finish the client is approving, said under the line. */
export const specOf = (i: { material?: string | null; designLineId?: string | null; brand?: string | null; product?: string | null; finish?: string | null }) => [i.designLineId && i.material && `${labels.materialList.col.material}: ${i.material}`, i.brand && `${labels.quotes.brand}: ${i.brand}`, i.product && `${labels.materialList.col.product}: ${i.product}`, i.finish && `${labels.quotes.finishCode}: ${i.finish}`].filter(Boolean).join(' · ');
/** A line's size beside its quantity, only where the two agree: a room's walls or a wardrobe's front are worked out another way. */
export const sizeOf = (i: { lengthFt?: number | string | null; widthFt?: number | string | null; quantity: number | string; details?: string | null }) =>
  i.lengthFt && i.widthFt && !/^Room /.test(i.details ?? '') && Math.abs(Number(i.lengthFt) * Number(i.widthFt) - Number(i.quantity)) < 0.5 ? `${formatFeetInches(Number(i.lengthFt))} × ${formatFeetInches(Number(i.widthFt))}` : null;
