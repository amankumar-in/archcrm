import { isReplay } from '../lib/sent-changes.js';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { firmAudit } from '../db/schema/index.js';
import { audit } from '../lib/audit.js';
import { assertCan, requireMember } from '../lib/context.js';
import { supportOf } from '../lib/support.js';
import { clientIp } from '../lib/ip.js';

/** Changes worth a line in the firm's audit log: who changed access, settings and data, and deletions. */
const audited: Array<[RegExp, string]> = [
  [/^\/api\/roles(\/|$)/, 'roles'],
  [/^\/api\/members(\/|$)/, 'members'],
  [/^\/api\/invitations(\/|$)/, 'invitations'],
  [/^\/api\/teams(\/|$)/, 'teams'],
  [/^\/api\/custom-fields(\/|$)/, 'fields'],
  [/^\/api\/validation-rules(\/|$)/, 'validation_rules'],
  [/^\/api\/layouts(\/|$)/, 'layouts'],
  [/^\/api\/automations(\/|$)/, 'automations'],
  [/^\/api\/visit-checklists(\/|$)/, 'checklists'],
  [/^\/api\/lead-sources(\/|$)/, 'lead_sources'],
  [/^\/api\/lead-assignment/, 'lead_assignment'],
  [/^\/api\/pipelines(\/|$)/, 'pipelines'],
  [/^\/api\/close-reasons(\/|$)/, 'close_reasons'],
  [/^\/api\/contact-tags(\/|$)/, 'contact_tags'],
  [/^\/api\/workspace(\/|$)/, 'firm'],
  [/^\/api\/branches(\/[0-9a-f-]{36})?$/, 'branches'],
  [/^\/api\/billing\/checkout$/, 'billing'],
  [/^\/api\/records\/[a-z]+\/restore$/, 'restore'],
  [/^\/api\/privacy\//, 'privacy'],
  [/^\/api\/(leads|contacts|deals|projects|quotations|invoices|purchase-orders|documents)\/[0-9a-f-]{36}$/, 'record'],
];

/** For a deletion, the name of what is being deleted, read before it goes (the response has no body). */
const nameOf: Array<[RegExp, string, string]> = [
  [/^\/api\/teams\/([0-9a-f-]{36})$/, 'team', 'name'],
  [/^\/api\/branches\/([0-9a-f-]{36})$/, 'branch', 'name'],
  [/^\/api\/custom-fields\/([0-9a-f-]{36})$/, 'custom_field', 'label'],
  [/^\/api\/validation-rules\/([0-9a-f-]{36})$/, 'validation_rule', 'name'],
  [/^\/api\/automations\/([0-9a-f-]{36})$/, 'automation', 'name'],
  [/^\/api\/visit-checklists\/([0-9a-f-]{36})$/, 'visit_checklist', 'name'],
  [/^\/api\/roles\/([0-9a-f-]{36})$/, 'role', 'name'],
  [/^\/api\/lead-sources\/([0-9a-f-]{36})$/, 'lead_source', 'name'],
  [/^\/api\/pipelines\/([0-9a-f-]{36})$/, 'pipeline', 'name'],
  [/^\/api\/leads\/([0-9a-f-]{36})$/, 'lead', 'name'],
  [/^\/api\/contacts\/([0-9a-f-]{36})$/, 'contact', 'name'],
  [/^\/api\/deals\/([0-9a-f-]{36})$/, 'deal', 'name'],
  [/^\/api\/projects\/([0-9a-f-]{36})$/, 'project', 'name'],
  [/^\/api\/documents\/([0-9a-f-]{36})$/, 'document', 'title'],
  [/^\/api\/quotations\/([0-9a-f-]{36})$/, 'quotation', 'number'],
  [/^\/api\/invoices\/([0-9a-f-]{36})$/, 'invoice', 'number'],
  [/^\/api\/purchase-orders\/([0-9a-f-]{36})$/, 'purchase_order', 'number'],
];

/** The record a change was made on, for support sessions, where changes inside a record are logged too. */
const recordOf: Record<string, [table: string, column: string]> = {
  leads: ['lead', 'name'], contacts: ['contact', 'name'], deals: ['deal', 'name'], projects: ['project', 'name'], documents: ['document', 'title'],
  quotations: ['quotation', 'number'], invoices: ['invoice', 'number'], 'purchase-orders': ['purchase_order', 'number'], tasks: ['task', 'title'], 'site-visits': ['site_visit', 'number'],
};
async function recordName(workspaceId: string, path: string): Promise<string | null> {
  const [, area, id] = /^\/api\/([a-z-]+)\/([0-9a-f-]{36})(?:\/|$)/.exec(path) ?? [];
  const at = area ? recordOf[area] : undefined;
  if (!at) return null;
  const r = await db.execute(sql`select ${sql.raw(`"${at[1]}"`)}::text as n from ${sql.raw(`"${at[0]}"`)} where id = ${id} and workspace_id = ${workspaceId}`);
  return (r.rows as Array<{ n: string | null }>)[0]?.n ?? null;
}
/** Requests that send something but change nothing in the firm, and imports, which write their own line. */
export const noChange = /^\/api\/(ai\/draft$|support\/|notifications\/read$|inbox\/[^/]+\/[^/]+\/read$|campaigns\/audience$|import\/(?:[a-z]+$|[a-z]+\/check$|undo\/)|report-builder\/preview$)/;

/** The name of what was changed, from the answer. */
function nameIn(payload: unknown): string | null {
  if (typeof payload !== 'string' || !payload.startsWith('{')) return null;
  const j = JSON.parse(payload) as Record<string, unknown>;
  const first = Object.values(j).find((v) => v && typeof v === 'object' && !Array.isArray(v)) as Record<string, unknown> | undefined;
  return (first?.name ?? first?.label ?? first?.title ?? first?.email ?? null) as string | null;
}
/** What was sent, without anything secret. */
const safeBody = (body: unknown) => (body && typeof body === 'object' && !Array.isArray(body) ? Object.fromEntries(Object.entries(body).filter(([k]) => !/password|secret|token|key/i.test(k)).slice(0, 12)) : {});

/** "Chrome on Mac": the browser and device a sign-in came from, not the whole user-agent line. */
export function deviceOf(agent: string | null): string | null {
  if (!agent) return null;
  const browser = /Edg\//.test(agent) ? 'Edge' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome|CriOS/.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : null;
  const device = /iPhone/.test(agent) ? 'iPhone' : /iPad/.test(agent) ? 'iPad' : /Android/.test(agent) ? 'Android' : /Mac OS X/.test(agent) ? 'Mac' : /Windows/.test(agent) ? 'Windows' : /Linux/.test(agent) ? 'Linux' : null;
  return [browser, device].filter(Boolean).join(' on ') || null;
}

/** A line as it is read: a record's deletion says what kind of record, and an address in the app is never a name. */
function readable<T extends { action: string; target: string | null; detail: Record<string, unknown> }>(row: T): T {
  const area = row.action.startsWith('record.') && typeof row.detail.path === 'string' ? row.detail.path.split('/')[2] : null;
  // An import's line also holds what it made, to undo it: thousands of ids nobody reads here.
  const detail = row.action === 'import.post' ? (row.detail.support ? { support: row.detail.support } : {}) : row.detail;
  // A press inside a record or a setting (a call noted on a lead, a list put in order) changes it; only a press on the list itself adds one.
  const path = typeof row.detail.path === 'string' ? row.detail.path : null;
  const named = area ? `${area}.${row.action.split('.')[1]}` : row.action;
  const inside = path !== null && path.split('/').length > 3 && named.endsWith('.post') && !/^(restore|billing|invitations|privacy)\./.test(named);
  return { ...row, detail, action: inside ? named.replace(/post$/, 'patch') : named, target: row.target?.startsWith('/api/') ? null : row.target };
}

/** Writes each audited change to the firm's log after it succeeds (root hook, sees every route). */
export function auditHooks(app: FastifyInstance) {
  app.addHook('preHandler', async (request) => {
    if (request.method !== 'DELETE') return;
    const path = request.url.split('?')[0]!;
    const hit = nameOf.find(([re]) => re.test(path));
    if (!hit) return;
    const id = hit[0].exec(path)![1]!;
    const r = await db.execute(sql`select ${sql.raw(`"${hit[2]}"`)} as n from ${sql.raw(`"${hit[1]}"`)} where id = ${id}`);
    (request as FastifyRequest & { auditName?: string }).auditName = ((r.rows as Array<{ n: string }>)[0]?.n) ?? undefined;
  });
  app.addHook('onSend', async (request, reply, payload) => {
    const path = request.url.split('?')[0]!;
    // Taking all the firm's data changes nothing, but a firm must see that support did it.
    const takesData = path === '/api/privacy/export';
    if ((request.method === 'GET' && !takesData) || reply.statusCode >= 300 || isReplay(request)) return payload;
    const support = await supportOf(request).catch(() => null);
    const hit = audited.find(([re]) => re.test(path));
    // In a support session every change is logged, whatever it is (docs/research/support-login.md, SUP-010).
    if (support) {
      if (noChange.test(path) || !path.startsWith('/api/')) return payload;
      try {
        const ctx = await requireMember(request);
        const area = hit && hit[1] !== 'record' ? hit[1] : path.split('/')[2]!;
        // Adding a note to a lead changes the lead; it does not create one.
        const inside = !hit && /^\/api\/[a-z-]+\/[0-9a-f-]{36}\//.test(path);
        const verb = takesData ? 'export' : inside ? 'patch' : request.method.toLowerCase();
        const name = (request as FastifyRequest & { auditName?: string }).auditName ?? (await recordName(ctx.workspace.id, path)) ?? nameIn(payload);
        await audit(ctx, `${area}.${verb}`, name, { path, ...safeBody(request.body) }, clientIp(request as FastifyRequest));
      } catch (err) {
        request.log.error({ err }, 'A change by support was not logged');
      }
      return payload;
    }
    if (!hit || request.method === 'GET') return payload;
    // Record edits are in each record's own history; only deletions of records go here.
    if (hit[1] === 'record' && request.method !== 'DELETE') return payload;
    try {
      const ctx = await requireMember(request);
      const name = (request as FastifyRequest & { auditName?: string }).auditName ?? nameIn(payload);
      await audit(ctx, `${hit[1]}.${request.method.toLowerCase()}`, name ?? null, { path, ...safeBody(request.body) }, clientIp(request as FastifyRequest));
    } catch {
      // Not a firm request (sign-up, public form): nothing to log.
    }
    return payload;
  });
}

/** Settings > Audit log: settings and access changes, deletions and sign-ins, newest first, filterable by person and day. */
export async function auditRoutes(app: FastifyInstance) {
  app.get('/api/audit', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const q = z.object({ userId: z.string().max(64).optional(), days: z.coerce.number().int().min(1).max(365).default(30), kind: z.enum(['all', 'changes', 'signins', 'deletions', 'support']).default('all') }).parse(request.query);
    const since = sql`now() - make_interval(days => ${q.days})`;
    const ws = ctx.workspace.id;
    const [changes, signins] = await Promise.all([
      q.kind === 'signins'
        ? []
        : db
            .select({ id: firmAudit.id, at: firmAudit.createdAt, userId: firmAudit.userId, action: firmAudit.action, target: firmAudit.target, detail: firmAudit.detail, ip: firmAudit.ip, who: sql<string | null>`(select name from "user" where id = ${firmAudit.userId})` })
            .from(firmAudit)
            .where(and(eq(firmAudit.workspaceId, ws), gte(firmAudit.createdAt, since), q.userId ? eq(firmAudit.userId, q.userId) : undefined, q.kind === 'deletions' ? sql`${firmAudit.action} like '%.delete'` : q.kind === 'support' ? sql`${firmAudit.detail} ? 'support'` : undefined))
            .orderBy(desc(firmAudit.createdAt))
            .limit(500),
      q.kind === 'all' || q.kind === 'signins'
        ? ((
            await db.execute(sql`select s.id, s.created_at as at, s.user_id as "userId", 'signin' as action, u.name as who, s.ip_address as ip, s.user_agent as "userAgent"
              from session s join "user" u on u.id = s.user_id join membership m on m.user_id = s.user_id and m.workspace_id = ${ws}
              where s.created_at >= ${since} ${q.userId ? sql`and s.user_id = ${q.userId}` : sql``} order by s.created_at desc limit 300`)
          ).rows as Array<{ id: string; at: string; userId: string; action: string; who: string; ip: string | null; userAgent: string | null }>)
        : [],
    ]);
    const rows = [...changes.map((c) => readable(c)).map((c) => ({ ...c, support: Boolean(c.detail.support), at: new Date(c.at).toISOString() })), ...signins.map((s) => ({ ...s, at: new Date(s.at).toISOString(), support: false, target: deviceOf(s.userAgent), detail: {} }))].sort((a, b) => b.at.localeCompare(a.at));
    return { entries: rows.slice(0, 600) };
  });
}
