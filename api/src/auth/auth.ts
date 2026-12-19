import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db } from '../db/client.js';
import * as schema from '../db/schema/auth.js';
import { env } from '../env.js';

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
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days: field staff stay signed in on their phones
    updateAge: 60 * 60 * 24, // refresh the expiry once a day of use
  },
  advanced: {
    database: { generateId: () => crypto.randomUUID() },
  },
});

export type Auth = typeof auth;
