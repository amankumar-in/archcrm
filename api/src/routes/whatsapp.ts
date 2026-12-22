// An organization connects its own WhatsApp Business number (Meta Embedded Signup) and sends from it.
import type { FastifyInstance } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { membership, whatsappAccount, workspace } from '../db/schema/index.js';
import { smsEnabled } from '../lib/sms.js';
import { env } from '../env.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';
import { askForTeamTemplate, teamTemplate, type TeamTemplate } from '../lib/team-whatsapp.js';
import { connectWhatsApp, listTemplates, sendWhatsAppTemplate, sendWhatsAppText, waAccount, waSignupEnabled } from '../lib/whatsapp.js';

/** Send a lead's or contact's WhatsApp from the organization's number: a template when one is chosen, else a text. */
export async function sendFromOrgNumber(workspaceId: string, phone: string, body: string, template?: { name: string; language: string; params: string[] }) {
  if (template) return sendWhatsAppTemplate(workspaceId, phone, template);
  if (!(await sendWhatsAppText(workspaceId, phone, body))) throw badRequest('Connect your WhatsApp number in Settings first.');
}

const view = (a: typeof whatsappAccount.$inferSelect | null) =>
  a && { phoneNumberId: a.phoneNumberId, wabaId: a.wabaId, displayPhone: a.displayPhone, verifiedName: a.verifiedName, createdAt: a.createdAt };

export async function whatsappRoutes(app: FastifyInstance) {
  /** Client reminders before site visits and meetings (Settings > WhatsApp). */
  app.get('/api/client-reminders', async (request) => {
    const ctx = await requireMember(request);
    return { settings: ctx.workspace.clientReminders ?? { on: false, channel: 'whatsapp', hours: [24], template: null }, whatsappConnected: Boolean(await waAccount(ctx.workspace.id)), smsReady: smsEnabled() };
  });
  app.put('/api/client-reminders', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const b = z
      .object({ on: z.boolean(), channel: z.enum(['whatsapp', 'sms']), hours: z.array(z.union([z.literal(2), z.literal(24)])).max(2), template: z.object({ name: z.string().max(200), language: z.string().max(20) }).nullish() })
      .parse(request.body);
    if (b.on && !b.hours.length) throw badRequest('Choose when to remind the client.');
    if (b.on && b.channel === 'whatsapp' && !b.template) throw badRequest('Choose the approved WhatsApp template to send.');
    if (b.on && b.channel === 'sms' && !smsEnabled()) throw badRequest('Texting is switched off. Use WhatsApp instead.');
    const settings = { ...b, hours: [...new Set(b.hours)].sort((x, y) => y - x), template: b.template ?? null };
    await db.update(workspace).set({ clientReminders: settings }).where(eq(workspace.id, ctx.workspace.id));
    return { settings };
  });

  /** WhatsApp notifications to the firm's own people (Settings > WhatsApp). */
  const teamView = async (workspaceId: string, asked?: TeamTemplate) => {
    const acc = await waAccount(workspaceId);
    const [firm] = await db.select({ s: workspace.teamWhatsapp }).from(workspace).where(eq(workspace.id, workspaceId));
    const people = await db.select({ prefs: membership.notifyPrefs, phone: membership.alertPhone }).from(membership).where(and(eq(membership.workspaceId, workspaceId), eq(membership.status, 'active')));
    let template: TeamTemplate | null = asked ?? null;
    let templateError: string | null = null;
    if (acc && !template) {
      try {
        template = await teamTemplate(acc, true);
      } catch (e) {
        templateError = (e as Error).message;
      }
    }
    return { connected: Boolean(acc), on: Boolean(firm?.s.on), problem: firm?.s.problem ?? null, problemAt: firm?.s.problemAt ?? null, template: template && { state: template.state, reason: template.reason, marketing: template.marketing }, templateError, people: people.filter((p) => p.phone && p.prefs.whatsapp).length, team: people.length };
  };
  app.get('/api/team-whatsapp', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    return teamView(ctx.workspace.id);
  });
  app.post('/api/team-whatsapp/template', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const acc = await waAccount(ctx.workspace.id);
    if (!acc) throw badRequest('Connect your WhatsApp number first.');
    return teamView(ctx.workspace.id, await askForTeamTemplate(acc));
  });
  app.put('/api/team-whatsapp', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const { on } = z.object({ on: z.boolean() }).parse(request.body);
    let template: TeamTemplate | undefined;
    if (on) {
      const acc = await waAccount(ctx.workspace.id);
      if (!acc) throw badRequest('Connect your WhatsApp number first.');
      template = await teamTemplate(acc, true);
      if (template.state !== 'approved') throw badRequest('WhatsApp has to approve the message first.');
    }
    await db.update(workspace).set({ teamWhatsapp: { on } }).where(eq(workspace.id, ctx.workspace.id));
    return teamView(ctx.workspace.id, template);
  });

  app.get('/api/whatsapp', async (request) => {
    const ctx = await requireMember(request);
    const acc = await waAccount(ctx.workspace.id);
    return {
      account: view(acc),
      signup: waSignupEnabled() ? { appId: env.META_APP_ID, configId: env.META_WA_CONFIG_ID, graphVersion: env.META_GRAPH_VERSION } : null,
    };
  });

  app.post('/api/whatsapp/connect', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const body = z.object({ code: z.string().min(1), phoneNumberId: z.string().regex(/^\d+$/), wabaId: z.string().regex(/^\d+$/), businessId: z.string().regex(/^\d+$/).nullish() }).parse(request.body);
    const [taken] = await db.select({ ws: whatsappAccount.workspaceId }).from(whatsappAccount).where(eq(whatsappAccount.phoneNumberId, body.phoneNumberId));
    if (taken && taken.ws !== ctx.workspace.id) throw badRequest('This WhatsApp number is already connected to another organization.');
    return { account: view(await connectWhatsApp(ctx.workspace.id, ctx.user.id, body)) };
  });

  app.delete('/api/whatsapp', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    await db.delete(whatsappAccount).where(eq(whatsappAccount.workspaceId, ctx.workspace.id));
    return { ok: true };
  });

  app.get('/api/whatsapp/templates', async (request) => {
    const ctx = await requireMember(request);
    return { templates: await listTemplates(ctx.workspace.id) };
  });
}
