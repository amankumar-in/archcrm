import { defaultRoles, OWNER_ROLE_KEY } from '../access/default-roles.js';
import { db } from '../db/client.js';
import { membership, role, workspace } from '../db/schema/index.js';

export const firmTypes = [
  { key: 'interior_design', label: 'Interior design studio' },
  { key: 'architecture', label: 'Architecture practice' },
  { key: 'design_build', label: 'Design and build (turnkey)' },
  { key: 'modular', label: 'Modular kitchens and wardrobes' },
  { key: 'other', label: 'Other' },
] as const;
export type FirmType = (typeof firmTypes)[number]['key'];
export const firmTypeKeys = firmTypes.map((f) => f.key) as [FirmType, ...FirmType[]];

/** Creates a workspace with the default roles and makes the user its owner. */
export async function createWorkspace(input: {
  userId: string;
  name: string;
  firmType: FirmType;
  city?: string | null;
}) {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(workspace)
      .values({ name: input.name, firmType: input.firmType, city: input.city ?? null })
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
    return created;
  });
}
