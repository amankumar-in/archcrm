// Default picklists for leads, tailored to Indian interior and architecture firms.
// Keys are stored on records; labels are what users see. Every choice there is; which of
// them a firm is offered depends on its kind (modules/firm-kinds.ts).

export const leadStatuses = [
  { key: 'new', label: 'New' },
  { key: 'attempting', label: 'No reply yet' },
  { key: 'contacted', label: 'Qualified / Contacted' },
  // No longer offered: it was the wait before a conversion that people no longer do. Leads still in it read as Contacted.
  { key: 'qualified', label: 'Contacted' },
  { key: 'not_now', label: 'Not now' },
  { key: 'unqualified', label: 'Lost' },
  { key: 'converted', label: 'In pipeline' },
] as const;

/** Statuses that are finished: they leave follow-up lists and "open leads". */
export const closedLeadStatuses = ['qualified', 'not_now', 'unqualified', 'converted'] as const;

export const unqualifiedReasons = [
  { key: 'not_reachable', label: 'Not reachable' },
  { key: 'budget', label: 'Budget too low' },
  { key: 'price', label: 'Price too high' },
  { key: 'timing', label: 'Not starting soon' },
  { key: 'location', label: 'Outside service area' },
  { key: 'scope', label: 'Service not offered' },
  { key: 'chose_other', label: 'Chose another firm' },
  { key: 'not_interested', label: 'Not interested' },
  { key: 'duplicate', label: 'Duplicate' },
  { key: 'spam', label: 'Spam or wrong number' },
  { key: 'other', label: 'Other' },
] as const;

export const leadPriorities = [
  { key: 'hot', label: 'Hot' },
  { key: 'warm', label: 'Warm' },
  { key: 'cold', label: 'Cold' },
] as const;

export const leadSources = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'google_ads', label: 'Google Ads' },
  { key: 'website', label: 'Website' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'phone_call', label: 'Phone call' },
  { key: 'walk_in', label: 'Walk-in' },
  { key: 'referral', label: 'Referral' },
  { key: 'existing_client', label: 'Existing client' },
  { key: 'builder', label: 'Builder or channel partner' },
  { key: 'exhibition', label: 'Exhibition or event' },
  { key: 'indiamart', label: 'IndiaMART' },
  { key: 'justdial', label: 'JustDial' },
  { key: 'sulekha', label: 'Sulekha' },
  { key: 'houzz', label: 'Houzz' },
  { key: 'nobroker', label: 'NoBroker' },
  { key: '99acres', label: '99acres' },
  { key: 'magicbricks', label: 'MagicBricks' },
  { key: 'housing', label: 'Housing.com' },
  { key: 'other', label: 'Other' },
] as const;

export const serviceTypes = [
  { key: 'full_home', label: 'Full home interiors' },
  { key: 'modular_kitchen', label: 'Modular kitchen' },
  { key: 'wardrobes', label: 'Wardrobes and storage' },
  { key: 'renovation', label: 'Renovation' },
  { key: 'architecture', label: 'Architecture design' },
  { key: 'turnkey', label: 'Design and build (turnkey)' },
  { key: 'commercial', label: 'Office or commercial interiors' },
  { key: 'construction', label: 'House construction' },
  { key: 'interior_design', label: 'Interior design' },
  { key: 'approval_drawings', label: 'Approval drawings' },
  { key: 'landscape', label: 'Landscape design' },
  { key: 'other', label: 'Other' },
] as const;

export const propertyTypes = [
  { key: 'apartment', label: 'Apartment' },
  { key: 'villa', label: 'Villa' },
  { key: 'independent_house', label: 'Independent house' },
  { key: 'row_house', label: 'Row house' },
  { key: 'plot', label: 'Plot (new construction)' },
  { key: 'office', label: 'Office' },
  { key: 'retail', label: 'Shop or showroom' },
  { key: 'farmhouse', label: 'Farmhouse' },
  { key: 'apartment_building', label: 'Apartment building' },
  { key: 'hospitality', label: 'Hotel or restaurant' },
  { key: 'institution', label: 'School, hospital or institution' },
  { key: 'industrial', label: 'Factory or warehouse' },
  { key: 'other', label: 'Other' },
] as const;

export const propertyStatuses = [
  { key: 'ready', label: 'Ready to move' },
  { key: 'under_construction', label: 'Under construction' },
  { key: 'renovation', label: 'Existing, to renovate' },
  { key: 'vacant_plot', label: 'Vacant plot' },
] as const;

export const configurations = [
  { key: '1rk', label: '1 RK' },
  { key: '1bhk', label: '1 BHK' },
  { key: '2bhk', label: '2 BHK' },
  { key: '3bhk', label: '3 BHK' },
  { key: '4bhk', label: '4 BHK' },
  { key: '5bhk', label: '5+ BHK' },
  { key: 'na', label: 'Not applicable' },
] as const;

export const callOutcomes = [
  { key: 'connected', label: 'Spoke' },
  { key: 'no_answer', label: 'No answer' },
  { key: 'busy', label: 'Busy' },
  { key: 'switched_off', label: 'Switched off or not reachable' },
  { key: 'call_back', label: 'Asked to call back' },
  { key: 'wrong_number', label: 'Wrong number' },
] as const;

export const budgetBands = [
  { key: 'u5l', label: 'Under ₹5 lakh' },
  { key: '5_10l', label: '₹5–10 lakh' },
  { key: '10_20l', label: '₹10–20 lakh' },
  { key: '20_35l', label: '₹20–35 lakh' },
  { key: '35_50l', label: '₹35–50 lakh' },
  { key: '50l_1cr', label: '₹50 lakh–1 crore' },
  { key: 'a1cr', label: 'Above ₹1 crore' },
  { key: '1_2cr', label: '₹1–2 crore' },
  { key: '2_5cr', label: '₹2–5 crore' },
  { key: 'a5cr', label: 'Above ₹5 crore' },
] as const;

type Keys<T extends readonly { key: string }[]> = T[number]['key'];
const keys = <T extends readonly { key: string }[]>(list: T) =>
  list.map((o) => o.key) as [Keys<T>, ...Keys<T>[]];

export const leadOptionKeys = {
  status: keys(leadStatuses),
  unqualifiedReason: keys(unqualifiedReasons),
  priority: keys(leadPriorities),
  source: keys(leadSources),
  service: keys(serviceTypes),
  propertyType: keys(propertyTypes),
  propertyStatus: keys(propertyStatuses),
  configuration: keys(configurations),
  budget: keys(budgetBands),
  callOutcome: keys(callOutcomes),
};

export const leadOptions = {
  statuses: leadStatuses,
  unqualifiedReasons,
  priorities: leadPriorities,
  sources: leadSources,
  services: serviceTypes,
  propertyTypes,
  propertyStatuses,
  configurations,
  budgets: budgetBands,
  callOutcomes,
};

export const labelOf = (list: readonly { key: string; label: string }[], key: string | null | undefined) =>
  list.find((o) => o.key === key)?.label ?? key ?? '';
