// An organization connects its own WhatsApp Business number (Meta Embedded Signup) and sends from it.
import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { whatsappAccount } from '../db/schema/index.js';
import { env } from '../env.js';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest } from '../lib/errors.js';
import { connectWhatsApp, listTemplates, sendWhatsAppTemplate, sendWhatsAppText, waAccount, waSignupEnabled } from '../lib/whatsapp.js';

/** Send a lead's or contact's WhatsApp from the organization's number: a template when one is chosen, else a text. */
export async function sendFromOrgNumber(workspaceId: string, phone: string, body: string, template?: { name: string; language: string; params: string[] }) {
  if (template) return sendWhatsAppTemplate(workspaceId, phone, template);
  if (!(await sendWhatsAppText(workspaceId, phone, body))) throw badRequest('Connect your WhatsApp number in Settings first.');
}

const view = (a: typeof whatsappAccount.$inferSelect | null) =>
  a && { phoneNumberId: a.phoneNumberId, wabaId: a.wabaId, displayPhone: a.displayPhone, verifiedName: a.verifiedName, createdAt: a.createdAt };

export async function whatsappRoutes(app: FastifyInstance) {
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
