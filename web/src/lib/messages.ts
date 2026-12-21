import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface MessageTemplate {
  id: string;
  name: string;
  channel: 'whatsapp' | 'email';
  subject: string | null;
  body: string;
  starter: boolean;
}

export const useMessageTemplates = () => useQuery({ queryKey: ['message-templates'], queryFn: () => api<{ templates: MessageTemplate[] }>('/api/message-templates'), staleTime: 60_000 });

const FIELD = /\{\{\s*([a-z_]+)\s*\}\}/g;

/**
 * Fill {{first_name}} and the other merge fields. A sentence (or line) whose field has nothing to fill is left out,
 * so "You can also call me on {{my_phone}}." never goes out as "call me on ."
 */
export function fillTemplate(text: string, vars: Record<string, string | null | undefined>) {
  const empty = (part: string) => [...part.matchAll(FIELD)].some((m) => !vars[m[1]!]?.trim());
  return text
    .split('\n')
    .map((line) => {
      if (!FIELD.test(line)) return line;
      FIELD.lastIndex = 0;
      const sentences = line.split(/(?<=[.!?])\s+/);
      const kept = sentences.filter((s) => !empty(s));
      return kept.length === sentences.length || kept.length ? kept.join(' ') : null;
    })
    .filter((line): line is string => line !== null)
    .join('\n')
    .replace(FIELD, (_, key: string) => vars[key] ?? '');
}
