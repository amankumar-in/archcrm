import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface Branch {
  id: string;
  name: string;
  code: string | null;
  isPrimary: boolean;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  /** What its invoices show: its own GSTIN, or the organization's when they are in the same state. */
  printsGstin: string | null;
  closedAt: string | null;
  people: number;
}

const NONE: Branch[] = [];

/** The organization's offices. Until a second one is added there are none, and nothing about branches is shown. */
export function useBranches() {
  const q = useQuery({ queryKey: ['branches'], queryFn: () => api<{ branches: Branch[] }>('/api/branches'), staleTime: 5 * 60_000 });
  const branches = q.data?.branches ?? NONE;
  return {
    loading: q.isPending,
    error: q.error,
    branches,
    several: branches.length > 1,
    nameOf: (id: string | null | undefined) => branches.find((b) => b.id === id)?.name ?? '',
  };
}
