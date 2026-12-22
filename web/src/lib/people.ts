import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from './api';
import type { Member } from './types';

export interface OrgTeam {
  id: string;
  name: string;
  parentId: string | null;
  leadId: string | null;
  members: string[];
}

export interface PersonRow {
  member: Member;
  /** How far under the first manager of the group. */
  depth: number;
  managerName: string | null;
}
export interface PeopleGroup {
  team: OrgTeam | null;
  /** "Sales / Pune" for a team under another. */
  path: string;
  depth: number;
  rows: PersonRow[];
}

/**
 * Everyone in the firm in the order of the organisation: teams with the teams under them, and in each team the manager
 * first with the people who report to them indented below. A person appears once, in the first team they are on.
 */
export function arrange(members: Member[], teams: OrgTeam[]): PeopleGroup[] {
  const byId = new Map(members.map((m) => [m.userId, m]));
  const active = members.filter((m) => m.status === 'active');
  const placed = new Set<string>();
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'en-IN');

  const tree = (people: Member[], leadId?: string | null): PersonRow[] => {
    const here = new Set(people.map((m) => m.userId));
    const rows: PersonRow[] = [];
    const seen = new Set<string>();
    const add = (m: Member, depth: number) => {
      if (seen.has(m.userId)) return;
      seen.add(m.userId);
      rows.push({ member: m, depth, managerName: m.managerId ? (byId.get(m.managerId)?.name ?? null) : null });
      people.filter((x) => x.managerId === m.userId).sort(byName).forEach((x) => add(x, depth + 1));
    };
    // The lead heads the list, whoever they themselves report to.
    people.filter((m) => m.userId === leadId).forEach((m) => add(m, 0));
    people.filter((m) => !m.managerId || !here.has(m.managerId)).sort(byName).forEach((m) => add(m, 0));
    people.forEach((m) => add(m, 0));
    return rows;
  };

  const groups: PeopleGroup[] = [];
  const done = new Set<string>();
  const walk = (parentId: string | null, path: string, depth: number) => {
    teams
      .filter((t) => (t.parentId && teams.some((x) => x.id === t.parentId) ? t.parentId : null) === parentId && !done.has(t.id))
      .sort(byName)
      .forEach((team) => {
        done.add(team.id);
        const people = active.filter((m) => !placed.has(m.userId) && (team.members.includes(m.userId) || team.leadId === m.userId));
        people.forEach((m) => placed.add(m.userId));
        const name = path ? `${path} / ${team.name}` : team.name;
        groups.push({ team, path: name, depth, rows: tree(people, team.leadId) });
        walk(team.id, name, depth + 1);
      });
  };
  walk(null, '', 0);
  const rest = active.filter((m) => !placed.has(m.userId));
  if (rest.length) groups.push({ team: null, path: '', depth: 0, rows: tree(rest) });
  return groups;
}

/** Everyone under a person, however deep. */
export function under(members: Member[], id: string): string[] {
  const out: string[] = [];
  const queue = [id];
  while (queue.length) {
    const at = queue.shift();
    for (const m of members) if (m.managerId === at && m.userId !== id && !out.includes(m.userId)) { out.push(m.userId); queue.push(m.userId); }
  }
  return out;
}

const NONE: Member[] = [];
const NO_TEAMS: OrgTeam[] = [];

/** Everyone in the firm and how they are organised, shared by every people picker, filter and the Users and teams page. */
export function usePeople() {
  const q = useQuery({ queryKey: ['members'], queryFn: () => api<{ members: Member[]; teams: OrgTeam[]; sees: string[] | null }>('/api/members') });
  const members = q.data?.members ?? NONE;
  const teams = q.data?.teams ?? NO_TEAMS;
  const sees = q.data?.sees ?? null;
  return useMemo(() => {
    const byId = new Map(members.map((m) => [m.userId, m]));
    /** The people a filter value stands for: a person, "team:<id>" with the teams under it, "under:<id>" with everyone below, or "branch:<id>" with everyone who works there. */
    const expand = (value: string): string[] => {
      if (value.startsWith('branch:')) return members.filter((m) => m.branchId === value.slice(7)).map((m) => m.userId);
      if (value.startsWith('under:')) return [value.slice(6), ...under(members, value.slice(6))];
      if (!value.startsWith('team:')) return [value];
      const ids = [value.slice(5)];
      for (let i = 0; i < ids.length; i++) teams.filter((t) => t.parentId === ids[i] && !ids.includes(t.id)).forEach((t) => ids.push(t.id));
      return [...new Set(teams.filter((t) => ids.includes(t.id)).flatMap((t) => [...t.members, ...(t.leadId ? [t.leadId] : [])]))];
    };
    return {
      loading: q.isPending,
      error: q.error,
      members,
      teams,
      /** Whose records this person can open; null means everyone's. */
      sees,
      groups: arrange(members, teams),
      managers: members.filter((m) => m.status === 'active' && members.some((x) => x.managerId === m.userId && x.status === 'active')),
      nameOf: (id: string | null | undefined) => (id ? (byId.get(id)?.name ?? '') : ''),
      find: (id: string | null | undefined) => (id ? byId.get(id) : undefined),
      expand,
    };
  }, [members, teams, sees, q.isPending, q.error]);
}
