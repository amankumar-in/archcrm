import { db } from '../db/client.js';
import { firmAudit } from '../db/schema/index.js';
import type { WorkspaceContext } from './context.js';

/** Writes one line to the firm's audit log. Never blocks the action it records. */
export async function audit(ctx: WorkspaceContext, action: string, target: string | null, detail: Record<string, unknown> = {}, ip?: string | null) {
  try {
    await db.insert(firmAudit).values({ workspaceId: ctx.workspace.id, userId: ctx.user.id, action, target, detail: ctx.support ? { ...detail, support: ctx.support.id } : detail, ip: ip ?? null });
  } catch {
    // The log is a record of the change; the change itself has already happened.
  }
}
