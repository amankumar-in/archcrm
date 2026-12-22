import { previewing } from '../db/trial.js';
import { and, eq, isNull, lt } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { sentChange } from '../db/schema/index.js';
import { now, nowMs } from './clock.js';
import { requireMember } from './context.js';
import { HttpError } from './errors.js';

/** The number a phone gives each change, how long ago the person made it, and who made it. */
export const CHANGE_HEADER = 'x-change-id';
export const CHANGE_AGE_HEADER = 'x-change-age';
export const CHANGE_USER_HEADER = 'x-change-user';

const MAX_AGE = 60 * 24 * 3600_000;
/** A change still marked as being made after this long was cut off by a restart, so it may be made again. */
const STUCK_AFTER = 2 * 60_000;

type Tracked = FastifyRequest & { changeId?: string; replayed?: boolean };

/** True when the answer is an earlier one sent again, so nothing happened now (no automations, no audit entry). */
export const isReplay = (request: FastifyRequest) => Boolean((request as Tracked).replayed) || previewing();
export const hasChangeId = (request: FastifyRequest) => Boolean((request as Tracked).changeId);

/**
 * When the person did it, for work sent later from the phone. The phone sends an age, not a time, so a phone with the
 * wrong clock still records the right moment.
 */
export function capturedAt(request: FastifyRequest): Date {
  const age = hasChangeId(request) ? Number(request.headers[CHANGE_AGE_HEADER]) : 0;
  return Number.isFinite(age) && age > 0 ? new Date(nowMs() - Math.min(age, MAX_AGE)) : now();
}

/** Answers a repeated change with the first answer. Register before the routes. */
export function sentChangeHooks(app: FastifyInstance) {
  app.addHook('preHandler', async (request, reply) => {
    const id = request.headers[CHANGE_HEADER];
    if (typeof id !== 'string' || request.method === 'GET') return;
    if (!z.uuid().safeParse(id).success) throw new HttpError(400, 'bad_request', 'This change has no valid number.');
    const ctx = await requireMember(request);
    // Work saved on a shared phone is only ever sent as the person who did it.
    const madeBy = request.headers[CHANGE_USER_HEADER];
    if (typeof madeBy === 'string' && madeBy !== ctx.user.id) throw new HttpError(409, 'other_user', 'This was saved by someone else on this phone. They need to sign in to send it.');
    const path = `${request.method} ${request.url.split('?')[0]!}`;
    const claim = () => db.insert(sentChange).values({ id, workspaceId: ctx.workspace.id, userId: ctx.user.id, path }).onConflictDoNothing().returning({ id: sentChange.id });
    if (!(await claim()).length) {
      const [seen] = await db.select().from(sentChange).where(eq(sentChange.id, id));
      if (seen && (seen.userId !== ctx.user.id || seen.workspaceId !== ctx.workspace.id || seen.path !== path)) throw new HttpError(400, 'bad_request', 'This change number was already used.');
      if (seen?.status != null) {
        (request as Tracked).replayed = true;
        // The file being uploaded again is not needed.
        if (request.isMultipart?.()) request.raw.resume();
        if (seen.answer) reply.header('content-type', 'application/json; charset=utf-8');
        return reply.code(seen.status).send(seen.answer ?? undefined);
      }
      const taken = seen
        ? await db.update(sentChange).set({ createdAt: now() }).where(and(eq(sentChange.id, id), isNull(sentChange.status), lt(sentChange.createdAt, new Date(nowMs() - STUCK_AFTER)))).returning({ id: sentChange.id })
        : await claim();
      if (!taken.length) throw new HttpError(409, 'still_sending', 'This change is still being saved.');
    }
    (request as Tracked).changeId = id;
  });

  app.addHook('onSend', async (request, reply, payload) => {
    const id = (request as Tracked).changeId;
    if (!id) return payload;
    try {
      if (reply.statusCode < 300) await db.update(sentChange).set({ status: reply.statusCode, answer: typeof payload === 'string' && payload ? payload : null }).where(eq(sentChange.id, id));
      // Refused, so nothing was saved: the same change may be tried again after the person sorts it out.
      else await db.delete(sentChange).where(eq(sentChange.id, id));
    } catch (err) {
      request.log.error({ err }, 'Could not record a sent change');
    }
    return payload;
  });
}

/** Forgets numbers older than any change a phone could still send. */
export const forgetOldChanges = () => db.delete(sentChange).where(lt(sentChange.createdAt, new Date(nowMs() - MAX_AGE)));

export function startSentChangeJob(log: { warn: (o: object, m: string) => void }) {
  const run = () => void forgetOldChanges().catch((err: unknown) => log.warn({ err: String(err) }, 'Old sent changes not cleared'));
  run();
  setInterval(run, 24 * 3600_000).unref();
}
