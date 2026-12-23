import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  BETTER_AUTH_URL: z.url(),
  WEB_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  /** Email through Resend. Both are optional; without them email features are off. */
  RESEND_API_KEY: z.string().optional(),
  /** Zoho ZeptoMail (Zoho CPaaS) send-mail token and API host. */
  ZEPTOMAIL_TOKEN: z.string().optional(),
  ZEPTOMAIL_HOST: z.string().default('https://cpaas.zoho.com'),
  /** Web Push (notifications on phones and browsers). */
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default('mailto:support@archcrm.valy.in'),
  MAIL_FROM: z.string().optional(),
  /** Where uploaded photos and videos are stored (a persistent volume in production). */
  UPLOAD_DIR: z.string().default('./uploads'),
  /** Origin of the platform admin app, allowed to call /api/platform. */
  ADMIN_ORIGIN: z.string().optional(),
  /** Public address of this API, used in webhook URLs shown to firms. Defaults to BETTER_AUTH_URL. */
  PUBLIC_API_URL: z.url().optional(),
  /** Meta app for Facebook and Instagram lead ads. Without these, the Meta connection is switched off. */
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  META_VERIFY_TOKEN: z.string().optional(),
  /** Facebook Login for Business configuration id (App > Facebook Login for Business > Configurations). When set, the login asks for that configuration's permissions instead of a scope list. */
  META_CONFIG_ID: z.string().optional(),
  /** The Facebook Login for Business configuration (WhatsApp Embedded Signup) organizations connect their numbers with. */
  META_WA_CONFIG_ID: z.string().optional(),
  /** 'on' once Meta has approved ArchCRM to read and answer Instagram and Messenger messages. Until then nobody is offered a connection that would fail. */
  META_MESSAGES: z.enum(['on', 'off']).default('off'),
  META_GRAPH_VERSION: z.string().default('v27.0'),
  /** Inbound lead emails: the domain firms forward portal emails to, and the secret the mail worker sends. */
  INBOUND_EMAIL_DOMAIN: z.string().optional(),
  INBOUND_EMAIL_SECRET: z.string().optional(),
  /** Online payments on invoices (Razorpay Payment Links). Without them the client pays by UPI QR or bank transfer. */
  /** SMS is off unless this is 1: every firm's texts would be billed to ArchCRM's own Twilio account. Off hides SMS on every screen and refuses it on the server. */
  SMS_ON: z.enum(['0', '1']).default('0'),
  /** Twilio (SMS): account, an API key and its secret, and the sending number or sender ID. */
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_API_KEY_SID: z.string().optional(),
  TWILIO_API_KEY_SECRET: z.string().optional(),
  TWILIO_FROM: z.string().optional(),
  /** Zoho Sign (e-signatures): a Self Client's id, secret and refresh token, and the account's data centre. */
  ZOHO_SIGN_CLIENT_ID: z.string().optional(),
  ZOHO_SIGN_CLIENT_SECRET: z.string().optional(),
  ZOHO_SIGN_REFRESH_TOKEN: z.string().optional(),
  ZOHO_ACCOUNTS_URL: z.string().default('https://accounts.zoho.com'),
  ZOHO_SIGN_API_URL: z.string().default('https://sign.zoho.com'),
  /** Aadhaar eSign is offered only on Zoho's India data centre (sign.zoho.in): set to 1 there. */
  ZOHO_SIGN_AADHAAR: z.enum(['0', '1']).default('0'),
  /** DeepSeek (AI assist): the API key from platform.deepseek.com. */
  DEEPSEEK_API_KEY: z.string().optional(),
  DEEPSEEK_MODEL: z.string().default('deepseek-chat'),
  /** PayU (payments): merchant key and salt from the PayU dashboard > Developer > API keys. */
  PAYU_KEY: z.string().optional(),
  PAYU_SALT: z.string().optional(),
  /** live or test (test uses test.payu.in). */
  PAYU_MODE: z.enum(['live', 'test']).default('live'),
  /** Google OAuth client (Google sign-in and Google Calendar sync). */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  /** Our own billing (ArchCRM's subscriptions), separate from firms' client payment links. */
  BILLING_RAZORPAY_KEY_ID: z.string().optional(),
  BILLING_RAZORPAY_KEY_SECRET: z.string().optional(),
  BILLING_RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  /** When true, an expired trial or 7 days past due makes the firm read-only until it pays. Off until billing goes live. */
  BILLING_ENFORCED: z.enum(['true', 'false']).default('false'),
  /** ArchCRM's own details on its GST invoices. */
  SELLER_NAME: z.string().default('ArchCRM'),
  SELLER_GSTIN: z.string().optional(),
  SELLER_STATE: z.string().default('MH'),
  /** Turns off the IndiaMART pull job (tests). */
  DISABLE_JOBS: z.stringbool().optional(),
});

export type Env = z.infer<typeof schema>;

export const env: Env = schema.parse(process.env);
