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
  rooms: Array<{ name: string; lengthFt: number | null; widthFt: number | null }>;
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
    bank: { name: string | null; number: string | null; ifsc: string | null; bank: string | null; branch: string | null; upi: string | null };
  };
}

export const quoteNumber = (n: number, v: number) => `Q-${String(n).padStart(4, '0')}${v > 1 ? ` v${v}` : ''}`;

export const inr2 = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function useQuoteOptions() {
  return useQuery({
    queryKey: ['quote-options'],
    queryFn: () =>
      api<{ units: Array<{ key: string; label: string }>; gstRates: number[]; defaultTerms: string; defaultPaymentTerms: string }>('/api/quotations/options'),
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
