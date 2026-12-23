import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { useSession } from '../session/SessionProvider';

export const chatChannels = ['whatsapp', 'instagram', 'messenger'] as const;
export type ChatChannel = (typeof chatChannels)[number];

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
  lastChannel: ChatChannel;
  unread: number;
  windowOpen: boolean;
}

export interface Thread {
  record: { kind: 'lead' | 'contact'; id: string; name: string; phone: string | null; ownerId: string | null; status: string | null; /** Its stage once it is in the pipeline. */ stageName: string | null; nextFollowUpAt: string | null; number: number | null };
  windowOpen: boolean;
  /** The app the person last wrote on. */
  channel: ChatChannel;
  chats: Array<{ id: string; channel: 'instagram' | 'messenger'; name: string | null; username: string | null; open: boolean; closedAt: string | null }>;
  messages: Array<{ id: string; kind: 'in' | 'out' | 'note'; channel: ChatChannel | null; inApp: boolean; /** Opened in the person's own WhatsApp; ArchCRM cannot see whether it was sent. */ opened: boolean; campaign: boolean; automation: boolean; body: string; at: string; by: string | null }>;
}

/** Conversations with unread client replies, for the menu badge; refreshed every 30 seconds. */
export function useInboxUnread() {
  const { can } = useSession();
  return useQuery({ queryKey: ['inbox', 'unread'], queryFn: () => api<{ unread: number }>('/api/inbox/unread'), enabled: can('leads.view'), refetchInterval: 30_000 });
}
