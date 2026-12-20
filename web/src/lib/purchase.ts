export interface PoRow {
  id: string;
  number: number;
  vendorName: string;
  projectId: string | null;
  projectName: string | null;
  status: PoStatus;
  orderDate: string;
  expectedDate: string | null;
  total: number | null;
  taxable: number | null;
}

export type PoStatus = 'draft' | 'sent' | 'partly_received' | 'received' | 'cancelled';

export interface PoItem {
  id?: string;
  description: string;
  hsnSac: string | null;
  unit: string;
  quantity: number;
  rate: number | null;
  discountPercent: number | null;
  gstRate: number;
  amount?: number | null;
  receivedQty?: number;
}

export interface PoDetail {
  order: {
    id: string;
    number: number;
    projectId: string | null;
    vendorId: string | null;
    vendorName: string;
    vendorGstin: string | null;
    vendorPhone: string | null;
    vendorState: string | null;
    status: PoStatus;
    orderDate: string;
    expectedDate: string | null;
    deliveryAddress: string | null;
    notes: string | null;
    terms: string | null;
    subtotal: number | null;
    discountTotal: number | null;
    taxable: number | null;
    cgst: number | null;
    sgst: number | null;
    igst: number | null;
    roundOff: number | null;
    total: number | null;
    acknowledgedAt?: string | null;
    acknowledgedBy?: string | null;
    vendorDeliveryDate?: string | null;
  };
  items: Array<PoItem & { id: string; receivedQty: number }>;
  receipts: Array<{ id: string; receivedOn: string; challanNumber: string | null; lines: Array<{ itemId: string; quantity: number; rejected?: number }>; notes: string | null; byName: string | null; photos: string[] }>;
  project: { id: string; name: string; number: number } | null;
  firm: import('./quotations').QuoteDetail['firm'];
  interState: boolean;
  seeCosts: boolean;
}

export const poNumber = (n: number) => `PO-${String(n).padStart(4, '0')}`;

export const statusAppearance: Record<string, 'default' | 'inprogress' | 'success' | 'removed' | 'moved'> = {
  draft: 'default',
  sent: 'inprogress',
  partly_received: 'moved',
  received: 'success',
  cancelled: 'removed',
};
