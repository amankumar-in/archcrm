import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { magicLink, twoFactor } from 'better-auth/plugins';
import { db } from '../db/client.js';
import * as schema from '../db/schema/auth.js';
import { env } from '../env.js';
import { emailEnabled, sendMail, simpleEmail } from '../lib/mail.js';

/**
 * One-time login links exist only for test firms used by reviewers. There is no way to
 * request one over HTTP: links are created by the server-side script
 * src/scripts/test-login.ts, which sets this capture hook while it runs.
 */
export const testLoginLinks: { capture: ((url: string) => void) | null } = { capture: null };

export const auth = betterAuth({
  appName: 'ArchCRM',
  baseURL: env.BETTER_AUTH_URL,
  basePath: '/api/auth',
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: env.WEB_ORIGINS,
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      if (!emailEnabled()) throw new APIError('BAD_REQUEST', { message: 'Email is not set up. Ask your firm’s owner or admin to reset your password.' });
      const { text, html } = simpleEmail({
        greeting: `Hello ${user.name},`,
        body: 'Someone asked to reset your ArchCRM password. If it was you, use the button below within one hour. If not, you can ignore this email.',
        action: 'Choose a new password',
        url,
        footer: 'ArchCRM',
      });
      // Not awaited, so the response time does not reveal whether the email exists.
      void sendMail({ to: user.email, subject: 'Reset your ArchCRM password', text, html }).catch((e) => console.error('Password reset email failed', e));
    },
  },
  // Sign in with Google (plan section 5: SSO). Only for people who already have an ArchCRM account or are signing
  // up; the Google account is linked to the ArchCRM user with the same verified e-mail.
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { socialProviders: { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, prompt: 'select_account' as const } } }
    : {}),
  account: { accountLinking: { enabled: true, trustedProviders: ['google'] } },
  plugins: [
    // Two-step sign-in with an authenticator app (plan section 5: 2FA), with backup codes and trusted devices.
    twoFactor({ issuer: 'ArchCRM' }),
    magicLink({
      expiresIn: 30 * 60,
      disableSignUp: true,
      storeToken: 'hashed',
      sendMagicLink: async ({ url }) => {
        if (!testLoginLinks.capture) throw new APIError('NOT_FOUND', { message: 'Not available.' });
        testLoginLinks.capture(url);
      },
    }),
  ],
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days: field staff stay signed in on their phones
    updateAge: 60 * 60 * 24, // refresh the expiry once a day of use
  },
  advanced: {
    database: { generateId: () => crypto.randomUUID() },
  },
});

export type Auth = typeof auth;
