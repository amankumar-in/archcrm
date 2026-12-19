// The places a firm can capture leads from, and how each one connects.
// `leadSource` is the lead's Source picklist key. `connect` is how leads arrive:
//   meta     Facebook login, then Meta calls our webhook for each new lead
//   google   Google Ads lead form webhook (URL + key pasted into the form)
//   form     hosted or embedded website form
//   api      public lead API with an API key
//   indiamart IndiaMART Push API (webhook) plus optional Pull API key
//   webhook  the portal posts each lead to our URL (set up through the portal's account manager)
//   email    the firm forwards the portal's lead emails to a unique address
// `api` describes what the provider officially offers, so the screen never promises more than exists.

export type ConnectMethod = 'meta' | 'google' | 'form' | 'api' | 'indiamart' | 'webhook' | 'email';

export interface CaptureKind {
  key: string;
  label: string;
  group: 'ads' | 'website' | 'marketplace' | 'other';
  leadSource: string;
  connect: ConnectMethod;
  /** Plain statement of what the provider offers, shown on the setup screen. */
  api: string;
  /** Other ways the same provider can connect (for example email forwarding as a backup). */
  alsoEmail?: boolean;
  /** A CRM link (webhook) is offered by the provider on request, alongside email forwarding. */
  alsoWebhook?: boolean;
  /** Only one of these per firm. */
  single?: boolean;
}

export const captureKinds: CaptureKind[] = [
  {
    key: 'meta',
    label: 'Facebook and Instagram lead ads',
    group: 'ads',
    leadSource: 'facebook',
    connect: 'meta',
    api: 'Official Meta Lead Ads API. Leads arrive within seconds of the form being submitted.',
    single: true,
  },
  {
    key: 'google_ads',
    label: 'Google Ads lead forms',
    group: 'ads',
    leadSource: 'google_ads',
    connect: 'google',
    api: 'Official Google Ads lead form webhook. Works for Search, YouTube, Discovery and Performance Max lead forms.',
  },
  {
    key: 'website_form',
    label: 'Website form',
    group: 'website',
    leadSource: 'website',
    connect: 'form',
    api: 'A form hosted by ArchCRM. Share its link, or embed it on your website or landing page.',
  },
  {
    key: 'api',
    label: 'Lead API',
    group: 'website',
    leadSource: 'website',
    connect: 'api',
    api: 'Send leads from your own website, landing page builder or any tool that can make a web request.',
  },
  {
    key: 'indiamart',
    label: 'IndiaMART',
    group: 'marketplace',
    leadSource: 'indiamart',
    connect: 'indiamart',
    api: 'Official IndiaMART Lead Manager Push API, with the Pull API as a backup. Needs a paid IndiaMART seller account.',
    alsoEmail: true,
  },
  {
    key: 'justdial',
    label: 'JustDial',
    group: 'marketplace',
    leadSource: 'justdial',
    connect: 'webhook',
    api: 'JustDial sends leads to a CRM link for paid listings, set up by your JustDial account manager. There is no self-serve setup or public documentation.',
    alsoEmail: true,
  },
  {
    key: 'sulekha',
    label: 'Sulekha',
    group: 'marketplace',
    leadSource: 'sulekha',
    connect: 'email',
    api: 'Sulekha has no public lead API. Forward Sulekha lead emails to your ArchCRM address.',
  },
  {
    key: '99acres',
    label: '99acres',
    group: 'marketplace',
    leadSource: '99acres',
    connect: 'email',
    alsoWebhook: true,
    api: '99acres has no public lead API. Forward 99acres response emails to your ArchCRM address. If your 99acres account manager offers a CRM link, use the webhook address instead.',
  },
  {
    key: 'magicbricks',
    label: 'MagicBricks',
    group: 'marketplace',
    leadSource: 'magicbricks',
    connect: 'email',
    alsoWebhook: true,
    api: 'MagicBricks has no public lead API. Forward MagicBricks lead emails to your ArchCRM address. If your MagicBricks account manager offers a CRM link, use the webhook address instead.',
  },
  {
    key: 'housing',
    label: 'Housing.com',
    group: 'marketplace',
    leadSource: 'housing',
    connect: 'email',
    alsoWebhook: true,
    api: 'Housing.com has no public lead API. Forward Housing.com lead emails to your ArchCRM address. If your Housing.com account manager offers a CRM link, use the webhook address instead.',
  },
  {
    key: 'nobroker',
    label: 'NoBroker',
    group: 'marketplace',
    leadSource: 'nobroker',
    connect: 'email',
    api: 'NoBroker has no public lead API. Forward NoBroker lead emails to your ArchCRM address.',
  },
  {
    key: 'houzz',
    label: 'Houzz',
    group: 'marketplace',
    leadSource: 'houzz',
    connect: 'email',
    api: 'Houzz has no public lead API. Forward Houzz lead and message emails to your ArchCRM address.',
  },
  {
    key: 'email',
    label: 'Other lead emails',
    group: 'other',
    leadSource: 'other',
    connect: 'email',
    api: 'Forward enquiry emails from any other portal or your website. The name, phone and email are read from the message.',
  },
  {
    key: 'webhook',
    label: 'Other webhook',
    group: 'other',
    leadSource: 'other',
    connect: 'webhook',
    api: 'For any portal or tool that can send each lead to a web address. Common field names are recognised automatically.',
  },
];

export const captureKindKeys = captureKinds.map((k) => k.key) as [string, ...string[]];
export const kindOf = (key: string) => captureKinds.find((k) => k.key === key);
