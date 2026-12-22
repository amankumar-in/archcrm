// What differs between an interior studio, an architecture practice, a design-build firm and a modular kitchen firm. The
// kind of firm is asked at sign-up and kept in workspace.firm_type; the web's words for each are in labels.firmWords.
import { budgetBands, propertyStatuses, propertyTypes, serviceTypes } from './lead-options.js';

export const firmTypes = [
  { key: 'interior_design', label: 'Interior design studio' },
  { key: 'architecture', label: 'Architecture practice' },
  { key: 'design_build', label: 'Design and build (turnkey)' },
  { key: 'modular', label: 'Modular kitchens and wardrobes' },
  { key: 'other', label: 'Other' },
] as const;
export type FirmType = (typeof firmTypes)[number]['key'];
export const firmTypeKeys = firmTypes.map((f) => f.key) as [FirmType, ...FirmType[]];

type Service = (typeof serviceTypes)[number]['key'];
type Building = (typeof propertyTypes)[number]['key'];
type SiteState = (typeof propertyStatuses)[number]['key'];
type Budget = (typeof budgetBands)[number]['key'];
export type JobType = 'full_home' | 'modular' | 'renovation' | 'architecture' | 'construction';

interface FirmKind {
  /** The choices offered on a lead, in this order. */
  services: Service[];
  propertyTypes: Building[];
  propertyStatuses: SiteState[];
  budgets: Budget[];
  /** The stages a project gets when the lead does not say what kind of work it is. */
  job: JobType;
  /** Kinds of work in the quotation catalogue, the firm's own first (keys of starterWorkTypes). */
  work: Array<'construction' | 'interiors' | 'architecture' | 'interior_design' | 'renovation'>;
  /** Payment terms and conditions a quotation starts with, where the firm has not set its own. */
  paymentTerms: string[];
  terms: string[];
}

const homes: Building[] = ['apartment', 'villa', 'independent_house', 'row_house', 'plot', 'office', 'retail', 'other'];
const homeBudgets: Budget[] = ['u5l', '5_10l', '10_20l', '20_35l', '35_50l', '50l_1cr', 'a1cr'];
const buildingBudgets: Budget[] = ['20_35l', '35_50l', '50l_1cr', '1_2cr', '2_5cr', 'a5cr'];

const interiors: FirmKind = {
  services: ['full_home', 'modular_kitchen', 'wardrobes', 'renovation', 'architecture', 'turnkey', 'commercial', 'other'],
  propertyTypes: homes,
  propertyStatuses: ['ready', 'under_construction', 'renovation'],
  budgets: homeBudgets,
  job: 'full_home',
  work: ['interiors', 'interior_design', 'renovation', 'construction', 'architecture'],
  paymentTerms: ['50% advance', '40% when materials reach site', '10% on handover'],
  terms: [
    'Prices are valid until the date shown above.',
    'Any work not listed here will be quoted separately.',
    'Site must be ready with power and water for work to start.',
    'Final measurements will be taken on site and quantities may change.',
  ],
};

const kinds: Record<FirmType, FirmKind> = {
  interior_design: interiors,
  other: interiors,
  modular: { ...interiors, services: ['modular_kitchen', 'wardrobes', 'full_home', 'renovation', 'commercial', 'other'], job: 'modular' },
  architecture: {
    services: ['architecture', 'interior_design', 'renovation', 'approval_drawings', 'landscape', 'other'],
    propertyTypes: ['independent_house', 'villa', 'farmhouse', 'apartment_building', 'office', 'retail', 'hospitality', 'institution', 'industrial', 'other'],
    propertyStatuses: ['vacant_plot', 'under_construction', 'renovation'],
    budgets: buildingBudgets,
    job: 'architecture',
    work: ['architecture', 'interior_design', 'renovation', 'construction', 'interiors'],
    // The fee is billed as the drawings are done; the steps follow the stages of an architecture project.
    paymentTerms: ['10% on appointment', '25% on concept design', '20% on approval drawings', '30% on working drawings', '15% during site supervision'],
    terms: [
      'The fee is valid until the date shown above.',
      'Services not listed here will be quoted separately.',
      'Government and approval fees are paid by the client.',
      'Changes after a drawing is approved are charged extra.',
    ],
  },
  design_build: {
    services: ['construction', 'turnkey', 'renovation', 'full_home', 'architecture', 'commercial', 'other'],
    propertyTypes: ['independent_house', 'villa', 'farmhouse', 'apartment', 'apartment_building', 'office', 'retail', 'industrial', 'other'],
    propertyStatuses: ['vacant_plot', 'under_construction', 'ready', 'renovation'],
    budgets: ['10_20l', ...buildingBudgets],
    job: 'construction',
    work: ['construction', 'interiors', 'renovation', 'architecture', 'interior_design'],
    paymentTerms: ['10% on signing', '15% on foundation', '30% on structure', '20% on brickwork and plaster', '15% on flooring', '10% on handover'],
    terms: interiors.terms,
  },
};

/** A firm whose type is not one of these (an old row) is treated as an interior studio, as before. */
export const kindOf = (firmType: string | null | undefined): FirmKind => kinds[firmType as FirmType] ?? interiors;

const pick = <T extends { key: string; label: string }>(all: readonly T[], keys: string[], used: string[]) => [
  ...keys.map((k) => all.find((o) => o.key === k)!),
  ...all.filter((o) => !keys.includes(o.key) && used.includes(o.key)),
].map(({ key, label }) => ({ key, label }));

/** The choices to offer on a lead: the firm's own, and any other already on one of its leads. */
export function offeredTo(firmType: string | null | undefined, used: { service?: string[]; propertyType?: string[]; propertyStatus?: string[]; budget?: string[] } = {}) {
  const k = kindOf(firmType);
  return {
    services: pick(serviceTypes, k.services, used.service ?? []),
    propertyTypes: pick(propertyTypes, k.propertyTypes, used.propertyType ?? []),
    propertyStatuses: pick(propertyStatuses, k.propertyStatuses, used.propertyStatus ?? []),
    budgets: pick(budgetBands, k.budgets, used.budget ?? []),
  };
}

/** The project stages for a lead's kind of work: a kitchen needs no civil work, a house needs a foundation. */
export function jobFor(firmType: string | null | undefined, service: string | null | undefined): JobType {
  const { job } = kindOf(firmType);
  if (service === 'modular_kitchen' || service === 'wardrobes') return 'modular';
  if (service === 'renovation') return job === 'architecture' ? job : 'renovation';
  if (service === 'architecture' || service === 'approval_drawings' || service === 'landscape') return 'architecture';
  if (service === 'construction') return 'construction';
  if (service === 'turnkey' && firmType === 'design_build') return 'construction';
  if (service === 'full_home' || service === 'commercial') return 'full_home';
  return job;
}
