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
export const modules: { key: string; name: string; lines: string[]; shot: { screen?: 'lead' | 'deals' | 'quotation' | 'project' | 'purchase' | 'calendar' | 'roles'; crop?: 'visitRooms' | 'clientDrawing' } }[] = [
  { key: 'leads', name: 'Leads', lines: [homeSections[0]!.title], shot: { screen: 'lead' } },
  // HubSpot mobile app: "Update deal stages, assign tasks, and log notes the moment a conversation ends."
  { key: 'pipeline', name: 'Deals', lines: [homeSections[1]!.title, 'Update deal stages, assign tasks, and log notes the moment a conversation ends.'], shot: { screen: 'deals' } },
  // HubSpot mobile app (same model as above)
  { key: 'visits', name: 'Site visits', lines: [homeSections[2]!.title, 'Log measurements, take photos, and write notes the moment a site visit ends.'], shot: { crop: 'visitRooms' } },
  // HubSpot quote software: "Build quote templates..." and "Close deals faster with single-page quotes buyers can sign instantly."
  { key: 'quotations', name: 'Quotations', lines: [homeSections[3]!.title, 'Build quotation templates your team can use.', 'Close deals faster with single-page quotations clients can accept online.'], shot: { screen: 'quotation' } },
  { key: 'documents', name: 'Documents', lines: [homeSections[4]!.body!], shot: { crop: 'clientDrawing' } },
  {
    key: 'projects',
    name: 'Projects',
    lines: [
      'Send quotations quickly, accommodate partial payments, and record daily site reports.',
      'Daily site reports keep track of the progress you’ve made during an interior project.',
      'As work is being completed, upload photos into the daily report.',
    ],
    shot: { screen: 'project' },
  },
  {
    key: 'purchase',
    name: 'Purchase orders',
    lines: [
      'Draft clear, professional purchase orders and send them to your vendors in a few clicks.',
      'Record partial receipts against your purchase orders when vendors deliver items in batches.',
    ],
    shot: { screen: 'purchase' },
  },
  { key: 'calendar', name: 'Tasks and calendar', lines: ['In ArchCRM, you can create recurring meetings and set reminders.'], shot: { screen: 'calendar' } },
  // Zoho CRM homepage (Teamspaces): "Let teams work with the data they need and nothing else."
  { key: 'roles', name: 'Roles', lines: [homeSections[5]!.title, 'Let teams work with the data they need and nothing else.'], shot: { screen: 'roles' } },
];

/** Approved FAQ (copy/12). The GST-law-updates question is left out: nobody owns that promise yet. */
export const pricingFaq = [
  {
    q: 'Does ArchCRM support GST quotations in India?',
    a: 'Yes. Quotations and invoices carry your GSTIN and HSN or SAC codes, and ArchCRM works out CGST and SGST, or IGST, from the place of supply. The GST 2.0 rates of 0, 5, 18 and 40% are on by default, and older rates can be switched on in Firm settings.',
  },
];

export const pricing = {
  title: 'Plans and pricing',
  intro: 'Compare plans and features and find the best fit for your firm.',
  // HubSpot pricing billing period: "Pay Monthly" / "Pay Annually"
  monthly: 'Pay monthly',
  yearly: 'Pay yearly',
  recommended: 'Recommended',
  // HubSpot pricing: "₹585/mo/seat" and "*Price shown in INR and subject to applicable tax."
  priceUnit: '/mo per user, billed yearly',
  priceUnitMonthly: '/mo per user, billed monthly',
  tax: '*Prices shown in INR and exclusive of GST.',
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
  // From Aman, 20 Dec 2026. No address given, so none is shown.
  legalName: 'ArchCRM',
  city: null,
  address: null,
  phone: '+91 93190 57885',
  whatsapp: '+91 93190 57885',
  email: 'hello@archcrm.com',
};

/** Organization structured data for search engines, built from the company details above. */
export const organizationJsonLd = () =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: company.legalName ?? site.name,
    url: 'https://archcrm.valy.in/',
    logo: 'https://archcrm.valy.in/icon-192.png',
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        areaServed: 'IN',
        ...(company.phone ? { telephone: company.phone.replace(/\s/g, '') } : {}),
        ...(company.email ? { email: company.email } : {}),
      },
    ],
  });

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
  /** "Standard, plus:" above the list, as HubSpot does. */
  plus?: string;
  features: string[];
  recommended?: boolean;
}

/**
 * Three per-seat plans. Lines follow HubSpot's Sales Hub cards with nouns swapped. Which features sit in which
 * plan is a placeholder until Aman decides; every feature listed works in the app today.
 */
export const plans: Plan[] = [
  {
    key: 'standard',
    name: 'Standard',
    monthly: 999,
    yearly: 799,
    // HubSpot Starter: "Essential marketing, sales, service, content, and data management software"
    line: 'Essential lead, deal, site visit and calendar software',
    features: ['Leads with lead scoring', 'Deals board and forecast', 'Contacts', 'Site visits with photos and measurements', 'My work: tasks and boards', 'Calendar with reminders', 'Leads from ad forms, IndiaMART, your website and portal emails'],
  },
  {
    key: 'professional',
    name: 'Professional',
    monthly: 1799,
    yearly: 1499,
    // HubSpot Professional: "Comprehensive sales software to automate and scale your sales processes"
    line: 'Comprehensive software to quote, run and bill your projects',
    plus: 'Standard, plus:',
    features: ['GST quotations with an item catalogue', 'Drawings and documents with client approval', 'Projects with stages and daily site reports', 'Purchase orders and deliveries', 'Invoices and payments'],
    recommended: true,
  },
  {
    key: 'premium',
    name: 'Premium',
    monthly: 2499,
    yearly: 1999,
    // HubSpot Enterprise: "Our most powerful sales software for advanced control and flexibility"
    line: 'Our most powerful software for advanced control and flexibility',
    plus: 'Professional, plus:',
    features: ['More than one deal pipeline', 'Your own roles and permissions', 'Lead assignment rules', 'Reports', 'Change orders, selections and snag lists'],
  },
];

/** Largest yearly saving across the plans, for the billing toggle. */
export const yearlySaving = Math.max(...plans.map((p) => Math.round((1 - p.yearly / p.monthly) * 100)));

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/**
 * Homepage. One project's life from top to bottom: the office (a tour of the real app), the site visit, the
 * client's yes, the work on site, where leads come from, plans. Every marketing sentence is a leader's sentence
 * with only the nouns swapped (model beside each line). Nothing here may be reworded without a new model.
 */
export const home = {
  // HubSpot Smart CRM card: "All your customer data in one place."
  tourTitle: 'All your client data in one place.',
  // HubSpot mobile app: "Update deal stages, assign tasks, and log notes the moment a conversation ends."
  visitBody: 'Log measurements, take photos, and write notes the moment a site visit ends.',
  // HubSpot quote software: "Close deals faster with single-page quotes buyers can sign instantly."
  approvalTitle: 'Close deals faster with single-page quotations clients can accept online.',
  // Zoho Sign: "Track every step of the document signing process." (approved, copy/08 line 13)
  approvalBody: 'Track every step of the drawing approval process.',
  // HubSpot lead management: "Stop wasting time tracking leads through disconnected tools and databases."
  sourcesTitle: 'Stop wasting time tracking leads through disconnected tools and databases.',
  // HubSpot product pages: "Have questions? Give us a call and we'll walk you through it."
  callTitle: 'Have questions? Give us a call and we’ll walk you through it.',
  // HubSpot and Zoho: "Frequently Asked Questions"
  faqTitle: 'Frequently asked questions',
  // HubSpot: "All Products and Features"
  productTitle: 'All features',
  productLead: 'Leads, deals, site visits, quotations, drawings, projects, purchase orders and the calendar, in one app for the office and the site.',
};

/**
 * Questions modelled on Zoho CRM's homepage FAQ. Answers state only what the app does today
 * or what Aman has decided (14-day trial, prices before GST, monthly or yearly billing).
 */
export const homeFaq = [
  pricingFaq[0]!,
  // Zoho: "Does Zoho CRM have a free plan?"
  { q: 'Does ArchCRM have a free plan?', a: 'No. Every plan starts with a 14-day free trial, and you can pay monthly or yearly after that. Prices are exclusive of GST.' },
  // Zoho: "How do I migrate to Zoho CRM?"
  { q: 'How do I move my leads to ArchCRM?', a: 'Import a CSV file on the Leads page: export it from your spreadsheet or old CRM first. New enquiries from your ad forms, IndiaMART, website and portal emails then arrive on their own.' },
  { q: 'Can my clients open quotations and drawings without an account?', a: 'Yes. Share the client link on WhatsApp. It opens in any browser without signing in, and the client can accept, approve or ask for changes. You see when they open it.' },
  { q: 'Who in my team can see cost prices and payments?', a: 'Only the roles you allow. Each role sets which modules people can use and whether they see their own records, their team’s or all of them. Cost prices, margins and client payments need their own permission.' },
];

/**
 * Where leads come from and how each one reaches ArchCRM, from the app's lead source settings
 * (api/src/modules/capture-kinds.ts). Marks come from Simple Icons where the brand is there; the Indian
 * portals' logos are their own, from their websites (99acres from Wikimedia Commons; Housing.com's white lettering
 * recoloured dark for a white card), trimmed to their ink and
 * sized by eye so each reads at the same weight (w and h are CSS pixels), in web/public/site/home/logos.
 */
export const leadSources: { name: string; how: string; icon?: 'facebook' | 'instagram' | 'googleads' | 'houzz' | 'whatsapp'; glyph?: 'web' | 'api' | 'email'; logo?: { file: string; w: number; h: number; wordmark?: boolean }; meta?: boolean }[] = [
  { name: 'Facebook lead ads', how: 'Official Meta Lead Ads API', icon: 'facebook', meta: true },
  { name: 'Instagram lead ads', how: 'Official Meta Lead Ads API', icon: 'instagram', meta: true },
  { name: 'Google Ads lead forms', how: 'Official lead form webhook', icon: 'googleads' },
  { name: 'IndiaMART', how: 'Official Push API, Pull API as backup', logo: { file: 'indiamart.png', w: 111, h: 24, wordmark: true } },
  { name: 'JustDial', how: 'CRM link set up by your JustDial account manager', logo: { file: 'justdial.png', w: 93, h: 24, wordmark: true } },
  { name: 'Website form', how: 'A hosted form: share the link or embed it', glyph: 'web' },
  { name: 'Lead API', how: 'Any tool that can make a web request', glyph: 'api' },
  { name: '99acres', how: 'Forward lead emails', logo: { file: '99acres.png', w: 98, h: 20, wordmark: true } },
  { name: 'MagicBricks', how: 'Forward lead emails', logo: { file: 'magicbricks.png', w: 116, h: 21, wordmark: true } },
  { name: 'Housing.com', how: 'Forward lead emails', logo: { file: 'housing.png', w: 140, h: 18, wordmark: true } },
  { name: 'NoBroker', how: 'Forward lead emails', logo: { file: 'nobroker.png', w: 126, h: 24, wordmark: true } },
  { name: 'Sulekha', how: 'Forward lead emails', logo: { file: 'sulekha.png', w: 97, h: 26, wordmark: true } },
  { name: 'Houzz', how: 'Forward lead and message emails', icon: 'houzz' },
  { name: 'Other enquiry emails', how: 'Name, phone and email read from the message', glyph: 'email' },
  { name: 'WhatsApp', how: 'Call, chat and share buttons on every record', icon: 'whatsapp' },
];
/** The Meta app is built and connected; Meta must approve it before firms outside ArchCRM can sign in to it. */
export const metaNote = '*Facebook and Instagram connect in Settings once Meta approves the ArchCRM app. Google Ads, IndiaMART, JustDial, your website and every portal email work today.';

/** Slides of the product tour: a real screen, cropped to the part that matters, with the lines that describe it. */
export const tour: { key: string; label: string; screen: HomeScreen; lines: string[] }[] = [
  { key: 'leads', label: 'Leads', screen: 'lead', lines: [homeSections[0]!.title] },
  // HubSpot mobile app: "Update deal stages, assign tasks, and log notes the moment a conversation ends."
  { key: 'deals', label: 'Deals', screen: 'deals', lines: [homeSections[1]!.title, 'Update deal stages, assign tasks, and log notes the moment a conversation ends.'] },
  // HubSpot quote software: "Build quote templates your sales reps can use and your customers will love."
  { key: 'quotations', label: 'Quotations', screen: 'quotation', lines: [homeSections[3]!.title, 'Build quotation templates your team can use.'] },
  { key: 'projects', label: 'Projects', screen: 'project', lines: [modules[5]!.lines[0]!] },
  { key: 'purchase', label: 'Purchase orders', screen: 'purchase', lines: modules[6]!.lines },
  { key: 'calendar', label: 'Calendar', screen: 'calendar', lines: modules[7]!.lines },
  // Zoho CRM homepage (Teamspaces): "Let teams work with the data they need and nothing else."
  { key: 'roles', label: 'Roles', screen: 'roles', lines: [homeSections[5]!.title, 'Let teams work with the data they need and nothing else.'] },
];

/** Cropped screens from the demo firm (web/public/site/home/ui-*). Each has 1x, 2x and a phone crop. */
export const homeScreens = {
  lead: 'Lead page for Aditi Kulkarni with Call, WhatsApp, Schedule site visit, New quotation and Convert to deal',
  deals: 'Deals board with deals in Site visit, Design brief, Concept and 3D and Quotation sent, with values in lakh and crore',
  quotation: 'Quotation Q-0001 for kitchen and wardrobes, viewed by the client, with summary by room and GST',
  project: 'Project page with stages, progress, balance to collect and the schedule',
  purchase: 'Purchase order to a plywood vendor with two deliveries recorded, one with rejected sheets',
  calendar: 'Calendar week with meetings, site visits, tasks and deliveries',
  roles: 'Roles and permissions: Owner, Admin, Sales, Designer, Site supervisor and Accounts',
} as const;
export type HomeScreen = keyof typeof homeScreens;

/** Other cropped screens on the homepage. */
export const homeCrops = {
  heroDeals: { file: 'hero-deals', w: 820, h: 442, alt: 'Deals board: Site visit, Design brief and Concept and 3D, with each deal’s home, value and next step' },
  visitRooms: { file: 'visit-rooms', w: 770, h: 326, alt: 'Rooms and measurements from a site visit: length, width, height and area of each room, 747 sq ft in all' },
  clientQuote: { file: 'client-quote', w: 590, h: 440, alt: 'The client’s view of a quotation with Accept quotation, Decline and Print or save PDF' },
  clientDrawing: { file: 'client-drawing', w: 600, h: 655, alt: 'The client’s view of a kitchen and bedroom layout with Approve and Ask for changes' },
  report: { file: 'report', w: 560, h: 440, alt: 'A daily progress report: work done, workers on site, materials received, an issue, tomorrow’s plan and site photos' },
} as const;

/** Photos for the homepage (Pexels licence: free for commercial use). Source kept for our records. */
export const homePhotos = {
  room: { alt: 'Living room in Bengaluru with a blue panelled TV wall and a yellow armchair', credit: 'Houzlook.com', source: 'https://www.pexels.com/photo/3797991/' },
  measure: { alt: 'Measuring a wall with a tape during a site visit', credit: 'Thirdman', source: 'https://www.pexels.com/photo/8470781/' },
  siteTeam: { alt: 'Site team walking through a building under construction', credit: 'Purvesh Photography', source: 'https://www.pexels.com/photo/32826199/' },
  sanding: { alt: 'Carpenter sanding a wooden panel on site', credit: 'Pexels', source: 'https://www.pexels.com/photo/33005110/' },
  carpenter: { alt: 'Carpenter shaping a wooden frame with a chisel', credit: 'Pexels', source: 'https://www.pexels.com/photo/19127913/' },
  drawings: { alt: 'Client and architect going over drawings at a construction site', credit: 'Nishant Aneja', source: 'https://www.pexels.com/photo/24525165/' },
} as const;
