import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { useSession } from '../session/SessionProvider';

export interface Conversation {
  kind: 'lead' | 'contact';
  id: string;
  name: string;
  phone: string | null;
  ownerId: string | null;
  ownerName: string | null;
  status: string | null;
  lastAt: string;
  lastBody: string;
  lastIn: boolean;
  unread: number;
  windowOpen: boolean;
}

export interface Thread {
  record: { kind: 'lead' | 'contact'; id: string; name: string; phone: string | null; ownerId: string | null; status: string | null; nextFollowUpAt: string | null; number: number | null };
  windowOpen: boolean;
  messages: Array<{ id: string; kind: 'in' | 'out' | 'note'; body: string; at: string; by: string | null }>;
}

/** Conversations with unread client replies, for the menu badge; refreshed every 30 seconds. */
export function useInboxUnread() {
  const { can } = useSession();
  return useQuery({ queryKey: ['inbox', 'unread'], queryFn: () => api<{ unread: number }>('/api/inbox/unread'), enabled: can('leads.view'), refetchInterval: 30_000 });
}
