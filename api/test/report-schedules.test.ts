import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { pool } from '../src/db/client.js';
import { env } from '../src/env.js';
import { isDue, periodFor, sendDueSchedules } from '../src/routes/report-schedules.js';
import { call, firmWithMember, freshApp } from './helpers.js';

let app: FastifyInstance;
beforeAll(async () => {
  app = await freshApp();
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

describe('scheduled report e-mails', () => {
  it('works out the period and the day it is due', () => {
    expect(periodFor('daily', '2026-12-22')).toEqual({ from: '2026-12-21', to: '2026-12-21' });
    expect(periodFor('weekly', '2026-12-21')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(periodFor('monthly', '2027-01-01')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    // 21 Dec 2026 is a Monday. Times are India time, shifted into UTC fields.
    const at = (d: string, h: number) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00Z`);
    expect(isDue('weekly', null, at('2026-12-21', 9))).toBe(true);
    expect(isDue('weekly', null, at('2026-12-22', 9))).toBe(false);
    expect(isDue('weekly', null, at('2026-12-21', 7))).toBe(false);
    expect(isDue('daily', '2026-12-22', at('2026-12-22', 9))).toBe(false);
    expect(isDue('monthly', null, at('2027-01-01', 8))).toBe(true);
  });

  it('e-mails the headline figures to each person chosen, once a day, and only members can receive it', async () => {
    const { owner } = await firmWithMember(app, 'sales');
    const members = (await call(app, owner, 'GET', '/api/members')).json().members as Array<{ userId: string; roleKey: string; email: string }>;
    const ids = members.map((m) => m.userId);
    await call(app, owner, 'POST', '/api/leads', { name: 'Anil Shah', phone: '9822001122', source: 'facebook' });
    expect((await call(app, owner, 'POST', '/api/report-schedules', { reportKey: 'funnel', frequency: 'daily', recipients: ['not-a-member'] })).statusCode).toBe(400);
    const created = await call(app, owner, 'POST', '/api/report-schedules', { reportKey: 'funnel', frequency: 'daily', recipients: ids });
    expect(created.statusCode).toBe(201);
    expect((await call(app, owner, 'GET', '/api/report-schedules?report=funnel')).json().schedules).toHaveLength(1);

    const saved = { key: env.RESEND_API_KEY, from: env.MAIL_FROM, zk: (env as Record<string, unknown>).ZEPTOMAIL_TOKEN };
    Object.assign(env, { RESEND_API_KEY: 'test', MAIL_FROM: 'ArchCRM <noreply@archcrm.test>', ZEPTOMAIL_TOKEN: undefined });
    const sent: Array<{ to: string[]; subject: string; text: string }> = [];
    const real = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
      if (String(url).includes('api.resend.com')) {
        sent.push(JSON.parse(String(init?.body)));
        return new Response('{}', { status: 200 });
      }
      return real(url, init);
    });
    try {
      // Tomorrow 9 AM India time: the lead added today is in yesterday's funnel.
      const tomorrow = new Date(Date.now() + 330 * 60_000 + 86_400_000);
      tomorrow.setUTCHours(9, 0, 0, 0);
      await sendDueSchedules(undefined, tomorrow);
      const mine = sent.filter((m) => m.subject.startsWith('Lead funnel'));
      expect(mine.map((m) => m.to[0]).sort()).toEqual(members.map((m) => m.email).sort());
      expect(mine[0]!.text).toContain('Leads: 1');
      expect(mine[0]!.text).toContain('/app/reports?report=funnel');
      // Not twice in a day.
      await sendDueSchedules(undefined, tomorrow);
      expect(sent.filter((m) => m.subject.startsWith('Lead funnel'))).toHaveLength(members.length);
    } finally {
      vi.unstubAllGlobals();
      Object.assign(env, { RESEND_API_KEY: saved.key, MAIL_FROM: saved.from, ZEPTOMAIL_TOKEN: saved.zk });
    }
  });
});
