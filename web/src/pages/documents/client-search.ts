import { api } from '../../lib/api';
import { formatPhone } from '../../lib/leads';
import { labels } from '../../labels';

export interface ClientOption { value: string; label: string }

/** Whose a document can be: a lead, or someone who is only a contact. Values read "lead:<id>" or "contact:<id>". */
export async function searchClients(q: string): Promise<Array<{ label: string; options: ClientOption[] }>> {
  const query = encodeURIComponent(q);
  const [l, c] = await Promise.all([
    api<{ leads: Array<{ id: string; name: string; phone: string | null }> }>(`/api/leads?pageSize=15&q=${query}`).catch(() => ({ leads: [] })),
    api<{ contacts: Array<{ id: string; name: string; phone: string | null }> }>(`/api/contacts?pageSize=15&q=${query}`).catch(() => ({ contacts: [] })),
  ]);
  const said = (x: { name: string; phone: string | null }) => [x.name, x.phone ? formatPhone(x.phone) : null].filter(Boolean).join(' · ');
  // Someone already listed as a lead is not listed again as a contact.
  const listed = new Set(l.leads.map((x) => x.phone).filter(Boolean));
  return [
    { label: labels.nav.leads, options: l.leads.map((x) => ({ value: `lead:${x.id}`, label: said(x) })) },
    { label: labels.nav.contacts, options: c.contacts.filter((x) => !x.phone || !listed.has(x.phone)).map((x) => ({ value: `contact:${x.id}`, label: said(x) })) },
  ].filter((g) => g.options.length);
}

/** The ids to save for a chosen client. */
export const clientIds = (value: string | null) => {
  const [kind, id] = (value ?? '').split(':');
  return { leadId: kind === 'lead' ? id! : null, contactId: kind === 'contact' ? id! : null };
};
