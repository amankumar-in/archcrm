import { now } from './clock.js';
import { closeReason, contactTag, taskLabel, taskStatus, type TaskIcon } from '../db/schema/index.js';
import { unqualifiedReasons } from '../modules/lead-options.js';
import { lostReasons } from '../modules/deal-options.js';
import { defaultRoles, OWNER_ROLE_KEY } from '../access/default-roles.js';
import { db } from '../db/client.js';
import { membership, role, workspace } from '../db/schema/index.js';
import type { FirmType } from '../modules/firm-kinds.js';
import { setupTemplates } from '../modules/setup-templates.js';
import { importSetup } from './setup.js';


/** Creates a workspace with the default roles and makes the user its owner. */
export async function createWorkspace(input: {
  userId: string;
  name: string;
  firmType: FirmType;
  city?: string | null;
}) {
  const made = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(workspace)
      // Every new firm starts a 14-day trial of everything (plan section 1: no card needed).
      .values({ name: input.name, firmType: input.firmType, city: input.city ?? null, trialEndsAt: new Date(now().getTime() + 14 * 86_400_000) })
      .returning();
    if (!created) throw new Error('Workspace insert returned no row');

    const roles = await tx
      .insert(role)
      .values(
        defaultRoles.map((r, index) => ({
          position: index,
          workspaceId: created.id,
          key: r.key,
          name: r.name,
          description: r.description,
          isSystem: true,
          permissions: r.permissions,
          recordAccess: r.recordAccess,
        })),
      )
      .returning();

    const owner = roles.find((r) => r.key === OWNER_ROLE_KEY);
    if (!owner) throw new Error('Owner role missing from defaults');

    await tx.insert(membership).values({ workspaceId: created.id, userId: input.userId, roleId: owner.id });
    // Task board columns and labels every firm starts with (editable in Settings).
    await tx.insert(taskStatus).values(defaultTaskStatuses.map((st, position) => ({ ...st, position, workspaceId: created.id })));
    await tx.insert(taskLabel).values(defaultTaskLabels.map((l) => ({ ...l, workspaceId: created.id })));
    // Reasons for unqualified leads and lost deals (editable in Settings).
    await tx.insert(closeReason).values([
      ...unqualifiedReasons.map((r, position) => ({ kind: 'unqualified' as const, key: r.key, label: r.label, position, workspaceId: created.id })),
      ...lostReasons.map((r, position) => ({ kind: 'lost' as const, key: r.key, label: r.label, position, workspaceId: created.id })),
    ]);
    // Relationship tags for Contacts (editable in Settings).
    await tx.insert(contactTag).values(defaultContactTags.map(([name, color], position) => ({ name, color, position, workspaceId: created.id })));
    return created;
  });
  // Its pipeline, fields, site checklist and messages: the ready setup for this kind of firm. An interior studio's extra
  // fields (style, family, Vastu) are left out: the design brief on a lead already asks them.
  const own = setupTemplates[made.firmType];
  if (own) await importSetup({ workspace: made, user: { id: input.userId } }, made.firmType === 'interior_design' ? { ...own.file, fields: [] } : own.file);
  return made;
}

export const defaultTaskStatuses: Array<{ name: string; category: 'todo' | 'doing' | 'done'; wipLimit?: number }> = [
  { name: 'To do', category: 'todo' },
  { name: 'In progress', category: 'doing', wipLimit: 5 },
  { name: 'Client review', category: 'doing' },
  { name: 'Done', category: 'done' },
  { name: 'Blocked', category: 'doing' },
];
export const defaultTaskLabels: Array<{ name: string; color: string; icon?: TaskIcon }> = [
  { name: 'Call', color: 'green', icon: 'call' },
  { name: 'Meeting', color: 'blue', icon: 'meeting' },
  { name: 'Discussion', color: 'teal', icon: 'discussion' },
  { name: 'Site visit', color: 'orange', icon: 'visit' },
  { name: 'Reminder', color: 'yellow', icon: 'reminder' },
  { name: 'Design', color: 'blue' },
  { name: 'Civil', color: 'orange' },
  { name: 'Electrical', color: 'yellow' },
  { name: 'Plumbing', color: 'teal' },
  { name: 'Carpentry', color: 'magenta' },
  { name: 'Painting', color: 'lime' },
  { name: 'Purchase', color: 'gray' },
  { name: 'Client', color: 'green' },
];

export const defaultContactTags: Array<[string, string]> = [
  ['Client', 'green'], ['Past client', 'teal'], ['Lead', 'blue'], ['Lost', 'red'], ['Vendor', 'orange'], ['Supplier', 'orange'],
  ['Contractor', 'yellow'], ['Labour', 'yellow'], ['Architect or consultant', 'magenta'], ['Builder or developer', 'gray'], ['Channel partner', 'lime'], ['Referrer', 'teal'],
];
