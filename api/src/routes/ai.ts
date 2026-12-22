// AI assist (HubSpot's AI email writer, Zoho Zia): drafts a WhatsApp message, e-mail or SMS to a lead or contact from
// its details and recent activity, for the person to read and edit before sending. Nothing is sent by the AI.
import { and, desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { contact, contactActivity, lead, leadActivity } from '../db/schema/index.js';
import { aiEnabled, chat } from '../lib/ai.js';
import { requireMember } from '../lib/context.js';
import { notFound } from '../lib/errors.js';

const channelRules: Record<string, string> = {
  whatsapp: 'A WhatsApp message: short, warm, no subject line, at most 5 sentences, no emojis unless asked.',
  sms: 'An SMS: one or two plain sentences, under 300 characters, no emojis.',
  email: 'An e-mail: first line "Subject: ..." then a blank line and the body, polite and specific, under 150 words.',
};

export async function aiRoutes(app: FastifyInstance) {
  app.get('/api/ai/status', async (request) => {
    await requireMember(request);
    return { enabled: aiEnabled() };
  });

  app.post('/api/ai/draft', async (request) => {
    const ctx = await requireMember(request);
    const body = z
      .object({ recordType: z.enum(['lead', 'contact']), recordId: z.uuid(), channel: z.enum(['whatsapp', 'email', 'sms']), instruction: z.string().trim().max(500).default('') })
      .parse(request.body);
    let facts: string[] = [];
    let recent: string[] = [];
    if (body.recordType === 'lead') {
      const [l] = await db.select().from(lead).where(and(eq(lead.id, body.recordId), eq(lead.workspaceId, ctx.workspace.id)));
      if (!l) throw notFound('Lead');
      facts = [`Name: ${l.name}`, l.city || l.locality ? `Area: ${[l.locality, l.city].filter(Boolean).join(', ')}` : '', l.service ? `Wants: ${l.service}` : '', l.configuration ? `Home: ${l.configuration}` : '', l.propertyType ? `Property: ${l.propertyType}` : '', l.budget ? `Budget: ${l.budget}` : '', l.carpetArea ? `Carpet area: ${l.carpetArea} sq ft` : '', l.possessionDate ? `Possession: ${l.possessionDate}` : '', l.requirements ? `Notes: ${l.requirements}` : '', `Stage: ${l.status}`];
      recent = (await db.select({ type: leadActivity.type, body: leadActivity.body, at: leadActivity.createdAt }).from(leadActivity).where(eq(leadActivity.leadId, l.id)).orderBy(desc(leadActivity.createdAt)).limit(8)).map((a) => `${a.at.toISOString().slice(0, 10)} ${a.type}: ${(a.body ?? '').slice(0, 300)}`);
    } else {
      const [c] = await db.select().from(contact).where(and(eq(contact.id, body.recordId), eq(contact.workspaceId, ctx.workspace.id)));
      if (!c) throw notFound('Contact');
      facts = [`Name: ${c.name}`, c.company ? `Company: ${c.company}` : '', `Type: ${c.type}`, c.city ? `City: ${c.city}` : '', c.notes ? `Notes: ${c.notes}` : ''];
      recent = (await db.select({ type: contactActivity.type, body: contactActivity.body, at: contactActivity.createdAt }).from(contactActivity).where(eq(contactActivity.contactId, c.id)).orderBy(desc(contactActivity.createdAt)).limit(8)).map((a) => `${a.at.toISOString().slice(0, 10)} ${a.type}: ${(a.body ?? '').slice(0, 300)}`);
    }
    const system = [
      `You write messages for ${ctx.workspace.name}, an Indian interior design, architecture or construction organization, from ${ctx.user.name}.`,
      channelRules[body.channel],
      'Write in plain Indian English, as the person would. Use only the facts given; never invent prices, dates, offers or details. If something is unknown, leave it out or ask the client.',
      'Return only the message text.',
    ].join(' ');
    const user = [`Client details:\n${facts.filter(Boolean).join('\n')}`, recent.length ? `Recent activity, newest first:\n${recent.join('\n')}` : 'No activity yet.', `What to write: ${body.instruction || 'a helpful next message that moves the conversation forward'}`].join('\n\n');
    const text = await chat(system, user);
    if (body.channel === 'email') {
      const m = /^Subject:\s*(.+)\n+/i.exec(text);
      return { subject: m?.[1]?.trim() ?? '', body: m ? text.slice(m[0].length).trim() : text };
    }
    return { subject: '', body: text };
  });
}
