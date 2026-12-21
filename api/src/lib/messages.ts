import { HttpError } from './errors.js';
import { emailEnabled, sendMail } from './mail.js';
import type { WorkspaceContext } from './context.js';

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * An e-mail written on a record (HubSpot's "Email" on a contact): sent from the firm's address under the person's
 * name, with replies going to the person's own inbox. Logged on the record's timeline by the caller.
 */
export async function sendRecordEmail(ctx: WorkspaceContext, to: string | null | undefined, subject: string, body: string) {
  if (!to) throw new HttpError(400, 'no_email', 'Add an e-mail address first.');
  if (!emailEnabled()) throw new HttpError(503, 'no_email_provider', 'E-mail is not set up on this server.');
  const firm = ctx.workspace.name;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#172B4D;max-width:600px">${body
    .split(/\n{2,}/)
    .map((p) => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`)
    .join('')}</div>`;
  await sendMail({ to, subject, text: body, html, fromName: `${ctx.user.name}, ${firm}`.slice(0, 80), replyTo: { address: ctx.user.email, name: ctx.user.name } });
}

/** What is kept on the timeline for an e-mail: its subject, then the message. */
export const emailLog = (subject: string, body: string) => `${subject}\n\n${body}`;
