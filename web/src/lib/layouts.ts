import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export type LayoutObject = 'lead' | 'contact' | 'deal' | 'project';

/** The person's role layout: shown(key) is false for a field their role leaves off this kind of page. */
export function useLayout(object: LayoutObject) {
  const q = useQuery({ queryKey: ['layouts-mine'], queryFn: () => api<{ hidden: Record<LayoutObject, string[]> }>('/api/layouts/mine'), staleTime: 60_000 });
  const hidden = new Set(q.data?.hidden[object] ?? []);
  return (key: string) => !hidden.has(key);
}
