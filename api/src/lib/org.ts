// Who works under whom (Zoho's "Reporting to" and HubSpot's teams inside teams). Everyone reports to one person: the one
// chosen for them, else their team's lead, else the lead of the team above. A manager sees and reports on what the people
// under them own, never the other way round.
import { sql } from 'drizzle-orm';
import { db } from '../db/client.js';

interface OrgPerson {
  id: string;
  active: boolean;
  /** Chosen for this person, if anyone was. */
  setManagerId: string | null;
  branchId: string | null;
}
interface OrgTeam {
  id: string;
  name: string;
  parentId: string | null;
  leadId: string | null;
  members: string[];
}

export class Org {
  readonly people: Map<string, OrgPerson>;
  readonly teams: Map<string, OrgTeam>;
  constructor(people: OrgPerson[], teams: OrgTeam[]) {
    this.people = new Map(people.map((p) => [p.id, p]));
    this.teams = new Map(teams.map((t) => [t.id, t]));
  }

  teamsOf(userId: string) {
    return [...this.teams.values()].filter((t) => t.members.includes(userId) || t.leadId === userId);
  }

  /** Who this person reports to, before asking whether that person still works here. */
  private above(userId: string): string | null {
    const set = this.people.get(userId)?.setManagerId;
    if (set && set !== userId && this.people.has(set)) return set;
    for (const own of this.teamsOf(userId)) {
      const seen = new Set<string>();
      for (let t: OrgTeam | undefined = own; t && !seen.has(t.id); t = t.parentId ? this.teams.get(t.parentId) : undefined) {
        seen.add(t.id);
        if (t.leadId && t.leadId !== userId && this.people.has(t.leadId)) return t.leadId;
      }
    }
    return null;
  }

  /** Everyone above this person who still works here, the nearest first. */
  chain(userId: string): string[] {
    const seen = new Set([userId]);
    const out: string[] = [];
    for (let id = this.above(userId); id && !seen.has(id); id = this.above(id)) {
      seen.add(id);
      if (this.people.get(id)?.active) out.push(id);
    }
    return out;
  }

  managerOf(userId: string): string | null {
    return this.chain(userId)[0] ?? null;
  }

  /** Everyone under this person at every level, people who have left included, so their records stay in reach. */
  below(userId: string): string[] {
    return [...this.people.keys()].filter((id) => id !== userId && this.chain(id).includes(userId));
  }

  /** The people in a team and the teams under it. */
  teamPeople(teamId: string): string[] {
    const out = new Set<string>();
    const walk = (id: string, seen: Set<string>) => {
      const t = this.teams.get(id);
      if (!t || seen.has(id)) return;
      seen.add(id);
      for (const m of t.members) out.add(m);
      if (t.leadId) out.add(t.leadId);
      for (const child of this.teams.values()) if (child.parentId === id) walk(child.id, seen);
    };
    walk(teamId, new Set());
    return [...out];
  }

  /** Everyone on this person's teams and the teams under those. */
  teammates(userId: string): string[] {
    return [...new Set(this.teamsOf(userId).flatMap((t) => this.teamPeople(t.id)))];
  }

  /** Everyone who works from a branch. */
  branchPeople(branchId: string | null): string[] {
    return [...this.people.values()].filter((p) => p.branchId === branchId).map((p) => p.id);
  }

  /** Whether a choice from the people list stands for this person: them, a team, a branch, or a manager's people. */
  includes(choice: string, userId: string): boolean {
    const [kind, id] = choice.includes(':') ? (choice.split(':') as [string, string]) : ['person', choice];
    if (kind === 'team') return this.teamPeople(id).includes(userId);
    if (kind === 'branch') return this.people.get(userId)?.branchId === id;
    if (kind === 'under') return id === userId || this.chain(userId).includes(id);
    return id === userId;
  }

  /** Whether putting `managerId` over `userId` would make a circle. */
  makesCircle(userId: string, managerId: string): boolean {
    return userId === managerId || this.chain(managerId).includes(userId);
  }
}

export async function loadOrg(workspaceId: string): Promise<Org> {
  const { rows } = await db.execute(sql`
    select
      (select coalesce(json_agg(json_build_object('id', m.user_id, 'active', m.status = 'active', 'setManagerId', m.manager_id, 'branchId', m.branch_id)), '[]') from membership m where m.workspace_id = ${workspaceId}) as people,
      (select coalesce(json_agg(json_build_object('id', t.id, 'name', t.name, 'parentId', t.parent_id, 'leadId', t.lead_id,
        'members', (select coalesce(json_agg(x.user_id), '[]') from team_member x where x.team_id = t.id)) order by t.name), '[]') from team t where t.workspace_id = ${workspaceId}) as teams`);
  const r = rows[0] as unknown as { people: OrgPerson[]; teams: OrgTeam[] };
  return new Org(r.people, r.teams);
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Someone leaves: their open work, the people under them, and every setting that would send them more goes to another
 * person. Finished work keeps their name.
 */
export async function handOver(tx: Tx, workspaceId: string, from: string, to: string) {
  const move = (table: string, column: string, open = sql`true`) => tx.execute(sql`update ${sql.identifier(table)} set ${sql.identifier(column)} = ${to} where workspace_id = ${workspaceId} and ${sql.identifier(column)} = ${from} and ${open}`);
  const onProject = (table: string) => tx.execute(sql`update ${sql.identifier(table)} set assignee_id = ${to} where assignee_id = ${from} and status <> 'closed' and project_id in (select id from project where workspace_id = ${workspaceId})`);
  const live = sql`status not in ('completed', 'cancelled')`;
  await move('lead', 'owner_id', sql`(status not in ('converted', 'unqualified') or (status = 'converted' and exists (select 1 from deal d where d.lead_id = lead.id and d.closed_at is null)))`);
  await move('deal', 'owner_id', sql`closed_at is null`);
  await move('contact', 'owner_id');
  await move('custom_record', 'owner_id');
  await move('project', 'manager_id', live);
  await move('project', 'supervisor_id', live);
  await move('task', 'assigned_to', sql`status = 'open'`);
  await move('site_visit', 'assigned_to', sql`status = 'scheduled'`);
  await move('stock_location', 'keeper_id');
  for (const t of ['punch_item', 'rfi', 'warranty_claim']) await onProject(t);
  await move('membership', 'manager_id', sql`user_id <> ${to}`);
  // The one taking over would otherwise report to the person who left.
  await tx.execute(sql`update membership set manager_id = (select manager_id from membership where workspace_id = ${workspaceId} and user_id = ${from}) where workspace_id = ${workspaceId} and user_id = ${to} and manager_id = ${from}`);
  await move('team', 'lead_id');
  await tx.execute(sql`insert into team_member (team_id, user_id) select id, lead_id from team where workspace_id = ${workspaceId} and lead_id = ${to} on conflict do nothing`);
  await tx.execute(sql`update lead_assignment_rule set user_ids = case when ${to} = any(user_ids) then array_remove(user_ids, ${from}) else array_replace(user_ids, ${from}, ${to}) end where workspace_id = ${workspaceId} and ${from} = any(user_ids)`);
  await tx.execute(sql`update pipeline_stage set approver_ids = case when ${to} = any(approver_ids) then array_remove(approver_ids, ${from}) else array_replace(approver_ids, ${from}, ${to}) end where ${from} = any(approver_ids) and pipeline_id in (select id from pipeline where workspace_id = ${workspaceId})`);
}

/** Puts someone on teams of this firm; with `only`, takes them off every other one, and off leading those. */
export async function joinTeams(tx: Tx, workspaceId: string, userId: string, teamIds: string[], only = false) {
  const list = sql`(select id from team where workspace_id = ${workspaceId} and id::text in (select jsonb_array_elements_text(${JSON.stringify(teamIds)}::jsonb)))`;
  if (only) {
    await tx.execute(sql`delete from team_member where user_id = ${userId} and team_id in (select id from team where workspace_id = ${workspaceId}) and team_id not in ${list}`);
    await tx.execute(sql`update team set lead_id = null where workspace_id = ${workspaceId} and lead_id = ${userId} and id not in ${list}`);
  }
  await tx.execute(sql`insert into team_member (team_id, user_id) select id, ${userId} from team where id in ${list} on conflict do nothing`);
}
