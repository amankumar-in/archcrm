import { and, eq, inArray, or, sql, type SQL, type AnyColumn } from 'drizzle-orm';
import { OWNER_ROLE_KEY } from '../access/default-roles.js';
import type { Permission } from '../access/permissions.js';
import { db } from '../db/client.js';
import { contact, deal, lead, membership, project, role } from '../db/schema/index.js';
import type { WorkspaceContext } from './context.js';
import { badRequest } from './errors.js';
import { ownerIds } from './purchase-log.js';

/**
 * Whose records this person sees, from their role's record access:
 * - all: everyone's (null).
 * - branch: their own, and those of everyone who works from their branch.
 * - team: their own, those of everyone on their teams and the teams under them, and of everyone who reports to them.
 * - own: their own, and those of everyone who reports to them.
 */
export const visiblePeople = (ctx: WorkspaceContext): string[] | null => (ctx.role.recordAccess === 'all' ? null : ctx.team);

/** Row filter: any of these columns names someone whose records this person sees. */
export function among(ctx: WorkspaceContext, ...columns: Array<AnyColumn | SQL>): SQL | undefined {
  const people = visiblePeople(ctx);
  return people ? or(...columns.map((c) => inArray(c as SQL, people))) : undefined;
}

/** The same as raw SQL, to put after a where clause. */
export const andAmong = (ctx: WorkspaceContext, ...columns: Array<AnyColumn | SQL>): SQL => {
  const f = among(ctx, ...columns);
  return f ? sql`and (${f})` : sql``;
};

/** Whether any of these people is someone whose records this person sees. */
export function sees(ctx: WorkspaceContext, ...ids: Array<string | null | undefined>): boolean {
  const people = visiblePeople(ctx);
  return people === null || ids.some((id) => id != null && people.includes(id));
}

/**
 * Work given to someone opens the job it is on: a task or a site visit assigned to them (or to someone whose records they
 * see) shows them its lead, its project and its client, also when the job is somebody else's. What they may do there, and
 * whether they see prices, is still their role's own permissions.
 */
type Job = 'lead' | 'deal' | 'project' | 'contact';
function givenIds(people: string[], kind: Job): SQL {
  const who = sql.join(people.map((p) => sql`${p}`), sql`, `);
  const work = sql`(select lead_id, deal_id, project_id from task where assigned_to in (${who})
    union select lead_id, deal_id, project_id from site_visit where assigned_to in (${who}) and status <> 'cancelled')`;
  const jobs = sql`(select coalesce(w.lead_id, wd.lead_id, wp.lead_id, pd.lead_id) as lead_id, coalesce(w.deal_id, wp.deal_id, ld.id) as deal_id, w.project_id
    from ${work} w left join deal wd on wd.id = w.deal_id left join project wp on wp.id = w.project_id left join deal pd on pd.id = wp.deal_id left join deal ld on ld.lead_id = w.lead_id)`;
  if (kind === 'lead') return sql`(select lead_id from ${jobs} j where lead_id is not null)`;
  if (kind === 'deal') return sql`(select deal_id from ${jobs} j where deal_id is not null)`;
  if (kind === 'project') return sql`(select project_id from ${work} w where project_id is not null)`;
  return sql`(select l.contact_id from ${jobs} j join lead l on l.id = j.lead_id where l.contact_id is not null union select p.contact_id from ${work} w join project p on p.id = w.project_id where p.contact_id is not null
    union select contact_id from task where assigned_to in (${who}) and contact_id is not null union select contact_id from site_visit where assigned_to in (${who}) and contact_id is not null)`;
}

/** Row filter for a list of leads, projects or contacts: this person's own, and those they were given work on. */
function jobScope(ctx: WorkspaceContext, kind: Job, ...columns: AnyColumn[]): SQL | undefined {
  const people = visiblePeople(ctx);
  return people ? or(among(ctx, ...columns), sql`${sql.raw(`"${kind}"."id"`)} in ${givenIds(people, kind)}`) : undefined;
}

/** Whether they were given work on this one. */
export async function givenWorkOn(ctx: WorkspaceContext, kind: Job, id: string): Promise<boolean> {
  const people = visiblePeople(ctx);
  if (!people) return true;
  return Boolean((await db.execute(sql`select 1 where ${id}::uuid in ${givenIds(people, kind)}`)).rows.length);
}

export const projectScope = (ctx: WorkspaceContext): SQL | undefined => jobScope(ctx, 'project', project.managerId, project.supervisorId, project.createdBy);
export const seesProject = async (ctx: WorkspaceContext, p: { id: string; managerId: string | null; supervisorId: string | null; createdBy: string | null }) =>
  sees(ctx, p.managerId, p.supervisorId, p.createdBy) || (await givenWorkOn(ctx, 'project', p.id));

export const recordScope = (ctx: WorkspaceContext, columns: typeof lead | typeof deal | typeof contact | { ownerId: AnyColumn; createdBy: AnyColumn }): SQL | undefined =>
  columns === lead ? jobScope(ctx, 'lead', lead.ownerId, lead.createdBy)
  : columns === deal ? jobScope(ctx, 'deal', deal.ownerId, deal.createdBy)
  : columns === contact ? jobScope(ctx, 'contact', contact.ownerId, contact.createdBy)
  : among(ctx, columns.ownerId, columns.createdBy);
/** Whether they may open this lead (its deal, its client). */
export const mayOpen = async (ctx: WorkspaceContext, kind: Exclude<Job, 'project'>, record: { id: string; ownerId: string | null; createdBy: string | null }) =>
  canSeeRecord(ctx, record) || (await givenWorkOn(ctx, kind, record.id));
export const canSeeRecord = (ctx: WorkspaceContext, record: { ownerId: string | null; createdBy: string | null }) => sees(ctx, record.ownerId, record.createdBy);

/**
 * The people an owner filter names: "me", a user id, "team:<id>" (the team and the teams under it), "branch:<id>" (everyone who works from it) or "under:<user id>"
 * (that person and everyone who reports to them). Undefined when there is no filter.
 */
export function peopleFor(ctx: WorkspaceContext, value: string | null | undefined): string[] | undefined {
  if (!value) return undefined;
  if (value === 'me') return [ctx.user.id];
  if (value.startsWith('team:')) {
    const id = value.slice(5);
    if (!ctx.org.teams.has(id)) throw badRequest('That team does not exist.');
    return ctx.org.teamPeople(id);
  }
  if (value.startsWith('branch:')) return ctx.org.branchPeople(value.slice(7));
  if (value.startsWith('under:')) {
    const id = value.slice(6);
    return [id, ...ctx.org.below(id)];
  }
  return [value];
}

/** Whether this person approves what the other asked for: an owner, or a manager over them who can do it themselves. */
export const approvesFor = (ctx: WorkspaceContext, askedBy: string | null, permission: Permission): boolean =>
  ctx.role.key === OWNER_ROLE_KEY || (askedBy !== null && ctx.below.includes(askedBy) && ctx.permissions.has(permission));

/** Who is asked: the nearest manager over this person who can approve it, else the owners. */
export async function askedFor(ctx: WorkspaceContext, permission: Permission): Promise<string[]> {
  const chain = ctx.org.chain(ctx.user.id);
  if (chain.length) {
    const able = (await db.select({ id: membership.userId, permissions: role.permissions }).from(membership).innerJoin(role, eq(role.id, membership.roleId)).where(and(eq(membership.workspaceId, ctx.workspace.id), inArray(membership.userId, chain)))).filter((m) => m.permissions.includes(permission));
    const first = chain.find((id) => able.some((m) => m.id === id));
    if (first) return [first];
  }
  return ownerIds(ctx.workspace.id);
}
