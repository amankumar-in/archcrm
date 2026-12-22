// The map of leads, site visits and projects, and setting where one is.
import { and, desc, eq, gte, inArray, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Permission } from '../access/permissions.js';
import { db } from '../db/client.js';
import { lead, project, siteVisit, user } from '../db/schema/index.js';
import { cleanAddress } from '../lib/address.js';
import { sqlStartOfTodayIst } from '../lib/clock.js';
import { assertCan, requireMember, type WorkspaceContext } from '../lib/context.js';
import { leadBase, openLead } from '../lib/counts.js';
import { badRequest, notFound } from '../lib/errors.js';
import { isGoogleMapsUrl, placeOfLink, placeVisit, positionInLink, positionOfLink, type Position } from '../lib/geo.js';
import { among, peopleFor } from '../lib/record-access.js';
import { labelOf, leadOptions } from '../modules/lead-options.js';
import { loadLead } from './leads.js';
import { loadVisit } from './visits.js';
import { loadProject } from './projects.js';

const kinds = ['lead', 'visit', 'project'] as const;
type Kind = (typeof kinds)[number];
const viewOf: Record<Kind, Permission> = { lead: 'leads.view', visit: 'site_visits.view', project: 'projects.view' };
const editOf: Record<Kind, Permission> = { lead: 'leads.edit', visit: 'site_visits.edit', project: 'projects.edit' };
const LIMIT = 2000;

/** Where a position came from: a pin someone set, a Google Maps link, a check-in, or a site visit of this lead or project. */
type From = 'pin' | 'link' | 'checkin' | 'visit' | 'lead';
interface MapItem {
  kind: Kind;
  id: string;
  number: number;
  name: string;
  status: string;
  statusLabel: string | null;
  address: string | null;
  phone: string | null;
  person: string | null;
  when: string | null;
  position: (Position & { from: From }) | null;
}

const visitLat = sql`coalesce(v.lat, v.check_in_lat)`;
const visitLng = sql`case when v.lat is not null then v.lng else v.check_in_lng end`;
/** The latest visit with a position, for a lead or project without its own pin. */
const fromVisit = (match: SQL) => sql<[number, number] | null>`(select json_build_array(${visitLat}, ${visitLng}) from site_visit v where ${match} and ${visitLat} is not null order by (v.status = 'cancelled'), v.scheduled_at desc limit 1)`;
const at = (p: [number, number] | null, from: From) => (p ? { lat: p[0], lng: p[1], from } : null);

export async function mapRoutes(app: FastifyInstance) {
  const leads = (ctx: WorkspaceContext, where: SQL | undefined) =>
    db
      .select({ id: lead.id, number: lead.number, name: lead.name, status: lead.status, locality: lead.locality, city: lead.city, phone: lead.phone, person: user.name, lat: lead.lat, lng: lead.lng, visit: fromVisit(sql`v.lead_id = ${lead.id}`), stage: sql<string | null>`(select s.name from deal d join pipeline_stage s on s.id = d.stage_id where d.lead_id = ${lead.id} and d.archived_at is null and ${lead.status} = 'converted')` })
      .from(lead)
      .leftJoin(user, eq(user.id, lead.ownerId))
      .where(and(leadBase(ctx), eq(lead.isTest, false), where))
      .orderBy(desc(lead.createdAt))
      .limit(LIMIT + 1)
      .then((rows) =>
        rows.map((x): MapItem => ({ kind: 'lead', id: x.id, number: x.number, name: x.name, status: x.status, statusLabel: x.stage ?? labelOf(leadOptions.statuses, x.status), address: [x.locality, x.city].filter(Boolean).join(', ') || null, phone: x.phone, person: x.person, when: null, position: x.lat != null && x.lng != null ? { lat: x.lat, lng: x.lng, from: 'pin' } : at(x.visit, 'visit') })),
      );

  const visits = async (ctx: WorkspaceContext, where: SQL | undefined) => {
    const rows = await db
      .select({ v: siteVisit, person: user.name })
      .from(siteVisit)
      .leftJoin(user, eq(user.id, siteVisit.assignedTo))
      .where(and(eq(siteVisit.workspaceId, ctx.workspace.id), among(ctx, siteVisit.assignedTo, siteVisit.createdBy), where))
      .orderBy(desc(siteVisit.scheduledAt))
      .limit(LIMIT + 1);
    // Links pasted before the map existed, or while Google was not answering.
    const unread = rows.filter(({ v }) => v.mapsUrl && !v.geoFrom);
    const later: Array<() => Promise<void>> = [];
    for (const { v } of unread) {
      const p = positionInLink(v.mapsUrl!);
      if (p) Object.assign(v, p, { geoFrom: 'link' });
      later.push(() => placeVisit(v.id, v.mapsUrl!));
    }
    const batch = later.slice(0, 40);
    void (async () => {
      for (const run of batch) await run();
    })();
    const items = rows.map(({ v, person }): MapItem => ({
      kind: 'visit',
      id: v.id,
      number: v.number,
      name: v.contactName,
      status: v.status,
      statusLabel: null,
      address: cleanAddress(v.address),
      phone: v.contactPhone,
      person,
      when: v.scheduledAt.toISOString(),
      position: v.lat != null && v.lng != null ? { lat: v.lat, lng: v.lng, from: v.geoFrom === 'pin' ? 'pin' : 'link' } : v.checkInLat != null && v.checkInLng != null ? { lat: v.checkInLat, lng: v.checkInLng, from: 'checkin' } : null,
    }));
    return { items, reading: unread.some(({ v }) => v.lat == null) };
  };

  const projects = (ctx: WorkspaceContext, where: SQL | undefined) =>
    db
      .select({
        id: project.id,
        number: project.number,
        name: project.name,
        status: project.status,
        address: project.siteAddress,
        phone: project.clientPhone,
        person: user.name,
        lat: project.lat,
        lng: project.lng,
        visit: fromVisit(sql`(v.project_id = ${project.id} or (v.project_id is null and v.lead_id = ${project.leadId}))`),
        lead: sql<[number, number] | null>`(select json_build_array(l.lat, l.lng) from lead l where l.id = ${project.leadId} and l.lat is not null)`,
      })
      .from(project)
      .leftJoin(user, eq(user.id, project.managerId))
      .where(and(eq(project.workspaceId, ctx.workspace.id), among(ctx, project.managerId, project.supervisorId, project.createdBy), isNull(project.archivedAt), where))
      .orderBy(desc(project.updatedAt))
      .limit(LIMIT + 1)
      .then((rows) =>
        rows.map((x): MapItem => ({ kind: 'project', id: x.id, number: x.number, name: x.name, status: x.status, statusLabel: null, address: cleanAddress(x.address), phone: x.phone, person: x.person, when: null, position: x.lat != null && x.lng != null ? { lat: x.lat, lng: x.lng, from: 'pin' } : (at(x.visit, 'visit') ?? at(x.lead, 'lead')) })),
      );

  app.get('/api/map', async (request) => {
    const ctx = await requireMember(request);
    const q = z
      .object({ kinds: z.string().max(60).default('lead,visit,project'), person: z.string().max(80).optional(), show: z.enum(['open', 'all']).default('open'), visits: z.enum(['today', 'week', 'all']).default('all') })
      .parse(request.query);
    const asked = q.kinds.split(',');
    const may = kinds.filter((k) => ctx.permissions.has(viewOf[k]));
    const wanted = may.filter((k) => asked.includes(k));
    const people = peopleFor(ctx, q.person);
    const open = q.show === 'open';
    const start = sqlStartOfTodayIst();
    const [l, v, p] = await Promise.all([
      wanted.includes('lead') ? leads(ctx, and(open ? openLead : undefined, people && inArray(lead.ownerId, people))) : [],
      wanted.includes('visit')
        ? visits(
            ctx,
            and(
              open ? inArray(siteVisit.status, ['scheduled', 'checked_in']) : undefined,
              q.visits !== 'all' ? and(gte(siteVisit.scheduledAt, start), lt(siteVisit.scheduledAt, sql`${start} + ${q.visits === 'today' ? '1 day' : '7 days'}::interval`)) : undefined,
              people && inArray(siteVisit.assignedTo, people),
            ),
          )
        : { items: [], reading: false },
      wanted.includes('project') ? projects(ctx, and(open ? inArray(project.status, ['planning', 'in_progress', 'on_hold']) : undefined, people && or(inArray(project.managerId, people), inArray(project.supervisorId, people)))) : [],
    ]);
    const lists = [l, v.items, p];
    return {
      items: lists.flatMap((x) => x.slice(0, LIMIT)),
      /** Some kind has more records than the map loads: the oldest are left out. */
      cut: lists.some((x) => x.length > LIMIT),
      /** Short Google links are being read; asking again in a moment shows more. */
      reading: v.reading,
      may,
      mayEdit: may.filter((k) => ctx.permissions.has(editOf[k])),
    };
  });

  const one = async (ctx: WorkspaceContext, kind: string, id: string) => {
    if (!kinds.includes(kind as Kind)) throw notFound();
    const k = kind as Kind;
    assertCan(ctx, viewOf[k]);
    if (k === 'lead') await loadLead(ctx, id);
    else if (k === 'visit') await loadVisit(ctx, id);
    else await loadProject(ctx, id);
    return k;
  };
  const read = async (ctx: WorkspaceContext, k: Kind, id: string) => {
    const [item] = k === 'lead' ? await leads(ctx, eq(lead.id, id)) : k === 'visit' ? (await visits(ctx, eq(siteVisit.id, id))).items : await projects(ctx, eq(project.id, id));
    return { position: item?.position ?? null, mayEdit: ctx.permissions.has(editOf[k]) };
  };

  /** What a pasted Google Maps link points to, so the form can show the place at once. */
  app.post('/api/map/read-link', async (request) => {
    await requireMember(request);
    const { mapsUrl } = z.object({ mapsUrl: z.string().trim().max(2000).refine(isGoogleMapsUrl, 'Paste a Google Maps link (Share, then Copy link in Google Maps).') }).parse(request.body);
    return placeOfLink(mapsUrl).catch(() => ({ position: null, name: null }));
  });

  app.get<{ Params: { kind: string; id: string } }>('/api/map/:kind/:id', async (request) => {
    const ctx = await requireMember(request);
    return read(ctx, await one(ctx, request.params.kind, request.params.id), request.params.id);
  });

  /** Set where it is: a point, a Google Maps link, or null to go back to the automatic position. */
  app.put<{ Params: { kind: string; id: string } }>('/api/map/:kind/:id', async (request) => {
    const ctx = await requireMember(request);
    const id = request.params.id;
    const k = await one(ctx, request.params.kind, id);
    assertCan(ctx, editOf[k]);
    const b = z
      .object({ position: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullish(), mapsUrl: z.string().trim().max(2000).optional() })
      .parse(request.body);
    let p: Position | null = b.position ?? null;
    if (b.mapsUrl) {
      if (!isGoogleMapsUrl(b.mapsUrl)) throw badRequest('Paste a Google Maps link (Share, then Copy link in Google Maps).');
      try {
        p = await positionOfLink(b.mapsUrl);
      } catch {
        throw badRequest('Google Maps did not answer. Try again, or press the site on the map.');
      }
      if (!p) throw badRequest('This link does not say exactly where the place is. Press the site on the map instead.');
    }
    const at_ = { lat: p?.lat ?? null, lng: p?.lng ?? null };
    if (k === 'lead') await db.update(lead).set(at_).where(eq(lead.id, id));
    else if (k === 'project') await db.update(project).set(at_).where(eq(project.id, id));
    else {
      const [v] = await db.update(siteVisit).set({ ...at_, geoFrom: p ? 'pin' : null }).where(eq(siteVisit.id, id)).returning({ mapsUrl: siteVisit.mapsUrl });
      if (!p && v?.mapsUrl) await placeVisit(id, v.mapsUrl);
    }
    return read(ctx, k, id);
  });
}
