// Snags (punch list), RFIs and warranty claims are work like tasks: they show in My work, on the task board and on the calendar
// as the same kind of card, each opening its own record on the project. One reader keeps those places alike.
import { inArray, and, eq, isNotNull, sql, type SQL } from 'drizzle-orm';
import { db } from '../db/client.js';
import { project, punchItem, rfi, user, warrantyClaim } from '../db/schema/index.js';
import type { WorkspaceContext } from './context.js';

export interface WorkItem {
  kind: 'snag' | 'rfi' | 'claim';
  id: string;
  number: number;
  title: string;
  /** open, in review (ready for review / answered) or done (closed). */
  stage: 'open' | 'review' | 'done';
  priority: 'urgent' | 'high' | 'normal' | 'low';
  dueDate: string | null;
  assigneeId: string | null;
  assignedName: string | null;
  assignedImage: string | null;
  projectId: string;
  projectName: string;
  location: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
}

export async function workItems(ctx: WorkspaceContext, opts: { assignee?: string | string[] | 'none'; createdBy?: string; projectId?: string; dueFrom?: Date; dueTo?: Date; openOnly?: boolean; doneDays?: number; q?: string }) {
  if (!ctx.permissions.has('projects.view')) return [] as WorkItem[];
  const common = (t: typeof punchItem | typeof rfi | typeof warrantyClaim): (SQL | undefined)[] => [
    eq(t.workspaceId, ctx.workspace.id),
    opts.assignee === 'none' ? sql`${t.assigneeId} is null` : opts.assignee ? inArray(t.assigneeId, [opts.assignee].flat()) : undefined,
    opts.createdBy ? eq(t.createdBy, opts.createdBy) : undefined,
    opts.projectId ? eq(t.projectId, opts.projectId) : undefined,
    opts.dueFrom ? sql`${t.dueDate} >= (${opts.dueFrom.toISOString()}::timestamptz at time zone 'Asia/Kolkata')::date` : undefined,
    opts.dueTo ? sql`${t.dueDate} < (${opts.dueTo.toISOString()}::timestamptz at time zone 'Asia/Kolkata')::date + 1` : undefined,
    opts.dueFrom || opts.dueTo ? isNotNull(t.dueDate) : undefined,
    opts.openOnly ? sql`${t.status} <> 'closed'` : undefined,
    opts.doneDays !== undefined ? sql`(${t.status} <> 'closed' or ${t.updatedAt} >= now() - (${opts.doneDays} || ' days')::interval)` : undefined,
  ];
  const like = opts.q ? `%${opts.q.replace(/[%_\\]/g, '\\$&')}%` : null;
  const [snags, rfis, claims] = await Promise.all([
    db
      .select({ i: punchItem, projectName: project.name, assignedName: user.name, assignedImage: user.image })
      .from(punchItem)
      .innerJoin(project, eq(project.id, punchItem.projectId))
      .leftJoin(user, eq(user.id, punchItem.assigneeId))
      .where(and(...common(punchItem), like ? sql`${punchItem.title} ilike ${like}` : undefined))
      .limit(500),
    db
      .select({ i: rfi, projectName: project.name, assignedName: user.name, assignedImage: user.image })
      .from(rfi)
      .innerJoin(project, eq(project.id, rfi.projectId))
      .leftJoin(user, eq(user.id, rfi.assigneeId))
      .where(and(...common(rfi), like ? sql`${rfi.subject} ilike ${like}` : undefined))
      .limit(500),
    db
      .select({ i: warrantyClaim, projectName: project.name, assignedName: user.name, assignedImage: user.image })
      .from(warrantyClaim)
      .innerJoin(project, eq(project.id, warrantyClaim.projectId))
      .leftJoin(user, eq(user.id, warrantyClaim.assigneeId))
      .where(and(...common(warrantyClaim), like ? sql`${warrantyClaim.title} ilike ${like}` : undefined))
      .limit(500),
  ]);
  const prio = (p: string) => (p === 'high' ? 'high' : p === 'low' ? 'low' : 'normal') as WorkItem['priority'];
  return [
    ...snags.map(({ i, projectName, assignedName, assignedImage }) => ({
      kind: 'snag' as const,
      id: i.id,
      number: i.number,
      title: i.title,
      stage: (i.status === 'closed' ? 'done' : i.status === 'ready_for_review' ? 'review' : 'open') as WorkItem['stage'],
      priority: prio(i.priority),
      dueDate: i.dueDate,
      assigneeId: i.assigneeId,
      assignedName,
      assignedImage,
      projectId: i.projectId,
      projectName,
      location: i.location,
      createdBy: i.createdBy,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
      closedAt: i.closedAt,
    })),
    ...rfis.map(({ i, projectName, assignedName, assignedImage }) => ({
      kind: 'rfi' as const,
      id: i.id,
      number: i.number,
      title: i.subject,
      stage: (i.status === 'closed' ? 'done' : i.status === 'answered' ? 'review' : 'open') as WorkItem['stage'],
      priority: 'normal' as const,
      dueDate: i.dueDate,
      assigneeId: i.assigneeId,
      assignedName,
      assignedImage,
      projectId: i.projectId,
      projectName,
      location: null,
      createdBy: i.createdBy,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
      closedAt: i.answeredAt,
    })),
    ...claims.map(({ i, projectName, assignedName, assignedImage }) => ({
      kind: 'claim' as const,
      id: i.id,
      number: i.number,
      title: i.title,
      // A claim with its service visit booked is being worked on.
      stage: (i.status === 'closed' ? 'done' : i.status === 'scheduled' ? 'review' : 'open') as WorkItem['stage'],
      priority: prio(i.priority),
      dueDate: i.dueDate,
      assigneeId: i.assigneeId,
      assignedName,
      assignedImage,
      projectId: i.projectId,
      projectName,
      location: i.location,
      createdBy: i.createdBy,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
      closedAt: i.closedAt,
    })),
  ];
}
