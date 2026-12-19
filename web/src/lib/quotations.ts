import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface QuoteItem {
  id?: string;
  section: string;
  description: string;
  hsnSac: string | null;
  unit: string;
  quantity: number;
  rate: number;
  discountPercent: number;
  gstRate: number;
  amount?: number;
}

export interface Quotation {
  id: string;
  number: number;
  version: number;
  dealId: string | null;
  contactId: string | null;
  title: string;
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'superseded';
  quoteDate: string;
  validUntil: string | null;
  placeOfSupply: string | null;
  clientName: string;
  clientAddress: string | null;
  clientGstin: string | null;
  clientPhone: string | null;
  notes: string | null;
  terms: string | null;
  paymentTerms: string | null;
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

export interface QuoteDetail {
  quotation: Quotation;
  items: QuoteItem[];
  versions: Array<{ id: string; version: number; status: string; total: number }>;
  rooms: Array<{ name: string; lengthFt: number | null; widthFt: number | null; heightFt: number | null }>;
  interState: boolean;
  firm: {
    name: string;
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

export const quoteNumber = (n: number, v: number) => `Q-${String(n).padStart(4, '0')}${v > 1 ? ` v${v}` : ''}`;

export const inr2 = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Signed money, "− ₹0.25" with a real minus sign, as on the discount line. */
export const inrSigned = (n: number) => (n < 0 ? `− ${inr2(-n)}` : inr2(n));

export interface LibraryItem {
  id: string;
  category: string;
  description: string;
  hsnSac: string | null;
  unit: string;
  rate: number;
  gstRate: number;
}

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
  sent: 'inprogress',
  accepted: 'success',
  rejected: 'removed',
  superseded: 'moved',
};
