/**
 * Outgoing email: Zoho ZeptoMail (Zoho CPaaS) when ZEPTOMAIL_TOKEN is set, which is what Aman's firm uses; Resend as
 * the fallback provider. MAIL_FROM is "Name <address>" on a domain verified with the provider (valy.in).
 * Every e-mail the app sends goes through here: notifications, password resets, invoices, quotations, orders, bills.
 * Without a provider, email features stay off and the app falls back to admin password resets.
 */
import { env } from '../env.js';

const zepto = () => Boolean(env.ZEPTOMAIL_TOKEN && env.MAIL_FROM);
export const emailEnabled = () => zepto() || Boolean(env.RESEND_API_KEY && env.MAIL_FROM);

/** "ArchCRM <noreply@valy.in>" → { name, address } */
const parseFrom = (from: string) => {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return m ? { name: m[1] || undefined, address: m[2]! } : { address: from.trim() };
};

const reservedDomain = (to: string) => /@(?:[a-z0-9-]+\.)*(?:example\.(?:com|net|org)|[a-z0-9-]+\.(?:test|example|invalid|localhost))$/i.test(to.trim());

/** fromName shows a person's name on the firm's e-mail; replyTo sends the client's answer to that person. */
export async function sendMail(message: { to: string; subject: string; text: string; html?: string; fromName?: string; replyTo?: { address: string; name?: string } }) {
  if (!emailEnabled()) throw new Error('Email is not set up');
  // Reserved test domains (RFC 2606) can't receive mail: test data and checks on the live site never send to them,
  // so they don't bounce and hurt the sending domain. Unit tests still see the call.
  if (env.NODE_ENV !== 'test' && reservedDomain(message.to)) return;
  if (zepto()) {
    const res = await fetch(`${env.ZEPTOMAIL_HOST.replace(/\/$/, '')}/v1.1/email`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Zoho-enczapikey ${env.ZEPTOMAIL_TOKEN}` },
      body: JSON.stringify({
        from: { ...parseFrom(env.MAIL_FROM!), ...(message.fromName ? { name: message.fromName } : {}) },
        ...(message.replyTo ? { reply_to: [message.replyTo] } : {}),
        to: [{ email_address: { address: message.to } }],
        subject: message.subject,
        textbody: message.text,
        ...(message.html ? { htmlbody: message.html } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`ZeptoMail refused the email: ${res.status} ${await res.text().catch(() => '')}`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: message.fromName ? `${message.fromName} <${parseFrom(env.MAIL_FROM!).address}>` : env.MAIL_FROM, ...(message.replyTo ? { reply_to: message.replyTo.address } : {}), to: [message.to], subject: message.subject, text: message.text, html: message.html }),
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
