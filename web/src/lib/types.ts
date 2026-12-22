export interface User {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  roleName: string;
}

export interface Workspace {
  id: string;
  name: string;
  /** First-response time limit for new leads, in minutes (null: none). */
  leadResponseMinutes?: number | null;
  /** Automatic payment reminders: days from the due date. */
  reminderDays?: number[];
  firmType: string;
  city: string | null;
  legalName: string | null;
  gstin: string | null;
  pan: string | null;
  addressLine: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  bankName: string | null;
  bankBranch: string | null;
  upiId: string | null;
  gstRates?: number[];
  dealValueIncludesGst?: boolean;
  googleReviewUrl?: string | null;
  poApprovalLimit?: number | null;
  expenseApprovalLimit?: number | null;
  invoiceApprovalLimit?: number | null;
  invoiceTemplate?: 'standard' | 'compact' | 'detailed';
  quotePrefix?: string;
  quoteNextNumber?: number | null;
  quoteValidityDays?: number;
  quoteClientAccept?: boolean;
  quoteEditAccepted?: boolean;
  quoteAutoInvoice?: 'none' | 'draft' | 'issue';
  quoteHideZero?: boolean;
  quoteTemplate?: 'standard' | 'compact' | 'detailed';
  quoteAccent?: string;
  portal?: { welcome?: string | null; accent?: string | null; hide?: string[] };
  quoteApprovalLimit?: number | null;
  quoteMaxDiscount?: number | null;
  defaultQuoteNotes?: string | null;
  defaultQuoteTerms?: string | null;
  logoKey: string | null;
}

export interface MyRole {
  id: string;
  key: string;
  name: string;
  recordAccess: 'own' | 'team' | 'branch' | 'all';
}

export interface Member {
  id: string;
  userId: string;
  name: string;
  email: string;
  image: string | null;
  status: 'active' | 'deactivated';
  roleId: string;
  roleName: string;
  roleKey: string;
  /** Who they report to: the person chosen, or else their team's lead. */
  managerId: string | null;
  setManagerId: string | null;
  teamIds: string[];
  branchId: string | null;
}

export interface Role {
  id: string;
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
  recordAccess: 'own' | 'team' | 'branch' | 'all';
  memberCount: number;
}

export interface PermissionCatalog {
  actions: string[];
  modules: Array<{ key: string; label: string; actions: string[] }>;
  admin: Array<{ key: string; label: string }>;
  recordAccess: Array<{ key: 'own' | 'team' | 'branch' | 'all'; label: string; description: string }>;
}

export interface Invitation {
  id: string;
  email: string;
  roleId: string;
  roleName: string;
  token: string;
  expiresAt: string;
}

export interface FirmType {
  key: string;
  label: string;
}
