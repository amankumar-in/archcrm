import type { WorkspaceContext } from './context.js';
import { HttpError } from './errors.js';

/**
 * Plans and feature switches (plan section 5: feature gating per plan). Each plan turns features on by default;
 * ArchCRM can switch any of them on or off for one firm from the platform admin.
 */
/** The public pricing page's plans (web/src/site/content.ts), plus the free trial. */
export const plans = ['trial', 'standard', 'professional', 'premium'] as const;
export type Plan = (typeof plans)[number];
export const featureKeys = ['customFields', 'automations', 'teams', 'formBuilder', 'siteChecklists', 'clientPortal', 'purchase', 'eInvoice'] as const;
export type Feature = (typeof featureKeys)[number];

const byPlan: Record<Plan, Feature[]> = {
  // A trial shows everything, so a firm can judge the whole product.
  trial: [...featureKeys],
  standard: ['customFields', 'clientPortal'],
  professional: ['customFields', 'automations', 'teams', 'formBuilder', 'siteChecklists', 'clientPortal', 'purchase'],
  premium: [...featureKeys],
};
/** Seats each plan includes before extra seats are bought. */
export const planSeats: Record<Plan, number> = { trial: 5, standard: 3, professional: 5, premium: 10 };
/** File storage each plan includes, in GB. */
export const planStorageGb: Record<Plan, number> = { trial: 5, standard: 25, professional: 100, premium: 500 };
/** Price per seat per month in rupees before GST, as on the pricing page: monthly billing, and the monthly rate when paid yearly. */
export const planPrice: Record<Exclude<Plan, 'trial'>, { monthly: number; yearly: number }> = { standard: { monthly: 999, yearly: 799 }, professional: { monthly: 1799, yearly: 1499 }, premium: { monthly: 2499, yearly: 1999 } };

export function featuresOf(ws: { plan: string; features: Record<string, boolean> }): Record<Feature, boolean> {
  const plan = (plans as readonly string[]).includes(ws.plan) ? (ws.plan as Plan) : 'trial';
  return Object.fromEntries(featureKeys.map((k) => [k, ws.features?.[k] ?? byPlan[plan].includes(k)])) as Record<Feature, boolean>;
}

export function assertFeature(ctx: WorkspaceContext, key: Feature) {
  if (!featuresOf(ctx.workspace)[key]) throw new HttpError(403, 'plan', 'Your plan does not include this. Upgrade in Settings > Plan and billing.');
}
