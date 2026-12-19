// Public website copy and pricing. Plain language for Indian design firms.

export const site = {
  tagline: 'For interior designers and architects',
  heroTitle: 'From first enquiry to final handover, in one CRM',
  heroBody:
    'Capture leads from ads and your website, run site visits from your phone, send quotations and track every project with your team.',
  trialNote: '14-day free trial. No card needed. Priced per user.',
  startTrial: 'Start free trial',
  requestDemo: 'Request a demo',
  logIn: 'Log in',
  openApp: 'Open ArchCRM',
  nav: { features: 'Features', pricing: 'Pricing', demo: 'Request demo' },
  featuresTitle: 'Built for how design firms sell and deliver',
  featuresBody:
    'Every part comes set up for interiors and architecture. Change pipelines, fields, forms and views when your process changes.',
  available: 'Available now',
  comingSoon: 'Coming soon',
  demoTitle: 'See ArchCRM with your kind of projects',
  demoBody: 'Tell us about your firm. We will call you to fix a time and show ArchCRM using projects like yours.',
  demoThanksTitle: 'Thank you, we have your request',
  demoThanksBody: 'Someone from our team will call you within one working day.',
  newsletterTitle: 'Product updates by email',
  newsletterBody: 'New features and tips for running a design firm, about once a month.',
  newsletterDone: 'You are subscribed.',
  subscribe: 'Subscribe',
  footerAbout: 'CRM for interior designers, architects and design-build firms in India.',
  sampleData: 'Sample data',
};

export interface Feature {
  title: string;
  body: string;
  points: string[];
  available: boolean;
}

export const features: Feature[] = [
  {
    title: 'Leads from every source',
    body: 'Instagram, Facebook, Google Ads, your website, WhatsApp, walk-ins, referrals and portals like IndiaMART and JustDial, in one list.',
    points: ['Duplicate check by phone number', 'BHK, carpet area, budget and possession date', 'Call and WhatsApp in one tap', 'Follow-up dates with overdue alerts'],
    available: true,
  },
  {
    title: 'Roles and permissions',
    body: 'Owner, Admin, Sales, Designer, Site supervisor and Accounts are ready to use. Edit them or add your own.',
    points: ['View, create, edit and delete per module', 'See only own records or all records', 'Hide cost prices and margins', 'Invite staff with a link'],
    available: true,
  },
  {
    title: 'Sales pipeline',
    body: 'Move deals from site visit to design brief, quotation, negotiation and booking advance on a board.',
    points: ['Separate pipelines for residential and commercial', 'Won and lost reasons', 'Weighted value and forecast'],
    available: false,
  },
  {
    title: 'Site visits on mobile',
    body: 'Schedule visits, check in with GPS and record room sizes, photos and videos on site.',
    points: ['Room-wise dimensions', 'Photos, videos and voice notes', 'Works with a weak signal'],
    available: false,
  },
  {
    title: 'Quotations and BOQ',
    body: 'Build room-wise quotations from your item rates, with GST, versions and online approval.',
    points: ['Units in sq ft, rft and nos', 'Package pricing like 2 BHK essentials', 'Branded PDF and share link'],
    available: false,
  },
  {
    title: 'Projects and tasks',
    body: 'Run booked projects from design to handover with milestones, daily progress reports and snag lists.',
    points: ['Payment milestones', 'Daily progress with photos', 'Task boards and calendar'],
    available: false,
  },
  {
    title: 'Purchase and invoices',
    body: 'Purchase orders, material receipts, vendor bills, invoices and payment links, synced with Tally or Zoho Books.',
    points: ['Project budget against actual', 'Receivables and collections', 'Razorpay and UPI payment links'],
    available: false,
  },
  {
    title: 'Ads and landing pages',
    body: 'Meta and Google lead forms arrive in seconds. Send bookings back to your ad accounts so ads find better leads.',
    points: ['Meta and Google lead sync', 'Landing pages and web forms', 'Cost per lead and per booking'],
    available: false,
  },
];

export interface Plan {
  key: string;
  name: string;
  monthly: number;
  yearly: number;
  description: string;
  featured?: boolean;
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
    items: ['Leads, pipeline and calendar', 'Site visits on mobile', 'Quotations from templates', 'Email support'],
  },
  {
    key: 'studio',
    name: 'Studio',
    monthly: 1799,
    yearly: 1499,
    description: 'For studios running several projects at once.',
    featured: true,
    items: ['Everything in Starter', 'Custom pipelines, fields and views', 'Projects and task boards', 'Roles and permissions', 'Meta and Google lead sync'],
  },
  {
    key: 'firm',
    name: 'Firm',
    monthly: 2999,
    yearly: 2499,
    description: 'For multi-city firms with larger teams.',
    items: ['Everything in Studio', 'Multiple branches', 'Purchase and invoices', 'Approval workflows', 'Audit log and priority support'],
  },
];

export const pricingFaq = [
  { q: 'What counts as a user?', a: 'Anyone in your firm who logs in. Clients and vendors who only view shared links are free.' },
  { q: 'Is GST included?', a: 'No. Prices are before 18% GST. Your invoice shows your GSTIN.' },
  { q: 'What happens after the free trial?', a: 'You choose a plan and the number of users. If you do not, your account becomes read-only. Your data stays.' },
  { q: 'Can I change plans later?', a: 'Yes. Upgrade or add users at any time. The difference is adjusted on your next bill.' },
];

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
