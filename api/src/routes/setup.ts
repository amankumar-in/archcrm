// Settings > Setup: industry setups to add in one go, and the firm's setup as a file to keep or move to another firm.
import type { FastifyInstance } from 'fastify';
import { assertCan, requireMember } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { exportSetup, importSetup, setupFile } from '../lib/setup.js';
import { setupTemplates } from '../modules/setup-templates.js';

export async function setupRoutes(app: FastifyInstance) {
  app.get('/api/setup/templates', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    return {
      firmType: ctx.workspace.firmType,
      templates: Object.entries(setupTemplates).map(([key, t]) => ({ key, name: t.name, about: t.about, counts: { pipelines: (t.file.pipelines ?? []).length, fields: (t.file.fields ?? []).length, checklists: (t.file.checklists ?? []).length, messages: (t.file.messages ?? []).length, sequences: (t.file.sequences ?? []).length } })),
    };
  });

  app.post<{ Params: { key: string } }>('/api/setup/templates/:key/apply', async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const t = setupTemplates[request.params.key];
    if (!t) throw notFound('Setup');
    return { added: await importSetup(ctx, t.file) };
  });

  app.get('/api/setup/export', async (request, reply) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const file = await exportSetup(ctx.workspace.id);
    reply.header('Content-Type', 'application/json; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="archcrm-setup-${ctx.workspace.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.json"`);
    return reply.send(JSON.stringify(file, null, 2));
  });

  app.post('/api/setup/import', { bodyLimit: 2 * 1024 * 1024 }, async (request) => {
    const ctx = await requireMember(request);
    assertCan(ctx, 'settings.workspace');
    const parsed = setupFile.safeParse((request.body as { setup?: unknown } | null)?.setup);
    if (!parsed.success) throw badRequest('This isn’t an ArchCRM setup file, or it was changed by hand in a way that can’t be read.');
    return { added: await importSetup(ctx, parsed.data) };
  });
}

