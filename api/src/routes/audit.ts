import { isReplay } from '../lib/sent-changes.js';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { firmAudit } from '../db/schema/index.js';
import { audit } from '../lib/audit.js';
import { assertCan, requireMember } from '../lib/context.js';
import { clientIp } from '../lib/ip.js';

/** Changes worth a line in the firm's audit log: who changed access, settings and data, and deletions. */
const audited: Array<[RegExp, string]> = [
  [/^\/api\/roles(\/|$)/, 'roles'],
  [/^\/api\/members(\/|$)/, 'members'],
  [/^\/api\/invitations(\/|$)/, 'invitations'],
  [/^\/api\/teams(\/|$)/, 'teams'],
  [/^\/api\/custom-fields(\/|$)/, 'fields'],
  [/^\/api\/validation-rules(\/|$)/, 'validation_rules'],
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
];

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
    if (request.method === 'GET' || reply.statusCode >= 300 || isReplay(request)) return payload;
    const path = request.url.split('?')[0]!;
    const hit = audited.find(([re]) => re.test(path));
    if (!hit) return payload;
    // Record edits are in each record's own history; only deletions of records go here.
    if (hit[1] === 'record' && request.method !== 'DELETE') return payload;
    try {
      const ctx = await requireMember(request);
      let name: string | null = (request as FastifyRequest & { auditName?: string }).auditName ?? null;
      if (!name && typeof payload === 'string' && payload.startsWith('{')) {
        const j = JSON.parse(payload) as Record<string, Record<string, unknown> | undefined>;
        const first = Object.values(j).find((v) => v && typeof v === 'object' && !Array.isArray(v)) as Record<string, unknown> | undefined;
        name = (first?.name ?? first?.label ?? first?.title ?? first?.email ?? null) as string | null;
      }
      const body = (request.body ?? {}) as Record<string, unknown>;
      const safe = Object.fromEntries(Object.entries(body).filter(([k]) => !/password|secret|token|key/i.test(k)).slice(0, 12));
      await audit(ctx, `${hit[1]}.${request.method.toLowerCase()}`, name ?? path, { path, ...safe }, clientIp(request as FastifyRequest));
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
    const q = z.object({ userId: z.string().max(64).optional(), days: z.coerce.number().int().min(1).max(365).default(30), kind: z.enum(['all', 'changes', 'signins', 'deletions']).default('all') }).parse(request.query);
    const since = sql`now() - make_interval(days => ${q.days})`;
    const ws = ctx.workspace.id;
    const [changes, signins] = await Promise.all([
      q.kind === 'signins'
        ? []
        : db
            .select({ id: firmAudit.id, at: firmAudit.createdAt, userId: firmAudit.userId, action: firmAudit.action, target: firmAudit.target, detail: firmAudit.detail, ip: firmAudit.ip, who: sql<string | null>`(select name from "user" where id = ${firmAudit.userId})` })
            .from(firmAudit)
            .where(and(eq(firmAudit.workspaceId, ws), gte(firmAudit.createdAt, since), q.userId ? eq(firmAudit.userId, q.userId) : undefined, q.kind === 'deletions' ? sql`${firmAudit.action} like '%.delete'` : undefined))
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
    const rows = [...changes.map((c) => ({ ...c, at: new Date(c.at).toISOString() })), ...signins.map((s) => ({ ...s, at: new Date(s.at).toISOString(), target: s.userAgent, detail: {} }))].sort((a, b) => b.at.localeCompare(a.at));
    return { entries: rows.slice(0, 600) };
  });
}
