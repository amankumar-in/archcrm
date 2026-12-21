import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db, pool } from '../src/db/client.js';
import { sequenceEnrollment, task } from '../src/db/schema/index.js';
import { env } from '../src/env.js';
import { dueAt, runSequences } from '../src/lib/sequences.js';
import { call, firmWithMember, freshApp, type Client } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('follow-up sequences', () => {
  let owner: Client;
  let seqId: string;

  it('runs later days at 10 am India time', () => {
    const start = new Date('2026-12-21T15:00:00Z'); // 8:30 pm IST
    expect(dueAt(start, { day: 0, kind: 'email' })).toEqual(start);
    expect(dueAt(start, { day: 2, kind: 'call' })?.toISOString()).toBe('2026-12-23T04:30:00.000Z');
  });

  it('owners build a sequence from saved messages and their own text', async () => {
    ({ owner } = await firmWithMember(app, 'sales'));
    expect((await call(app, owner, 'POST', '/api/sequences', { name: 'Empty', steps: [] })).statusCode).toBe(400);
    const res = await call(app, owner, 'POST', '/api/sequences', {
      name: 'New enquiry',
      steps: [
        { day: 0, kind: 'email', templateId: 'starter-email-intro' },
        { day: 1, kind: 'whatsapp', templateId: 'starter-first-reply' },
        { day: 3, kind: 'call', body: 'Ask about the site visit' },
      ],
    });
    expect(res.statusCode).toBe(201);
    seqId = res.json().sequence.id;
  });

  it('sends the day-0 e-mail at once, turns WhatsApp steps into tasks, and stops once the client is reached', async () => {
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Arjun Rao', phone: '9876500031', email: 'arjun@example.com', source: 'referral' })).json().lead;
    const saved = { token: env.ZEPTOMAIL_TOKEN, from: env.MAIL_FROM };
    Object.assign(env, { ZEPTOMAIL_TOKEN: 'tok', MAIL_FROM: 'ArchCRM <noreply@valy.in>' });
    const sent: Array<{ subject: string; to: Array<{ email_address: { address: string } }> }> = [];
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (String(url).includes('/v1.1/email')) {
        sent.push(JSON.parse(String(init.body)));
        return new Response('{}', { status: 200 });
      }
      return realFetch(url, init);
    });
    try {
      const enrol = await call(app, owner, 'POST', `/api/leads/${l.id}/sequences`, { sequenceId: seqId });
      expect(enrol.statusCode).toBe(201);
      expect(sent).toHaveLength(1);
      expect(sent[0]!.to[0]!.email_address.address).toBe('arjun@example.com');
      expect(sent[0]!.subject).toMatch(/^Your home with /);
      // Only one active sequence per lead.
      expect((await call(app, owner, 'POST', `/api/leads/${l.id}/sequences`, { sequenceId: seqId })).statusCode).toBe(400);

      const [e] = await db.select().from(sequenceEnrollment).where(eq(sequenceEnrollment.leadId, l.id));
      expect(e!.nextStep).toBe(1);
      await db.update(sequenceEnrollment).set({ nextAt: new Date(Date.now() - 1000) }).where(eq(sequenceEnrollment.id, e!.id));
      await runSequences();
      const tasks = await db.select().from(task).where(eq(task.leadId, l.id));
      expect(tasks).toHaveLength(1);
      expect(tasks[0]!.title).toBe('WhatsApp Arjun Rao: First reply to an enquiry');
      expect(tasks[0]!.notes).toMatch(/^Hi Arjun, this is /);

      // The client picks up: the next run stops the sequence instead of adding the call task.
      await call(app, owner, 'POST', `/api/leads/${l.id}/activities`, { type: 'call', outcome: 'connected', body: 'Spoke' });
      await db.update(sequenceEnrollment).set({ nextAt: new Date(Date.now() - 1000) }).where(eq(sequenceEnrollment.id, e!.id));
      await runSequences();
      const after = (await call(app, owner, 'GET', `/api/leads/${l.id}/sequences`)).json().enrollments;
      expect(after[0]).toMatchObject({ status: 'stopped', stopReason: 'Client reached' });
      expect(await db.select().from(task).where(eq(task.leadId, l.id))).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
      Object.assign(env, { ZEPTOMAIL_TOKEN: saved.token, MAIL_FROM: saved.from });
    }
  });

  it('lets someone stop a sequence by hand', async () => {
    const l = (await call(app, owner, 'POST', '/api/leads', { name: 'Meera Nair', phone: '9876500032', source: 'referral' })).json().lead;
    const s = (await call(app, owner, 'POST', '/api/sequences', { name: 'Calls only', steps: [{ day: 2, kind: 'call' }] })).json().sequence;
    const list = (await call(app, owner, 'POST', `/api/leads/${l.id}/sequences`, { sequenceId: s.id })).json().enrollments;
    expect(list[0].status).toBe('active');
    const stopped = (await call(app, owner, 'DELETE', `/api/leads/${l.id}/sequences/${list[0].id}`)).json().enrollments;
    expect(stopped[0].status).toBe('stopped');
    expect((await call(app, owner, 'GET', '/api/sequences')).json().sequences.find((x: { id: string }) => x.id === s.id)).toMatchObject({ active: 0, enrolled: 1 });
  });
});
