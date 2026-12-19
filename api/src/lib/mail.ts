/**
 * Outgoing email through Resend's HTTP API (the same provider Aman's mail platform relays through).
 * Needs RESEND_API_KEY and MAIL_FROM (for example "ArchCRM <no-reply@valy.in>", on a domain verified in Resend).
 * Without them, email features stay off and the app falls back to admin password resets.
 */
import { env } from '../env.js';

export const emailEnabled = () => Boolean(env.RESEND_API_KEY && env.MAIL_FROM);

export async function sendMail(message: { to: string; subject: string; text: string; html?: string }) {
  if (!emailEnabled()) throw new Error('Email is not set up');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend refused the email: ${res.status} ${await res.text().catch(() => '')}`);
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Plain, readable email: one paragraph, one button, the link spelled out for copying. */
export function simpleEmail(opts: { greeting: string; body: string; action: string; url: string; footer: string }) {
  const text = `${opts.greeting}\n\n${opts.body}\n\n${opts.action}: ${opts.url}\n\n${opts.footer}`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#172B4D;max-width:520px">
<p>${escape(opts.greeting)}</p><p>${escape(opts.body)}</p>
<p><a href="${escape(opts.url)}" style="display:inline-block;padding:10px 16px;background:#0C66E4;color:#ffffff;text-decoration:none;border-radius:4px">${escape(opts.action)}</a></p>
<p style="font-size:13px;color:#44546F">Or copy this link: ${escape(opts.url)}</p>
<p style="font-size:13px;color:#44546F">${escape(opts.footer)}</p></div>`;
  return { text, html };
}
