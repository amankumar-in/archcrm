import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { openCreate } from '../shell/GlobalCreate';
import { api } from './api';
import { useNewQuote } from './quotations';
import { onSaved } from './saved';

export interface Setup {
  lead: { id: string; name: string } | null;
  toQuote: string | null;
  quotation: { id: string; number: number; version: number; name: string; sent: boolean; accepted: boolean } | null;
  projects: Array<{ id: string; name: string; clientName: string }>;
  team: boolean;
  bank: boolean;
  /** Parts of ArchCRM the organization has never put anything in. */
  empty: string[];
  begun: boolean;
  planned: boolean;
  hidden: boolean;
}

/** Whether every step from the first lead to the first project has been taken. */
const reached = (s: Setup) => Boolean(s.lead && s.quotation?.sent && s.projects.length);

/** How far a new organization, or a new person in it, has come. Asked again after each save until nothing is left to start. */
export function useSetup() {
  const client = useQueryClient();
  const q = useQuery({
    queryKey: ['first-steps'],
    queryFn: () => api<Setup>('/api/setup'),
    staleTime: (x) => (x.state.data && !x.state.data.empty.length && (x.state.data.hidden || reached(x.state.data)) ? Infinity : 0),
  });
  useEffect(() => onSaved(() => void client.invalidateQueries({ queryKey: ['first-steps'] })), [client]);
  return q;
}

/** The first steps on Home are for someone who takes in work, until they are taken or put away. */
export function useFirstSteps() {
  const { can } = useSession();
  const { data } = useSetup();
  const takesWork = can('leads.create') && can('quotations.create');
  const open = Boolean(data && takesWork && !data.hidden && !reached(data));
  // A colleague is led until they have done something themselves.
  return { setup: data, takesWork, open, guided: open || Boolean(data && !takesWork && !data.begun && !data.hidden) };
}

/** What a lead needs next on its way to a project: the one press to offer. */
export function useNextStep() {
  const { can } = useSession();
  const { data: s } = useSetup();
  const newQuote = useNewQuote();
  if (!s) return null;
  const t = labels.firstVisit;
  if (s.quotation && !s.projects.length && can('quotations.view')) {
    return s.quotation.accepted && can('projects.create')
      ? { label: labels.projects.start, href: `/app?start=${s.quotation.id}` }
      : { label: t.openQuotation, href: `/app/quotations/${s.quotation.id}` };
  }
  if (s.toQuote && can('quotations.create')) return { label: labels.quotes.newQuote, run: () => newQuote({ leadId: s.toQuote! }) };
  if (!s.lead && can('leads.create')) return { label: labels.leads.newTitle, run: () => openCreate('lead') };
  return null;
}
