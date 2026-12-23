import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { whatsappUrl } from './leads';
import type { WaStatus } from './whatsapp';

/**
 * What a WhatsApp button does. With the organization's number connected, a message is written and sent from here.
 * Without it, pressing opens that person's chat in WhatsApp: typing here first, only to send it there, helps nobody.
 */
export function useWhatsapp() {
  const q = useQuery({ queryKey: ['whatsapp'], queryFn: () => api<WaStatus>('/api/whatsapp') });
  const connected = Boolean(q.data?.account);
  return { connected, button: (phone: string, write: () => void) => (connected ? { onClick: write } : { href: whatsappUrl(phone), external: true }) };
}
