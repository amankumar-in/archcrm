export interface PoRow {
  declinedAt?: string | null;
  /** What the vendor last said is done. */
  percent?: number | null;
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
  referenceNumber?: string | null;
  /** The first line on the order, and how many more. */
  itemSummary?: string | null;
  billedStatus?: 'unbilled' | 'partly' | 'billed';
  vendorDeliveryDate?: string | null;
}

export type PoStatus = 'draft' | 'pending_approval' | 'sent' | 'partly_received' | 'received' | 'cancelled';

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
  billedQty?: number;
  cancelledQty?: number;
  rateEstimated?: boolean;
  quotationItemId?: string | null;
}

/** Progress the vendor posted on their link. */
export interface VendorUpdate {
  id: string;
  percent: number;
  note: string | null;
  byName: string;
  createdAt: string;
  photos: string[];
}

export interface PoDetail {
  vendorEmail?: string | null;
  order: {
    id: string;
    number: number;
    projectId: string | null;
    vendorId: string | null;
    vendorName: string;
    vendorGstin: string | null;
    branchId?: string | null;
    vendorPhone: string | null;
    vendorState: string | null;
    status: PoStatus;
    orderDate: string;
    expectedDate: string | null;
    deliveryAddress: string | null;
    locationId?: string | null;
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
    declinedAt?: string | null;
    declineReason?: string | null;
    referenceNumber?: string | null;
    approvedAt?: string | null;
  };
  items: Array<PoItem & { id: string; receivedQty: number }>;
  updates?: VendorUpdate[];
  receipts: Array<{ id: string; receivedOn: string; challanNumber: string | null; vehicleNumber?: string | null; ewayBillNumber?: string | null; lines: Array<{ itemId: string; quantity: number; rejected?: number }>; notes: string | null; byName: string | null; photos: string[] }>;
  project: { id: string; name: string; number: number } | null;
  location?: { id: string; name: string } | null;
  firm: import('./quotations').QuoteDetail['firm'];
  interState: boolean;
  seeCosts: boolean;
  history: import('../pages/purchase/pickers').HistoryItem[];
  bills: Array<{ id: string; number: number; vendorBillNumber: string | null; billDate: string; status: string; total: number; paid: number; tdsAmount: number }>;
  advances: Array<{ id: string; number: number; date: string; amount: number; mode: string | null; reference: string | null; used: number; refunded: number }>;
  approval: { limit: number | null; approvedByName: string | null; canApprove: boolean };
}

export const poNumber = (n: number) => `PO-${String(n).padStart(4, '0')}`;

// Green is done and amber needs someone today. The rest is grey: blue is for things to press.
export const statusAppearance: Record<string, 'default' | 'success' | 'moved'> = {
  draft: 'default',
  pending_approval: 'moved',
  sent: 'default',
  partly_received: 'default',
  received: 'success',
  cancelled: 'default',
};
