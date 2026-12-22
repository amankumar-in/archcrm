// SMS through Twilio's Messages API, sent from the organization's ArchCRM number. Indian numbers written without a
// country code get +91.
import { env } from '../env.js';
import { badRequest, HttpError } from './errors.js';

/** The one switch for SMS. While it is off nothing is sent, whatever asks for it. */
export const smsEnabled = () => Boolean(env.SMS_ON === '1' && env.TWILIO_ACCOUNT_SID && env.TWILIO_API_KEY_SID && env.TWILIO_API_KEY_SECRET && env.TWILIO_FROM);

/** A phone as Twilio wants it (E.164): 98200 11111 and 919820011111 become +919820011111. */
export function e164(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (/^\d{10}$/.test(digits)) return `+91${digits}`;
  if (/^91\d{10}$/.test(digits)) return `+${digits}`;
  if (/^0\d{10}$/.test(digits)) return `+91${digits.slice(1)}`;
  return `+${digits}`;
}

export async function sendSms(to: string | null | undefined, body: string) {
  if (!smsEnabled()) throw badRequest('Texting is switched off. Use WhatsApp or e-mail.');
  if (!to) throw badRequest('There is no phone number to text.');
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${env.TWILIO_API_KEY_SID}:${env.TWILIO_API_KEY_SECRET}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: e164(to), From: env.TWILIO_FROM!, Body: body.slice(0, 1600) }),
  });
  const data = (await res.json().catch(() => null)) as { sid?: string; message?: string } | null;
  if (!res.ok) throw new HttpError(502, 'sms_failed', `The text was not sent: ${data?.message ?? res.status}`);
  return data?.sid ?? null;
}
