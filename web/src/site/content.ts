// Public website copy, media and pricing. Plain language for Indian design firms.
// Only modules that work today are described as features; everything else is on the roadmap.

export const site = {
  name: 'ArchCRM',
  heroTitle: 'Every enquiry followed up, from first call to booking',
  heroBody:
    'ArchCRM is the CRM for interior designers and architects in India. Leads from Instagram, Google, WhatsApp and walk-ins land in one list, and your team gets reminded of every call, site visit and task.',
  trialNote: '14 days free. No card needed.',
  startTrial: 'Start free trial',
  bookDemo: 'Book a demo',
  logIn: 'Log in',
  openApp: 'Open ArchCRM',
  watchTour: 'Watch the 80-second tour',
  nav: { product: 'Product', pricing: 'Pricing', about: 'About', contact: 'Contact' },
  footerAbout: 'CRM for interior designers, architects and design-build firms in India.',
  demoThanksTitle: 'Thank you, we have your request',
  demoThanksBody: 'Someone from our team will call you within one working day to fix a time.',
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
  supportHours: string;
} = {
  legalName: null,
  city: null,
  address: null,
  phone: null,
  whatsapp: null,
  email: null,
  supportHours: 'Monday to Saturday, 10 am to 7 pm',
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
  roles: { file: 'roles', alt: 'Roles and permissions: Owner, Admin, Sales, Designer, Site supervisor and Accounts' },
} as const;

export type ScreenKey = keyof typeof screens;

export interface Feature {
  key: string;
  /** Shown as a full section on the homepage; the rest appear in the short list below them. */
  onHome?: boolean;
  label: string;
  title: string;
  body: string;
  points: string[];
  screen: ScreenKey;
  /** The screenshot is one panel, not a whole screen, so it is shown narrower. */
  narrow?: boolean;
  phone?: ScreenKey;
}

export const features: Feature[] = [
  {
    key: 'leads',
    onHome: true,
    label: 'Leads',
    title: 'All your enquiries in one list, not in ten WhatsApp chats',
    body: 'Instagram, Facebook, Google Ads, JustDial, IndiaMART, 99acres, referrals and walk-ins. ArchCRM checks the phone number, so the same client is never added twice.',
    points: ['BHK, carpet area, budget and possession date', 'Overdue follow-ups shown in red', 'Search by name, phone, area or lead number'],
    screen: 'leads',
    phone: 'leads',
  },
  {
    key: 'calls',
    onHome: true,
    label: 'Follow-ups',
    title: 'Call or WhatsApp in one tap, then log how it went',
    body: 'Pick the call outcome, add a note and set the next follow-up. Anyone in the team can pick up where the last person left off.',
    points: ['Connected, no answer, call back and more', 'Next follow-up set from the call itself', 'Tasks on each lead, with a due time and an owner'],
    screen: 'leadDetail',
    narrow: true,
    phone: 'leadDetail',
  },
  {
    key: 'pipeline',
    label: 'Pipeline',
    title: 'See every deal from site visit to booking',
    body: 'Convert a qualified lead into a deal and move it across Site visit, Design brief, Concept and 3D, Quotation sent, Negotiation and Booked.',
    points: ['Deal value in lakh and crore', 'Total and weighted value for each stage', 'Won and lost reasons'],
    screen: 'pipeline',
    phone: 'pipeline',
  },
  {
    key: 'visits',
    onHome: true,
    label: 'Site visits',
    title: 'Site visits with photos and room sizes, recorded on site',
    body: 'Assign a visit to your designer or site supervisor. They check in from the site, take photos, add each room’s length, width and height, and ArchCRM works out the floor area.',
    points: ['Measurement, design presentation, material selection and handover visits', 'Directions, call and WhatsApp from the visit', 'Outcome and next step recorded after the visit'],
    screen: 'visit',
    phone: 'visit',
  },
  {
    key: 'tasks',
    label: 'Tasks',
    title: 'Nothing falls through the cracks',
    body: 'Give every to-do an owner and a due time: send the 3D views, collect the floor plan, raise the advance invoice. Overdue tasks stand out.',
    points: ['My tasks, overdue, today and upcoming', 'Tasks linked to leads, deals and site visits', 'High, normal and low priority'],
    screen: 'tasks',
    phone: 'tasks',
  },
  {
    key: 'team',
    label: 'Team and roles',
    title: 'Owner, sales, designer, site supervisor and accounts',
    body: 'Six roles come ready. Choose who sees all records or only their own, and keep cost prices and margins with the people who should see them.',
    points: ['View, create, edit and delete for each module', 'Own, team or all records per role', 'Invite staff with a link on WhatsApp'],
    screen: 'roles',
  },
];

/** On the roadmap, not yet available. Shown in one quiet line, never as feature boxes. */
export const roadmap = ['Quotations and BOQ with GST', 'Projects and daily site reports', 'Purchase orders and vendor bills', 'Invoices and payment links', 'Meta and Google lead sync'];

export const proofPoints = [
  { title: 'Made for Indian studios', body: 'BHK, carpet area, lakh and crore, GST.' },
  { title: 'Works on your phone', body: 'Add it to your home screen. No app store needed.' },
  { title: 'Your team, your rules', body: 'Each person sees only what their role allows.' },
  { title: 'Help moving from Excel', body: 'Send us your sheet and we help you bring your leads in.' },
];

export const journey = [
  { photo: 'designerCalls' as PhotoKey, title: 'Enquiry comes in', body: 'From Instagram, Google, JustDial or a referral. It lands in ArchCRM with a follow-up time and an owner.' },
  { photo: 'siteMeasure' as PhotoKey, title: 'Site visit and brief', body: 'Room sizes, BHK and budget stay on the record, so your designer walks into the first meeting prepared.' },
  { photo: 'stoneSamples' as PhotoKey, title: 'Design, quote and booking', body: 'Move the deal through concept, quotation and negotiation, and see which bookings are close.' },
];

export interface Plan {
  key: string;
  name: string;
  monthly: number;
  yearly: number;
  description: string;
  highlight?: boolean;
  /** A short honest label, such as who the plan suits. Never popularity claims. */
  tag?: string;
  items: string[];
}

/** Prices in rupees per user per month, before GST. Yearly is the monthly rate when billed yearly. */
export const plans: Plan[] = [
  {
    key: 'starter',
    name: 'Starter',
    monthly: 999,
    yearly: 799,
    description: 'For independent designers getting organised.',
    items: ['Leads, follow-ups and pipeline', 'Site visits and tasks', 'Phone app', 'Email support'],
  },
  {
    key: 'studio',
    name: 'Studio',
    monthly: 1799,
    yearly: 1499,
    description: 'For studios running several projects at once.',
    highlight: true,
    tag: 'Recommended for studios with a team',
    items: ['Everything in Starter', 'Roles and permissions for your team', 'WhatsApp support', 'Quotations when they launch'],
  },
  {
    key: 'firm',
    name: 'Firm',
    monthly: 2999,
    yearly: 2499,
    description: 'For multi-city firms with larger teams.',
    items: ['Everything in Studio', 'Several branches', 'Priority support', 'Onboarding for your team'],
  },
];

export const planValue = 'Every plan includes leads, follow-ups, the pipeline, site visits with room sizes and photos, tasks, the phone app and help importing your leads.';

export const pricingFaq = [
  { q: 'What counts as a user?', a: 'Anyone in your firm who logs in. Clients and vendors who only open a shared link are free.' },
  { q: 'Is GST included?', a: 'No. Prices are before 18% GST. Your invoice shows your GSTIN.' },
  { q: 'What happens after the free trial?', a: 'You choose a plan and the number of users. If you do not, your account becomes read-only. Your data stays.' },
  { q: 'Can I change plans later?', a: 'Yes. Upgrade or add users at any time. The difference is adjusted on your next bill.' },
];

export const homeFaq = [
  { q: 'Can my site team use it on their phones?', a: 'Yes. Open ArchCRM on any phone and add it to the home screen. It works like an app, with a bottom menu for leads, site visits and tasks.' },
  { q: 'We keep our leads in Excel. Can you move them?', a: 'Yes. Send us the sheet during your trial and we will help you import it.' },
  { q: 'Why is ArchCRM priced above general CRMs?', a: 'General CRMs need weeks of setup to fit a design firm. ArchCRM comes ready with BHK and carpet area, site visits with room sizes and photos, design stages on the pipeline, roles for site staff, and our help importing your leads.' },
  { q: 'Can we change the pipeline stages and fields?', a: 'The stages and fields come set up for interiors and architecture. Editing your own stages, fields and views is on the roadmap.' },
  { q: 'Is our data safe?', a: 'Each firm’s data is kept separate, every request is checked against the user’s role, and you can remove a user’s access at any time.' },
];

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
