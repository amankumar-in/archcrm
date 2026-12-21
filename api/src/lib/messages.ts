import { HttpError } from './errors.js';
import { emailEnabled, sendMail } from './mail.js';
import type { WorkspaceContext } from './context.js';

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * An e-mail written on a record (HubSpot's "Email" on a contact): sent from the firm's address under the person's
 * name, with replies going to the person's own inbox. Logged on the record's timeline by the caller.
 */
export async function sendRecordEmail(ctx: WorkspaceContext, to: string | null | undefined, subject: string, body: string) {
  await sendAs({ name: ctx.user.name, email: ctx.user.email }, ctx.workspace.name, to, subject, body);
}

export async function sendAs(sender: { name: string; email: string }, firm: string, to: string | null | undefined, subject: string, body: string) {
  if (!to) throw new HttpError(400, 'no_email', 'Add an e-mail address first.');
  if (!emailEnabled()) throw new HttpError(503, 'no_email_provider', 'E-mail is not set up on this server.');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#172B4D;max-width:600px">${body
    .split(/\n{2,}/)
    .map((p) => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`)
    .join('')}</div>`;
  await sendMail({ to, subject, text: body, html, fromName: `${sender.name}, ${firm}`.slice(0, 80), replyTo: { address: sender.email, name: sender.name } });
}

/** What is kept on the timeline for an e-mail: its subject, then the message. */
export const emailLog = (subject: string, body: string) => `${subject}\n\n${body}`;

const FIELD = /\{\{\s*([a-z_]+)\s*\}\}/g;

/** The same merge as the app's composer: a sentence whose field has nothing to fill is left out. */
export function fillTemplate(text: string, vars: Record<string, string | null | undefined>) {
  const empty = (part: string) => [...part.matchAll(FIELD)].some((m) => !vars[m[1]!]?.trim());
  return text
    .split('\n')
    .map((line) => {
      if (!line.includes('{{')) return line;
      const sentences = line.split(/(?<=[.!?])\s+/);
      const kept = sentences.filter((x) => !empty(x));
      return kept.length ? kept.join(' ') : null;
    })
    .filter((line): line is string => line !== null)
    .join('\n')
    .replace(FIELD, (_, key: string) => vars[key] ?? '');
}
