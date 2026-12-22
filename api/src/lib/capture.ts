import { leadArrived } from './automation.js';
import { linkLeadContact } from './spine.js';
import { notify } from './notify.js';
// The one path every captured lead takes, whatever sent it: map the fields, ignore repeat
// deliveries, check for an open lead with the same phone or email, assign an owner by the
// firm's rules, save the lead with its source, campaign, ad and UTM details, and log the delivery.
import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { inPipelineSql } from './counts.js';
import { db } from '../db/client.js';
import { captureEvent, lead, leadActivity, leadAssignmentRule, leadSource, membership, user, workspace, type LeadAd, type ConsentWay } from '../db/schema/index.js';
import { kindOf } from '../modules/capture-kinds.js';
import { offeredTo } from '../modules/firm-kinds.js';
import { configurations, labelOf, leadOptions, leadSources, propertyTypes, serviceTypes } from '../modules/lead-options.js';
import { labelled } from './ads.js';
import { addFormConsent, type FormConsent } from './consent.js';
import { now } from './clock.js';
import { normalizePhone } from './phone.js';

export type LeadSourceRow = typeof leadSource.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface CapturedLead {
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  altPhone?: string | null;
  email?: string | null;
  city?: string | null;
  locality?: string | null;
  message?: string | null;
  service?: string | null;
  propertyType?: string | null;
  configuration?: string | null;
  budget?: string | null;
  /** Answers that have no field of their own; kept in Requirements as "Question: answer". */
  extra?: Array<{ label: string; value: string }>;
  /** A Source picklist key that overrides the source's default (Instagram for Meta leads from Instagram). */
  leadSource?: string | null;
  campaign?: string | null;
  adSet?: string | null;
  adName?: string | null;
  formName?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmTerm?: string | null;
  utmContent?: string | null;
  landingPage?: string | null;
  referrer?: string | null;
  clickId?: string | null;
  ad?: LeadAd | null;
}

export interface IngestResult {
  outcome: 'created' | 'merged' | 'test' | 'rejected' | 'repeat' | 'paused';
  leadId?: string;
  message?: string;
}

// ---------- Field mapping ----------

const squash = (key: string) => key.toLowerCase().replace(/[^a-z0-9]/g, '');

const aliases: Record<string, keyof CapturedLead> = {};
const alias = (field: keyof CapturedLead, ...keys: string[]) => keys.forEach((k) => (aliases[squash(k)] = field));
alias('name', 'name', 'full_name', 'fullname', 'sender_name', 'customer_name', 'contact_name', 'your_name', 'lead_name', 'client_name', 'buyer_name');
alias('firstName', 'first_name', 'fname', 'given_name');
alias('lastName', 'last_name', 'lname', 'surname', 'family_name');
alias('phone', 'phone', 'phone_number', 'mobile', 'mobile_number', 'mobile_no', 'mobileno', 'contact_number', 'contact_no', 'sender_mobile', 'whatsapp', 'whatsapp_number', 'tel', 'telephone', 'cell', 'mob', 'phoneno', 'contact');
alias('altPhone', 'alt_phone', 'alternate_phone', 'alternate_number', 'sender_mobile_alt', 'sender_phone', 'phone2', 'landline', 'work_phone', 'dncmobile');
alias('email', 'email', 'email_address', 'emailid', 'email_id', 'sender_email', 'mail', 'work_email', 'e_mail');
alias('city', 'city', 'sender_city', 'town', 'location', 'preferred_location');
alias('locality', 'locality', 'area', 'address', 'sender_address', 'street_address', 'neighbourhood', 'neighborhood', 'sector', 'society', 'project', 'project_name', 'property_location', 'brancharea', 'postal_code', 'pincode', 'sender_pincode');
alias('message', 'message', 'query_message', 'comments', 'comment', 'requirement', 'requirements', 'enquiry', 'inquiry', 'query', 'notes', 'note', 'description', 'details', 'your_message', 'subject');
alias('service', 'service', 'service_type', 'interested_in', 'requirement_type', 'category', 'query_mcat_name', 'query_product_name', 'product', 'scope');
alias('propertyType', 'property_type', 'property', 'type_of_property', 'home_type');
alias('configuration', 'configuration', 'bhk', 'flat_type', 'unit_type', 'number_of_bedrooms', 'bedrooms');
alias('budget', 'budget', 'budget_range', 'price_range', 'project_budget');
alias('utmSource', 'utm_source');
alias('utmMedium', 'utm_medium');
alias('utmCampaign', 'utm_campaign');
alias('utmTerm', 'utm_term');
alias('utmContent', 'utm_content');
alias('clickId', 'gclid', 'fbclid', 'gcl_id', 'msclkid');
alias('landingPage', 'landing_page', 'page_url', 'pageurl', 'page', 'source_url', 'url');
alias('referrer', 'referrer', 'referer', 'referrer_url');
alias('campaign', 'campaign', 'campaign_name');
alias('adSet', 'ad_set', 'adset', 'adset_name', 'ad_group', 'adgroup_name');
alias('adName', 'ad_name', 'ad', 'creative');
alias('formName', 'form_name', 'form');

const ignoredKeys = new Set(['website', 'honeypot', 'token', 'key', 'api_key', 'apikey', 'consent', 'consent_text', 'offers_consent', 'offers_text', 'submit', 'g_recaptcha_response'].map(squash));

const prettify = (key: string) => {
  const words = key.replace(/[_\-.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const clean = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  const text = (Array.isArray(value) ? value.join(', ') : String(value)).replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, 2000) : null;
};

/** Custom form questions ("what_is_your_budget?", "Your city") matched by the words they contain. */
function fuzzyField(squashed: string): keyof CapturedLead | undefined {
  if (/budget/.test(squashed)) return 'budget';
  if (/bhk|configuration|bedroom/.test(squashed)) return 'configuration';
  if (/propertytype|typeofproperty|typeofhome/.test(squashed)) return 'propertyType';
  if (/email/.test(squashed)) return 'email';
  if (/whatsapp|mobile|phonenumber/.test(squashed)) return 'phone';
  if (/city/.test(squashed)) return 'city';
  if (/locality|area|location|address/.test(squashed)) return 'locality';
  if (/service|lookingfor|interestedin|requirementtype/.test(squashed)) return 'service';
  return undefined;
}

const pickMatchers: Partial<Record<keyof CapturedLead, (v: string) => string | null>> = {
  budget: (v) => matchBudget(v),
  configuration: (v) => matchConfiguration(v),
  propertyType: (v) => matchPropertyType(v),
  service: (v) => matchService(v),
};

/** Maps any flat set of answers (form fields, webhook params, Meta field_data) onto lead fields. */
export function mapAnswers(answers: Array<{ key: string; value: unknown; label?: string }>): CapturedLead {
  const out: CapturedLead = { extra: [] };
  for (const { key, value, label } of answers) {
    const text = clean(value);
    if (!text) continue;
    const squashed = squash(key);
    if (ignoredKeys.has(squashed)) continue;
    const field = aliases[squashed] ?? fuzzyField(squashed);
    const shown = label ?? prettify(key);
    // A field that is already filled (a second phone, a second message) is kept as an extra answer.
    if (field && field !== 'extra' && !out[field]) {
      (out as Record<string, unknown>)[field] = text;
      // Picklist answers that do not match a choice keep the customer's own words in Requirements.
      const matcher = pickMatchers[field];
      if (matcher && !matcher(text)) out.extra!.push({ label: shown, value: text });
    } else out.extra!.push({ label: shown, value: text });
  }
  return out;
}

/** Same as mapAnswers for a plain object of key to value. */
export const mapRecord = (record: Record<string, unknown>) =>
  mapAnswers(Object.entries(record).filter(([, v]) => typeof v !== 'object' || Array.isArray(v) || v === null).map(([key, value]) => ({ key, value })));

// ---------- Picklist matching ----------

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]/g, ' ');

function matchList(list: readonly { key: string; label: string }[], value: string | null | undefined): string | null {
  if (!value) return null;
  const v = squash(value);
  return list.find((o) => squash(o.key) === v || squash(o.label) === v)?.key ?? null;
}

/** With the kind of firm, the answer is one of the services that firm offers ("a house" is a design job to an architect). */
export function matchService(value: string | null | undefined, firmType?: string | null): string | null {
  if (!value) return null;
  const exact = matchList(firmType ? offeredTo(firmType).services : serviceTypes, value);
  if (exact) return exact;
  const w = words(value);
  if (firmType === 'architecture') {
    if (/landscap|garden/.test(w)) return 'landscape';
    if (/approval|sanction|permit/.test(w)) return 'approval_drawings';
    if (/renovat|remodel|extension/.test(w)) return 'renovation';
    if (/interior|kitchen|wardrobe/.test(w)) return 'interior_design';
    return /architect|elevation|plan|house|home|villa|bungalow|building|construction|turnkey|office|commercial|shop|school|hospital|factory/.test(w) ? 'architecture' : null;
  }
  if (firmType === 'design_build' && !/interior|turnkey|renovat|kitchen|wardrobe/.test(w) && /construct|build|house|villa|bungalow/.test(w)) return 'construction';
  if (/kitchen/.test(w)) return 'modular_kitchen';
  if (/wardrobe|storage|closet/.test(w)) return 'wardrobes';
  if (/renovat|remodel|repair/.test(w)) return 'renovation';
  if (/turnkey|design and build|design build|construction/.test(w)) return 'turnkey';
  if (/architect|elevation|planning|plan approval/.test(w)) return 'architecture';
  if (/office|commercial|retail|shop|restaurant|showroom|clinic/.test(w)) return 'commercial';
  if (/interior|full home|home|flat|apartment|villa/.test(w)) return 'full_home';
  return null;
}

export function matchPropertyType(value: string | null | undefined): string | null {
  if (!value) return null;
  const exact = matchList(propertyTypes, value);
  if (exact) return exact;
  const w = words(value);
  if (/apartment|flat|condo/.test(w)) return 'apartment';
  if (/villa/.test(w)) return 'villa';
  if (/row/.test(w)) return 'row_house';
  if (/independent|bungalow|house/.test(w)) return 'independent_house';
  if (/plot|land/.test(w)) return 'plot';
  if (/office/.test(w)) return 'office';
  if (/shop|showroom|retail/.test(w)) return 'retail';
  return null;
}

export function matchConfiguration(value: string | null | undefined): string | null {
  if (!value) return null;
  const exact = matchList(configurations, value);
  if (exact) return exact;
  const w = words(value);
  if (/1\s*rk/.test(w)) return '1rk';
  const n = /(\d)\s*(?:\+\s*)?(?:bhk|bed|bedroom)/.exec(w)?.[1] ?? (/^\s*(\d)\s*$/.exec(w)?.[1] ?? null);
  if (!n) return null;
  const num = Number(n);
  if (num >= 5) return '5bhk';
  return num >= 1 ? `${num}bhk` : null;
}

/** Reads amounts like "8 lakh", "₹12L", "1.2 cr", "15,00,000" or a range (uses the upper figure). */
export function matchBudget(value: string | null | undefined, firmType?: string | null): string | null {
  if (!value) return null;
  // Its own bands only: "1.2 cr" squeezed together looks like the key of the 1 to 2 crore band.
  const exact = matchList(offeredTo(firmType).budgets, value);
  if (exact) return exact;
  const text = value.toLowerCase().replace(/,/g, '');
  const amounts = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac|l\b|k\b|thousand)?/g)]
    .map((m) => {
      const n = Number(m[1]);
      const unit = m[2] ?? '';
      if (/^(crore|cr)$/.test(unit)) return n * 1e7;
      if (/^(lakh|lac|l)$/.test(unit)) return n * 1e5;
      if (/^(k|thousand)$/.test(unit)) return n * 1e3;
      return n;
    })
    .filter((n) => n >= 10_000);
  if (!amounts.length) return null;
  const amount = Math.max(...amounts);
  if (amount < 5e5) return 'u5l';
  if (amount <= 10e5) return '5_10l';
  if (amount <= 20e5) return '10_20l';
  if (amount <= 35e5) return '20_35l';
  if (amount <= 50e5) return '35_50l';
  if (amount <= 1e7) return '50l_1cr';
  if (!offeredTo(firmType).budgets.some((b) => b.key === '1_2cr')) return 'a1cr';
  return amount <= 2e7 ? '1_2cr' : amount <= 5e7 ? '2_5cr' : 'a5cr';
}

/** First valid phone number in a field that may hold several ("98xxxxxxx1, 98xxxxxxx2"). */
export function firstPhone(value: string | null | undefined): string | null {
  if (!value) return null;
  for (const part of value.split(/[,;/|]| or /)) {
    const n = normalizePhone(part);
    if (n) return n;
  }
  return null;
}

const validEmail = (value: string | null | undefined) => {
  const v = value?.trim().toLowerCase();
  return v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 200 ? v : null;
};

const cap = (v: string | null | undefined, max: number) => (v ? v.trim().slice(0, max) || null : null);

// ---------- Assignment ----------

/** Picks the owner for a new lead from the firm's rules. Returns the user and the rule name, or null. */
export async function pickOwner(tx: Tx, workspaceId: string, facts: { source: string; city: string | null; service: string | null }) {
  const rules = await tx
    .select()
    .from(leadAssignmentRule)
    .where(and(eq(leadAssignmentRule.workspaceId, workspaceId), eq(leadAssignmentRule.active, true)))
    .orderBy(asc(leadAssignmentRule.position))
    .for('update');
  const city = facts.city?.trim().toLowerCase() ?? '';
  for (const rule of rules) {
    if (rule.sources.length && !rule.sources.includes(facts.source)) continue;
    if (rule.cities.length && !rule.cities.some((c) => c.trim().toLowerCase() === city)) continue;
    if (rule.services.length && (!facts.service || !rule.services.includes(facts.service))) continue;
    if (!rule.userIds.length) continue;
    const active = await tx
      .select({ userId: membership.userId })
      .from(membership)
      .where(and(eq(membership.workspaceId, workspaceId), eq(membership.status, 'active'), inArray(membership.userId, rule.userIds)));
    const activeIds = new Set(active.map((a) => a.userId));
    if (!activeIds.size) continue;
    if (rule.method === 'single') {
      const pick = rule.userIds.find((id) => activeIds.has(id))!;
      return { userId: pick, ruleName: rule.name };
    }
    // Round robin: the next active person after the last one who got a lead.
    for (let step = 1; step <= rule.userIds.length; step++) {
      const index = (rule.lastIndex + step) % rule.userIds.length;
      const candidate = rule.userIds[index]!;
      if (activeIds.has(candidate)) {
        await tx.update(leadAssignmentRule).set({ lastIndex: index }).where(eq(leadAssignmentRule.id, rule.id));
        return { userId: candidate, ruleName: rule.name };
      }
    }
  }
  return null;
}

// ---------- Ingest ----------

const summaryOf = (input: CapturedLead, phone: string | null) =>
  [input.name ?? [input.firstName, input.lastName].filter(Boolean).join(' '), phone ?? input.phone, input.email].filter(Boolean).join(' · ').slice(0, 300) || null;

function trimPayload(payload: unknown): unknown {
  try {
    const text = JSON.stringify(payload ?? null);
    return text.length > 20_000 ? { truncated: true, start: text.slice(0, 20_000) } : payload ?? null;
  } catch {
    return null;
  }
}

export async function recordFailure(source: LeadSourceRow, message: string, payload?: unknown) {
  await db.transaction(async (tx) => {
    await tx.insert(captureEvent).values({ workspaceId: source.workspaceId, sourceId: source.id, outcome: 'failed', message: message.slice(0, 500), payload: trimPayload(payload) });
    await tx.update(leadSource).set({ lastError: message.slice(0, 500), lastErrorAt: now(), lastEventAt: now() }).where(eq(leadSource.id, source.id));
  });
}

/**
 * Saves one captured enquiry. Safe to call twice with the same externalId: the second call is a
 * "repeat" and changes nothing, because ad platforms retry deliveries.
 */
export async function ingestLead(
  source: LeadSourceRow,
  input: CapturedLead,
  /** hold: the caller still has answers to save, and calls leadArrived itself. */
  opts: { externalId?: string | null; payload?: unknown; isTest?: boolean; consent?: FormConsent & { way: ConsentWay }; hold?: boolean } = {},
): Promise<IngestResult> {
  const kind = kindOf(source.kind);
  const phone = firstPhone(input.phone) ?? firstPhone(input.altPhone);
  const altPhone = input.altPhone && firstPhone(input.altPhone) !== phone ? firstPhone(input.altPhone) : null;
  const email = validEmail(input.email);
  const name = cap(input.name ?? [input.firstName, input.lastName].filter(Boolean).join(' '), 120) ?? (phone || email ? 'Enquiry' : null);
  const summary = summaryOf(input, phone);
  const externalId = cap(opts.externalId ?? null, 200);
  const payload = trimPayload(opts.payload);
  const leadSourceKey =
    input.leadSource && leadSources.some((s) => s.key === input.leadSource) ? input.leadSource : (kind?.leadSource ?? 'other');

  const result = await db.transaction(async (tx) => {
    const base = { workspaceId: source.workspaceId, sourceId: source.id, externalId, summary, payload };

    // Repeat delivery of something already received: claim the external id first.
    if (externalId) {
      const [claimed] = await tx
        .insert(captureEvent)
        .values({ ...base, outcome: 'processing' })
        .onConflictDoNothing()
        .returning({ id: captureEvent.id });
      if (!claimed) return { outcome: 'repeat' as const, message: 'Already received.' };
      await tx.delete(captureEvent).where(eq(captureEvent.id, claimed.id));
    }

    const finish = async (result: IngestResult) => {
      await tx.insert(captureEvent).values({
        ...base,
        outcome: result.outcome === 'paused' ? 'rejected' : result.outcome,
        leadId: result.leadId ?? null,
        message: result.message ?? null,
      });
      if (opts.consent && result.leadId && !opts.isTest) {
        await addFormConsent(tx, { workspaceId: source.workspaceId, leadId: result.leadId, phone, email, way: opts.consent.way, place: source.name, pageUrl: input.landingPage }, opts.consent);
        if (opts.consent.offers) await tx.insert(leadActivity).values({ workspaceId: source.workspaceId, leadId: result.leadId, type: 'note', body: `Agreed to offers on “${source.name}”.` });
      }
      await tx
        .update(leadSource)
        .set({
          lastEventAt: now(),
          ...(result.outcome === 'created' || result.outcome === 'test'
            ? { lastLeadAt: now(), leadCount: sql`${leadSource.leadCount} + 1`, lastError: null, lastErrorAt: null }
            : {}),
          ...(result.outcome === 'merged' ? { lastLeadAt: now(), lastError: null, lastErrorAt: null } : {}),
          ...(result.outcome === 'rejected' ? { lastError: result.message ?? null, lastErrorAt: now() } : {}),
        })
        .where(eq(leadSource.id, source.id));
      return result;
    };

    if (source.paused && !opts.isTest) return finish({ outcome: 'paused', message: 'Not saved: this lead source is paused.' });
    if (!phone && !email) {
      return finish({ outcome: 'rejected', message: 'Not saved: no valid phone number or email. Make one of them a required question on the form.' });
    }

    const sourceLabel = kind?.label ?? labelOf(leadOptions.sources, leadSourceKey);
    const via = [sourceLabel, input.formName ?? input.campaign].filter(Boolean).join(', ');
    const named = await labelled(tx, source.workspaceId, input);
    const requirements =
      [input.message, !phone && input.phone ? `Phone given: ${input.phone}` : null, ...(input.extra ?? []).map((e) => `${e.label}: ${e.value}`)].filter(Boolean).join('\n').slice(0, 4000) || null;

    // An open lead with the same phone or email gets the new enquiry on its timeline instead of a second lead.
    const matchers = [...(phone ? [eq(lead.phone, phone), eq(lead.altPhone, phone)] : []), ...(email ? [eq(lead.email, email)] : [])];
    // A phone number or e-mail the earlier lead was missing is filled in.
    const fill = { ...(phone ? { phone: sql`coalesce(${lead.phone}, ${phone})` } : {}), ...(email ? { email: sql`coalesce(${lead.email}, ${email})` } : {}) };
    const [open] = await tx
      .select({ id: lead.id, status: lead.status, nextFollowUpAt: lead.nextFollowUpAt })
      .from(lead)
      .where(and(eq(lead.workspaceId, source.workspaceId), or(...matchers), isNull(lead.archivedAt), sql`(${lead.status} not in ('unqualified','converted') or ${inPipelineSql('"lead"')})`))
      .orderBy(sql`${lead.createdAt} desc`)
      .limit(1);
    if (open && !opts.isTest) {
      await tx.insert(leadActivity).values({
        workspaceId: source.workspaceId,
        leadId: open.id,
        type: 'enquiry',
        body: [`Enquired again through ${via}`, requirements].filter(Boolean).join('\n'),
      });
      const followUp = open.nextFollowUpAt && open.nextFollowUpAt < now() ? open.nextFollowUpAt : now();
      // In the pipeline the follow-up is a task on the deal, so this one becomes a call to make now.
      await tx.update(lead).set({ updatedAt: now(), ...(open.status === 'converted' ? {} : { nextFollowUpAt: followUp }), ...fill }).where(eq(lead.id, open.id));
      if (open.status === 'converted') {
        await tx.execute(sql`insert into task (workspace_id, number, title, deal_id, lead_id, assigned_to, due_at, priority, status)
          select d.workspace_id, (select coalesce(max(number), 0) + 1 from task where workspace_id = d.workspace_id), 'Call ' || l.name, d.id, l.id, d.owner_id, ${now().toISOString()}::timestamptz, 'high', 'open'
          from deal d join lead l on l.id = d.lead_id where l.id = ${open.id}
            and not exists (select 1 from task t where t.deal_id = d.id and t.status = 'open' and t.title = 'Call ' || l.name)`);
      }
      return finish({ outcome: 'merged', leadId: open.id, message: 'Added to an open lead with the same phone number or email.' });
    }

    // A returning enquiry (spec step 7): a lead closed as Not now or Unqualified reopens with its history;
    // after a converted lead, the new lead points back to the old one.
    const [closed] = await tx
      .select({ id: lead.id, status: lead.status })
      .from(lead)
      .where(and(eq(lead.workspaceId, source.workspaceId), or(...matchers), isNull(lead.archivedAt)))
      .orderBy(sql`${lead.createdAt} desc`)
      .limit(1);
    if (closed && !opts.isTest && (closed.status === 'not_now' || closed.status === 'unqualified')) {
      await tx.insert(leadActivity).values({
        workspaceId: source.workspaceId,
        leadId: closed.id,
        type: 'enquiry',
        body: [`Came back through ${via}; lead reopened`, requirements].filter(Boolean).join('\n'),
      });
      await tx.update(lead).set({ status: 'new', unqualifiedReason: null, reengageOn: null, nextFollowUpAt: now(), updatedAt: now(), ...fill }).where(eq(lead.id, closed.id));
      return finish({ outcome: 'merged', leadId: closed.id, message: 'A closed lead with the same phone number came back and was reopened.' });
    }
    const returnedFrom = closed?.status === 'converted' ? closed.id : null;

    const [firm] = await tx.select({ type: workspace.firmType }).from(workspace).where(eq(workspace.id, source.workspaceId));
    const service = matchService(input.service, firm?.type) ?? named.service ?? matchService(input.message, firm?.type) ?? matchService(input.ad?.headline, firm?.type);
    const city = cap(input.city, 80);
    const owner = await pickOwner(tx, source.workspaceId, { source: leadSourceKey, city, service });

    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${source.workspaceId}))`);
    const [max] = await tx
      .select({ value: sql<number>`coalesce(max(${lead.number}), 0)::int` })
      .from(lead)
      .where(eq(lead.workspaceId, source.workspaceId));
    const [row] = await tx
      .insert(lead)
      .values({
        workspaceId: source.workspaceId,
        number: (max?.value ?? 0) + 1,
        name: opts.isTest && !name?.startsWith('Test') ? `Test lead: ${name}` : name!,
        phone,
        altPhone,
        email,
        city,
        locality: cap(input.locality, 120),
        source: leadSourceKey,
        sourceDetail: cap([named.formName, named.campaign].filter(Boolean).join(' · ') || null, 200),
        service,
        propertyType: matchPropertyType(input.propertyType),
        configuration: matchConfiguration(input.configuration),
        budget: matchBudget(input.budget, firm?.type),
        requirements,
        status: 'new',
        priority: 'warm',
        ownerId: owner?.userId ?? null,
        // A new enquiry should be called straight away, so it shows as due now.
        nextFollowUpAt: now(),
        leadSourceId: source.id,
        externalId,
        isTest: Boolean(opts.isTest),
        campaign: cap(named.campaign, 200),
        adSet: cap(input.adSet, 200),
        adName: cap(named.adName, 200),
        formName: cap(named.formName, 200),
        utmSource: cap(input.utmSource, 200),
        utmMedium: cap(input.utmMedium, 200),
        utmCampaign: cap(input.utmCampaign, 200),
        utmTerm: cap(input.utmTerm, 200),
        utmContent: cap(input.utmContent, 200),
        landingPage: cap(input.landingPage, 1000),
        referrer: cap(input.referrer, 1000),
        clickId: cap(input.clickId, 300),
        ad: input.ad ?? null,
        returnedFromLeadId: returnedFrom,
      })
      .returning({ id: lead.id, number: lead.number, name: lead.name });
    if (!opts.isTest) {
      await notify([owner?.userId], { workspaceId: source.workspaceId, actorId: null, kind: 'new_lead', action: `New lead from ${via}: ${row!.name}`, recordType: 'lead', recordLabel: `L-${String(row!.number).padStart(4, '0')} ${row!.name}`, link: `/app/leads/${row!.id}`, snippet: requirements });
    }
    const activities: Array<typeof leadActivity.$inferInsert> = [
      { workspaceId: source.workspaceId, leadId: row!.id, type: 'created', body: `Received from ${via}${opts.isTest ? ' (test)' : ''}` },
    ];
    if (owner) {
      const [person] = await tx.select({ name: user.name }).from(user).where(eq(user.id, owner.userId));
      activities.push({ workspaceId: source.workspaceId, leadId: row!.id, type: 'owner', body: `Assigned to ${person?.name ?? 'a user'} by the rule "${owner.ruleName}"` });
    }
    await tx.insert(leadActivity).values(activities);
    return finish({ outcome: opts.isTest ? 'test' : 'created', leadId: row!.id });
  });
  // The enquirer becomes (or is matched to) a contact, after the lead is saved.
  if (result.leadId && (result.outcome === 'created' || result.outcome === 'merged')) await linkLeadContact(source.workspaceId, result.leadId);
  if (result.leadId && result.outcome === 'created' && !opts.hold) leadArrived(source.workspaceId, result.leadId, { created: true });
  return result;
}
