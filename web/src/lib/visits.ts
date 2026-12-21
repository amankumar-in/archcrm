import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface VisitSummary {
  id: string;
  number: number;
  contactName: string;
  contactPhone: string | null;
  purpose: string;
  scheduledAt: string;
  durationMinutes: number;
  address: string | null;
  mapsUrl: string | null;
  status: 'scheduled' | 'checked_in' | 'completed' | 'cancelled' | 'no_show';
  assignedTo: string | null;
  assignedName: string | null;
  leadId: string | null;
  dealId: string | null;
}

export interface Visit extends VisitSummary {
  /** The firm's custom field values (Settings > Fields). */
  custom?: Record<string, unknown> | null;
  checkInAt: string | null;
  checkInLat: number | null;
  checkInLng: number | null;
  checkOutAt: string | null;
  outcome: string | null;
  nextStep: string | null;
  instructions: string | null;
  result: string | null;
  landmark: string | null;
  gateNote: string | null;
  bhk: string | null;
  superBuiltUpSqft: number | null;
}

export interface Room {
  id: string;
  name: string;
  lengthFt: number | null;
  widthFt: number | null;
  heightFt: number | null;
  notes: string | null;
  inCarpet: boolean;
}

export const visitNumber = (n: number) => `SV-${String(n).padStart(4, '0')}`;

export function useVisitOptions() {
  return useQuery({
    queryKey: ['visit-options'],
    queryFn: () => api<{ purposes: Array<{ key: string; label: string }> }>('/api/site-visits/options'),
    staleTime: Infinity,
  });
}

/** Directions: the saved Maps link, or a Google Maps search for the address. */
export function directionsUrl(v: { mapsUrl: string | null; address: string | null }) {
  if (v.mapsUrl) return v.mapsUrl;
  if (v.address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.address)}`;
  return null;
}

export const statusAppearance: Record<string, 'default' | 'inprogress' | 'success' | 'removed' | 'moved'> = {
  scheduled: 'default',
  checked_in: 'inprogress',
  completed: 'success',
  cancelled: 'removed',
  no_show: 'moved',
};
