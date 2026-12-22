import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { OrgTeam } from './people';
import type { Member } from './types';

export interface Option {
  key: string;
  label: string;
}

export interface LeadOptions {
  statuses: Option[];
  unqualifiedReasons: Option[];
  priorities: Option[];
  sources: Option[];
  services: Option[];
  propertyTypes: Option[];
  propertyStatuses: Option[];
  configurations: Option[];
  budgets: Option[];
  /** The choices for this kind of organization; the lists above hold every one, to read what is on a lead. */
  offered: { services: Option[]; propertyTypes: Option[]; propertyStatuses: Option[]; budgets: Option[] };
  callOutcomes: Option[];
}

export interface LeadSummary {
  branchId?: string | null;
  /** The firm's custom field values (Settings > Fields). */
  custom?: Record<string, unknown> | null;
  id: string;
  number: number;
  name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  locality: string | null;
  source: string;
  service: string | null;
  configuration: string | null;
  budget: string | null;
  status: string;
  priority: string;
  ownerId: string | null;
  ownerName: string | null;
  nextFollowUpAt: string | null;
  createdAt: string;
  /** Past the firm's first-response time limit and still not contacted. */
  responseLate?: boolean;
  responseLateAt?: string | null;
}

export interface Lead extends LeadSummary {
  /** The firm's custom field values (Settings > Fields). */
  custom?: Record<string, unknown> | null;
  reengageOn?: string | null;
  closeNote?: string | null;
  returnedFromLeadId?: string | null;
  altPhone: string | null;
  email: string | null;
  sourceDetail: string | null;
  propertyType: string | null;
  propertyStatus: string | null;
  carpetArea: number | null;
  possessionDate: string | null;
  unqualifiedReason: string | null;
  requirements: string | null;
  referredById: string | null;
  contactId: string | null;
  createdBy: string | null;
  updatedAt: string;
  leadSourceId: string | null;
  externalId: string | null;
  isTest: boolean;
  campaign: string | null;
  adSet: string | null;
  adName: string | null;
  formName: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  landingPage: string | null;
  referrer: string | null;
  clickId: string | null;
  /** The ad itself, as the client saw it. */
  ad: { headline: string | null; body: string | null; url: string | null; image: string | null } | null;
}

export interface LeadActivity {
  id: string;
  type: 'note' | 'call' | 'email' | 'whatsapp' | 'instagram' | 'messenger' | 'meeting' | 'created' | 'status' | 'owner' | 'enquiry';
  body: string;
  outcome?: string | null;
  createdAt: string;
  authorName: string | null;
}

export interface Duplicate {
  id: string;
  number: number;
  name: string | null;
  ownerName: string | null;
  status?: string | null;
  canOpen: boolean;
}

export function useLeadOptions() {
  return useQuery({ queryKey: ['lead-options', 'offered'], queryFn: () => api<LeadOptions>('/api/leads/options'), staleTime: Infinity });
}

export function useMembers() {
  return useQuery({ queryKey: ['members'], queryFn: () => api<{ members: Member[]; teams: OrgTeam[]; sees: string[] | null }>('/api/members') });
}

/** The statuses to choose from: "Qualified" is no longer one, and what is still in it reads as Contacted. */
export const statusChoices = (options: LeadOptions | undefined) => (options?.statuses ?? []).filter((x) => x.key !== 'qualified');

export const labelOf = (list: Option[] | undefined, key: string | null | undefined) =>
  (key && list?.find((o) => o.key === key)?.label) || key || '';

export const leadNumber = (n: number) => `L-${String(n).padStart(4, '0')}`;

/** +919876543210 → +91 98765 43210 */
export function formatPhone(phone: string | null | undefined) {
  if (!phone) return '';
  // Mobiles (6-9) as +91 98765 43210; landlines keep the 0 + area code form people know: 020 2567 1234.
  const mobile = /^\+91([6-9]\d{4})(\d{5})$/.exec(phone);
  if (mobile) return `+91 ${mobile[1]} ${mobile[2]}`;
  const landline = /^\+91([1-5]\d{9})$/.exec(phone);
  if (landline) {
    const d = landline[1]!;
    const metro = /^(11|20|22|33|40|44|79|80)/.test(d); // 2-digit area codes
    return metro ? `0${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}` : `0${d.slice(0, 3)} ${d.slice(3)}`;
  }
  return phone;
}

/** WhatsApp click-to-chat link (digits only, with country code). */
export const whatsappUrl = (phone: string | null | undefined) => `https://wa.me/${(phone ?? '').replace(/\D/g, '')}`;

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const dateYearFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

export function formatDate(value: string | Date) {
  const d = new Date(value);
  return d.getFullYear() === new Date().getFullYear() ? dateFmt.format(d) : dateYearFmt.format(d);
}

/** Full date with year, for printed documents. */
export const formatFullDate = (value: string | Date) => dateYearFmt.format(new Date(value));

export function formatDateTime(value: string | Date) {
  const d = new Date(value);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const day = same(d, today) ? 'Today' : same(d, tomorrow) ? 'Tomorrow' : same(d, yesterday) ? 'Yesterday' : formatDate(d);
  return `${day}, ${timeFmt.format(d)}`;
}

export const isOverdue = (value: string | null) => Boolean(value && new Date(value) < new Date());

/** Value for <input type="datetime-local"> in the browser's time zone. */
export function toLocalInput(value: string | null) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);

// No purple (ADS "new") anywhere: Aman's rule.
export const statusAppearance: Record<string, 'default' | 'inprogress' | 'moved' | 'removed' | 'success'> = {
  new: 'inprogress',
  attempting: 'moved',
  // Colour by meaning: blue = new, amber = needs you, green = moved forward, grey = everything neutral. Red is kept for late.
  contacted: 'default',
  qualified: 'success',
  unqualified: 'default',
  converted: 'success',
};

export const priorityAppearance: Record<string, 'removed' | 'moved' | 'default' | 'inprogress'> = {
  hot: 'removed',
  warm: 'moved',
  cold: 'inprogress',
};

/** "3 days ago", "just now": one relative time for every record in the app. */
export function timeAgo(iso: string) {
  const mins = Math.max(1, Math.round((new Date().getTime() - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return mins === 1 ? '1 minute' : `${mins} minutes`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return hours === 1 ? '1 hour' : `${hours} hours`;
  const days = Math.round(hours / 24);
  return days === 1 ? '1 day' : `${days} days`;
}
