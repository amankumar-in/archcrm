import { db } from '../db/client.js';
import { propertyChange } from '../db/schema/index.js';

const show = (v: unknown) => (v === null || v === undefined || v === '' ? null : v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.join(', ') : String(v));

/**
 * Records which fields changed between a record before and after an update (HubSpot's property history).
 * Only the fields named in `fields` are compared; unchanged ones are skipped.
 */
export async function logPropertyChanges(input: {
  workspaceId: string;
  recordType: 'lead' | 'contact';
  recordId: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  fields: string[];
  source?: string;
  userId: string;
}) {
  const rows = input.fields
    .filter((f) => f in input.after && show(input.before[f]) !== show(input.after[f]))
    .map((f) => ({ workspaceId: input.workspaceId, recordType: input.recordType, recordId: input.recordId, property: f, oldValue: show(input.before[f]), newValue: show(input.after[f]), source: input.source ?? 'record', changedBy: input.userId }));
  if (rows.length) await db.insert(propertyChange).values(rows);
}

export const LEAD_HISTORY_FIELDS = ['name', 'phone', 'altPhone', 'email', 'city', 'locality', 'source', 'service', 'propertyType', 'configuration', 'carpetArea', 'budget', 'possessionDate', 'requirements', 'status', 'priority', 'ownerId', 'nextFollowUpAt'];
export const CONTACT_HISTORY_FIELDS = ['name', 'type', 'company', 'phone', 'altPhone', 'email', 'city', 'address', 'state', 'gstin', 'commissionPercent', 'notes', 'ownerId'];
