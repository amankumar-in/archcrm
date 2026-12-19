// Public website copy, media and pricing. Plain language for Indian design firms.
// Only modules that work today are described as features; everything else is on the roadmap.

// Public website copy. Every line comes from the approved copy files (project files copy/08, 09 and 10):
// a sentence from a leading vendor's site with only the words that must change swapped. Do not add lines
// that have no approved source.

export const site = {
  name: 'ArchCRM',
  heroTitle: 'CRM software for interior designers & architects',
  heroBody: 'ArchCRM allows you to create and send GST quotations, collect client approvals, and record payments from one place.',
  startTrial: 'Start free trial',
  requestDemo: 'Request a demo',
  contactUs: 'Contact us',
  logIn: 'Log in',
  openApp: 'Open ArchCRM',
  ready: 'Ready to get started?',
  nav: { product: 'Product', pricing: 'Pricing', contact: 'Contact us' },
  demoThanksTitle: 'Thank you, we have your request',
  demoThanksBody: 'Someone from our team will call you to fix a time.',
};

/** Homepage sections, in order. Each has the approved lines and the screenshot that shows them. */
export const homeSections: { key: string; title: string; body?: string; screen?: ScreenKey; narrow?: boolean; phones?: ScreenKey[] }[] = [
  {
    key: 'leads',
    title: 'Send WhatsApp messages, make and record calls, take notes, assign follow-ups, schedule site visits, and add new deals directly within a lead record.',
    screen: 'leadDetail',
    narrow: true,
  },
  {
    key: 'pipeline',
    title: 'A visual pipeline makes it easier for studio owners to understand progress and identify opportunities at a glance.',
    body: 'When leads are willing to buy your design services, turn them into deals with just a click.',
    screen: 'pipeline',
  },
  {
    key: 'phone',
    title: 'Visiting a site? Log measurements right from your phone.',
    body: 'Access full client history and project context before every site visit.',
    phones: ['visit'],
  },
  {
    key: 'quotations',
    title: 'Raise GST-compliant, professional quotations.',
    screen: 'quotePdf',
    narrow: true,
  },
  {
    key: 'approvals',
    title: 'Create and send drawings and quotations for approval anywhere, anytime, and on any device.',
    body: 'Track every step of the drawing approval process.',
    phones: ['clientDoc', 'clientQuote'],
  },
  {
    key: 'roles',
    title: 'Roles allow you to define what users can do within ArchCRM.',
    screen: 'roles',
  },
];

/** Product page: the same approved lines, grouped by module. */
export const modules: { key: string; name: string; lines: string[]; screen?: ScreenKey; narrow?: boolean }[] = [
  { key: 'leads', name: 'Leads', lines: [homeSections[0]!.title], screen: 'leads' },
  { key: 'pipeline', name: 'Pipeline', lines: [homeSections[1]!.body!, homeSections[1]!.title], screen: 'pipeline' },
  { key: 'visits', name: 'Site visits', lines: [homeSections[2]!.title, homeSections[2]!.body!], screen: 'visit' },
  { key: 'quotations', name: 'Quotations', lines: [homeSections[3]!.title], screen: 'quotePdf', narrow: true },
  { key: 'documents', name: 'Documents', lines: [homeSections[4]!.title, homeSections[4]!.body!], screen: 'document' },
  {
    key: 'projects',
    name: 'Projects',
    lines: [
      'Send quotations quickly, accommodate partial payments, and record daily site reports.',
      'Daily site reports keep track of the progress you’ve made during an interior project.',
      'As work is being completed, upload photos into the daily report.',
    ],
  },
  {
    key: 'purchase',
    name: 'Purchase orders',
    lines: [
      'Draft clear, professional purchase orders and send them to your vendors in a few clicks.',
      'Record partial receipts against your purchase orders when vendors deliver items in batches.',
    ],
  },
  { key: 'calendar', name: 'Tasks and calendar', lines: ['In ArchCRM, you can create recurring meetings and set reminders.'], screen: 'calendar' },
  { key: 'roles', name: 'Roles', lines: [homeSections[5]!.title], screen: 'roles' },
];

/** Approved FAQ (copy/12). The GST-law-updates question is left out: nobody owns that promise yet. */
export const pricingFaq = [
  {
    q: 'Does ArchCRM support GST quotations in India?',
    a: 'ArchCRM is a CRM for design firms in India, helping businesses manage GSTINs, apply HSN codes, and automatically calculate CGST, SGST, and IGST based on the place of supply.',
  },
];

export const pricing = {
  title: 'Plans and pricing',
  intro: 'Compare plans and features and find the best fit for your firm.',
  monthly: 'Monthly',
  yearly: 'Yearly',
  priceUnit: 'Price/User/Month Billed Annually',
  priceUnitMonthly: 'Price/User/Month Billed Monthly',
  tax: '*Prices are exclusive of GST.',
  planButton: 'Start my free trial',
  trial: 'Start with a 14-day free trial.',
};

/**
 * Company and contact details shown in the footer and on the Contact page.
 * A value left null is simply not shown; never put placeholders here.
 */
export const company: {
  legalName: string | null;
  city: string | null;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
} = {
  legalName: null,
  city: null,
  address: null,
  phone: null,
  whatsapp: null,
  email: null,
};

export const whatsappLink = (text = 'Hi, I would like to know more about ArchCRM.') =>
  company.whatsapp ? `https://wa.me/${company.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` : null;

/** Licensed photos (Pexels licence: free for commercial use, no attribution required). Kept for our records. */
export const photos = {
  livingMumbai: { file: 'living-mumbai', alt: 'Finished living room in a Mumbai apartment', credit: 'Souranshi Fashion and Lifestyle Magazine', source: 'https://www.pexels.com/photo/7148779/' },
  livingKochi: { file: 'living-kochi', alt: 'Living room with warm wood and neutral tones in Kochi', credit: 'Liva Kitchens And Interiors', source: 'https://www.pexels.com/photo/33452539/' },
  livingBengaluru: { file: 'living-bengaluru', alt: 'Contemporary living room in Bengaluru with a blue accent wall', credit: 'Houzlook.com', source: 'https://www.pexels.com/photo/3797991/' },
  diningKitchen: { file: 'dining-kitchen', alt: 'Open kitchen and dining area in a new apartment', credit: 'Souranshi Fashion and Lifestyle Magazine', source: 'https://www.pexels.com/photo/7148841/' },
  designerCalls: { file: 'designer-calls', alt: 'Designer on a client call with her laptop open', credit: 'Yan Krukau', source: 'https://www.pexels.com/photo/8837758/' },
  siteDrawings: { file: 'site-drawings', alt: 'Client and architect going over drawings at a construction site', credit: 'Nishant Aneja', source: 'https://www.pexels.com/photo/24525165/' },
  stoneSamples: { file: 'stone-samples', alt: 'Choosing stone samples for a project', credit: 'RDNE Stock project', source: 'https://www.pexels.com/photo/7490893/' },
  siteMeasure: { file: 'site-measure', alt: 'Measuring a wall with a tape measure during a site visit', credit: 'Thirdman', source: 'https://www.pexels.com/photo/8470781/' },
  siteTeam: { file: 'site-team', alt: 'Site team walking through a building under construction', credit: 'Purvesh Photography', source: 'https://www.pexels.com/photo/32826199/' },
  materialBoard: { file: 'material-board', alt: 'Material board with fabric, tile and colour samples', credit: 'cottonbro studio', source: 'https://www.pexels.com/photo/6580566/' },
} as const;

export type PhotoKey = keyof typeof photos;

/** Real screenshots of the app, taken from a demo firm. Each has a desktop and, where useful, a phone version. */
export const screens = {
  hero: { file: 'hero', alt: 'ArchCRM pipeline board with deals in every stage from Site visit to Booked, with totals in lakh and crore' },
  home: { file: 'home', alt: 'ArchCRM home screen with overdue follow-ups, follow-ups due today and leads by status' },
  leads: { file: 'leads', alt: 'Leads list with status, priority, lead source, budget, owner and next follow-up' },
  leadDetail: { file: 'lead-detail', alt: 'Lead page with call and WhatsApp buttons, tasks, call log and property details' },
  pipeline: { file: 'pipeline', alt: 'Pipeline board with deals in Site visit, Design brief, Concept and 3D, Quotation sent, Negotiation and Booked' },
  visit: { file: 'visit', alt: 'Completed site visit with site photos, room-wise measurements and total floor area' },
  tasks: { file: 'tasks', alt: 'Task list with overdue, today and upcoming tasks' },
  quotePdf: { file: 'quote-pdf', alt: 'Quotation PDF with summary by room, item rates, HSN codes and GST by rate' },
  quote: { file: 'quote', alt: 'Quotation on a phone with Print, Share on WhatsApp and Copy client link' },
  clientQuote: { file: 'client-quote', alt: 'The client’s view of a quotation, opened from a WhatsApp link, with Accept and Ask for changes' },
  clientDoc: { file: 'client-doc', alt: 'The client’s view of a drawing sent for approval, with Approve and Ask for changes' },
  document: { file: 'document', alt: 'A drawing with revisions, waiting for the client’s approval' },
  calendar: { file: 'calendar', alt: 'Calendar with client meetings, showroom visits, site visits, tasks and follow-ups' },
  roles: { file: 'roles', alt: 'Roles and permissions: Owner, Admin, Sales, Designer, Site supervisor and Accounts' },
} as const;

export type ScreenKey = keyof typeof screens;

export interface Plan {
  key: string;
  name: string;
  /** Placeholder amounts in rupees per user per month, before GST (Aman, 19 Dec 2026: "anything works for now"). */
  monthly: number;
  yearly: number;
  line: string;
}

export const plans: Plan[] = [
  { key: 'standard', name: 'Standard', monthly: 999, yearly: 799, line: 'Efficiently organize your leads, deals, tasks, and calendar' },
  { key: 'professional', name: 'Professional', monthly: 1799, yearly: 1499, line: 'Confidently take on projects, send quotations, and handle purchases' },
];

/** Largest yearly saving across the plans, for the billing toggle. */
export const yearlySaving = Math.max(...plans.map((p) => Math.round((1 - p.yearly / p.monthly) * 100)));

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

