import { labels } from '../../labels';
import { api } from '../../lib/api';
import { formatPhone } from '../../lib/leads';
import { usePeople } from '../../lib/people';

const t = labels.calendar;

export interface GuestOption {
  value: string;
  label: string;
  name: string;
  team: boolean;
}

/**
 * The guests of a meeting: the team in the order of the organisation (by department, lead first, role beside the name, as
 * in every people picker), then people from Contacts.
 */
export function useGuestSearch() {
  const { groups } = usePeople();
  return async (input: string, taken: { users: string[]; contacts: string[] }) => {
    const words = input.trim().toLowerCase().split(/\s+/);
    const team = groups.map((g) => ({
      label: g.team ? g.path : groups.length > 1 ? labels.people.noTeam : labels.people.everyone,
      options: g.rows
        .filter((r) => !taken.users.includes(r.member.userId) && words.every((w) => `${r.member.name} ${r.member.roleName} ${g.path}`.toLowerCase().includes(w)))
        .map(({ member: m }): GuestOption => ({ value: m.userId, label: `${m.name} · ${g.team?.leadId === m.userId ? labels.people.leads(g.team.name) : m.roleName}`, name: m.name, team: true })),
    }));
    const found = await api<{ contacts: Array<{ id: string; name: string; phone: string | null }> }>(`/api/contacts?pageSize=8&q=${encodeURIComponent(input)}`).catch(() => ({ contacts: [] }));
    const contacts = {
      label: t.contactsGroup,
      options: found.contacts.filter((x) => !taken.contacts.includes(x.id)).map((x): GuestOption => ({ value: x.id, label: [x.name, x.phone ? formatPhone(x.phone) : null].filter(Boolean).join(' · '), name: x.name, team: false })),
    };
    return [...team, contacts].filter((g) => g.options.length);
  };
}
