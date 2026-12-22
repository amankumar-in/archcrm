import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '../env.js';
import * as schema from './schema/index.js';
import { trial } from './trial.js';

export const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 10 });

const real = drizzle(pool, { schema, casing: 'snake_case' });

export type Database = typeof real;

/** After a trial has been undone, anything still running in it must neither write nor fail: it simply never comes back. */
const gone: unknown = new Proxy(() => undefined, { get: (_t, key) => (key === 'then' ? () => undefined : gone), apply: () => gone });

export const db: Database = new Proxy(real, {
  get(target, key) {
    const store = trial.getStore();
    const from = (store?.tx ? (store.over ? gone : store.tx) : target) as Record<PropertyKey, unknown>;
    const value = from[key];
    return typeof value === 'function' && !store?.over ? (value as (...a: unknown[]) => unknown).bind(from) : value;
  },
});
