import { placeName } from '../lib/city.js';
import { clientIp } from '../lib/ip.js';
import { nowMs } from '../lib/clock.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { siteEnquiry } from '../db/schema/index.js';
import { HttpError } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';
import { firmTypeKeys } from '../modules/firm-kinds.js';

// Small in-memory limit per IP for the public forms (one API instance).
const hits = new Map<string, number[]>();
export function rateLimit(ip: string, max = 5, windowMs = 10 * 60 * 1000) {
  const now = nowMs();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new HttpError(429, 'too_many', 'Too many requests. Please try again in a few minutes.');
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 10_000) hits.clear();
}

export const teamSizes = ['Just me', '2 to 10', '11 to 25', '26 to 50', 'More than 50'] as const;

const text = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const demoBody = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(120),
  firm: z.string().trim().min(1, 'Enter your organization name.').max(120),
  email: z.email('Enter a valid email address.').max(200).transform((e) => e.toLowerCase()),
  phone: z.string().trim().transform((v, ctx) => {
    const n = normalizePhone(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid mobile number.' });
      return z.NEVER;
    }
    return n;
  }),
  city: text(80).transform(placeName),
  teamSize: z.enum(teamSizes).optional(),
  firmType: z.enum(firmTypeKeys).optional(),
  preferredTime: text(120),
  message: text(2000),
  utm: text(500),
  // Honeypot: real people never fill this hidden field.
  website: z.string().max(0).optional(),
});

const newsletterBody = z.object({
  email: z.email('Enter a valid email address.').max(200).transform((e) => e.toLowerCase()),
  website: z.string().max(0).optional(),
});

export async function publicRoutes(app: FastifyInstance) {
  app.post('/api/public/demo-requests', async (request, reply) => {
    rateLimit(clientIp(request));
    const { website: _website, ...body } = demoBody.parse(request.body);
    await db.insert(siteEnquiry).values({ type: 'demo', ...body });
    return reply.code(201).send({ ok: true });
  });

  app.post('/api/public/newsletter', async (request, reply) => {
    rateLimit(clientIp(request));
    const { email } = newsletterBody.parse(request.body);
    await db.insert(siteEnquiry).values({ type: 'newsletter', email });
    return reply.code(201).send({ ok: true });
  });
}
