import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { previewing, trial } from '../db/trial.js';
import { ensureCatalogue } from '../routes/quote-catalogue.js';
import { requireMember } from './context.js';
import { badRequest } from './errors.js';

/**
 * Opening a new quotation, invoice, credit note or order must not store one. The screen picks an id and asks for the paper
 * here: it is really made, read, and undone. The first thing typed, attached or sent makes it for good, with the same id.
 */
const MAKES = /^\/api\/(quotations|invoices|purchase-orders)(\/[0-9a-f-]{36}\/(credit-note|debit-note|clone|convert|invoice))?$/;

class Undo extends Error {}

export function unsavedRoutes(app: FastifyInstance) {
  app.addHook('onRequest', (request, _reply, done) => {
    const newId = z.uuid().safeParse((request.query as { newId?: string } | undefined)?.newId).data;
    if (!newId) return done();
    trial.run({ ...trial.getStore(), newId }, done);
  });

  app.post('/api/unsaved', async (request, reply) => {
    const ctx = await requireMember(request);
    if (previewing()) throw badRequest('This cannot be opened.');
    const body = z.object({ id: z.uuid(), url: z.string().regex(MAKES), json: z.unknown().optional(), get: z.string().startsWith('/api/').max(500) }).parse(request.body);
    if (!body.get.includes(body.id)) throw badRequest('This cannot be opened.');
    // A firm's catalogue is made the first time it is needed. That is kept: the screen goes on to use its ids.
    if (body.url.startsWith('/api/quotations')) await ensureCatalogue(ctx.workspace, ctx.user.id);
    const headers = Object.fromEntries(['cookie', 'origin', 'x-workspace-id'].flatMap((k) => (request.headers[k] ? [[k, String(request.headers[k])]] : [])));
    let status = 500;
    let answer: unknown = null;
    await db
      .transaction(async (tx) => {
        const store: Parameters<typeof trial.run>[0] = { tx };
        try {
          await trial.run(store, async () => {
            const made = await app.inject({ method: 'POST', url: `${body.url}?newId=${body.id}`, headers, payload: (body.json ?? {}) as object });
            status = made.statusCode;
            answer = made.json();
            if (made.statusCode >= 300) return;
            // There already is one (a credit note being drafted): that one opens instead.
            const id = Object.values(answer as Record<string, { id?: string } | null>).find((x) => x && typeof x === 'object' && x.id)?.id;
            if (id && id !== body.id) return void (answer = { existing: id });
            const got = await app.inject({ method: 'GET', url: body.get, headers });
            status = got.statusCode;
            answer = got.json();
          });
        } finally {
          store.over = true;
        }
        throw new Undo();
      })
      .catch((e: unknown) => {
        if (!(e instanceof Undo)) throw e;
      });
    return reply.code(status).send(answer);
  });
}
