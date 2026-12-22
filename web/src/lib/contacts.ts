import { useQuery } from '@tanstack/react-query';
import { labels } from '../labels';
import { api } from './api';

export interface ContactSummary {
  /** The firm's custom field values (Settings > Fields). */
  custom?: Record<string, unknown> | null;
  id: string;
  number: number;
  type: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  ownerId?: string | null;
  ownerName: string | null;
  createdAt: string;
  lastActivityAt?: string | null;
  leadCount?: number;
  dealCount?: number;
  projectCount?: number;
  tags?: string[];
  lifecycle?: string;
}

export interface Contact extends ContactSummary {
  /** The firm's custom field values (Settings > Fields). */
  custom?: Record<string, unknown> | null;
  altPhone: string | null;
  address: string | null;
  state: string | null;
  gstin: string | null;
  commissionPercent: number | null;
  notes: string | null;
  ownerId: string | null;
  /** Numbers of contacts merged into this one. */
  mergedNumbers?: number[];
}

/** What they are to the firm now (enquiry, client, past client). With no work yet, or for vendors, their type says it. */
export function contactStatus(x: { type: string; lifecycle?: string }, types: Array<{ key: string; label: string }>) {
  const life = x.lifecycle ?? 'other';
  if (life === 'vendor' || (life === 'other' && x.type !== 'client')) return types.find((t) => t.key === x.type)?.label ?? x.type;
  return labels.contactRecord.lifecycles[life] ?? life;
}

export const lifecycleAppearance: Record<string, 'success' | 'inprogress' | 'removed' | 'new' | 'default'> = { client: 'success', prospect: 'inprogress', enquiry: 'new', lost: 'removed' };

export const contactNumber = (n: number) => `C-${String(n).padStart(4, '0')}`;

export function useContactTypes() {
  return useQuery({
    queryKey: ['contact-options'],
    queryFn: () => api<{ types: Array<{ key: string; label: string }> }>('/api/contacts/options'),
    staleTime: Infinity,
  });
}
