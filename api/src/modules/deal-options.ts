// Default pipelines for Indian interior and architecture firms, and lost reasons.

export const defaultStages = [
  { name: 'Site visit', probability: 10, kind: 'open' },
  { name: 'Design brief', probability: 25, kind: 'open' },
  { name: 'Concept and 3D', probability: 40, kind: 'open' },
  { name: 'Quotation sent', probability: 55, kind: 'open' },
  { name: 'Negotiation', probability: 75, kind: 'open' },
  { name: 'Booked', probability: 100, kind: 'won' },
  { name: 'Lost', probability: 0, kind: 'lost' },
] as const;

export const defaultPipelines = ['Residential', 'Commercial'] as const;

export const lostReasons = [
  { key: 'price', label: 'Price too high' },
  { key: 'budget', label: 'Budget changed or cut' },
  { key: 'chose_other', label: 'Chose another firm' },
  { key: 'postponed', label: 'Project postponed' },
  { key: 'design', label: 'Did not like the design' },
  { key: 'not_responding', label: 'Stopped responding' },
  { key: 'diy', label: 'Doing it themselves or with a contractor' },
  { key: 'other', label: 'Other' },
] as const;

export const lostReasonKeys = lostReasons.map((r) => r.key) as [string, ...string[]];
