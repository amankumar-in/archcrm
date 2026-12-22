import { Link } from 'react-router';
import { site } from './content';
import { ScreenCard } from './home-media';
import { usePageMeta } from './meta';
import { CallBand, PageHeader } from './sections';

/*
 * Solutions, an example project and guides. Headings follow HubSpot's small-business CRM page and Salesforce India's
 * small-business page with the nouns swapped (docs/research/site-pages.md); the rest says what the app does today.
 */

const solutions = [
  {
    key: 'interior-designers',
    // HubSpot: "Never Miss Another Follow-Up."
    title: 'Interior designers: never miss another follow-up',
    body: 'Enquiries from ads, portals and your website land in one list with the next call due. Site visits record room sizes and photos, and quotations price room by room from your own rates and brands.',
    links: [['leads', 'Leads'], ['visits', 'Site visits'], ['quotations', 'Quotations']],
  },
  {
    key: 'architects',
    // Salesforce: "Service that strengthens every customer relationship."
    title: 'Architects: drawings and approvals that strengthen every client relationship',
    body: 'Send drawings for approval with revisions kept in order. RFIs go to structural and MEP consultants on a link they answer without signing in, and fee invoices carry GST.',
    links: [['documents', 'Documents'], ['projects', 'Projects'], ['pipeline', 'Pipeline']],
  },
  {
    key: 'turnkey',
    // HubSpot: "Scale Without Growing Pains."
    title: 'Turnkey and design-and-build firms: grow without growing pains',
    body: 'Each project has stages, daily site reports, purchase orders, deliveries, labour and a budget against what was quoted. Contractors mark snags fixed with a photo from a WhatsApp link.',
    links: [['projects', 'Projects'], ['purchase', 'Purchase'], ['calendar', 'Calendar']],
  },
  {
    key: 'modular',
    // Salesforce: "Start selling in minutes."
    title: 'Modular kitchens and wardrobes: start quoting in minutes',
    body: 'Plan a kitchen from its wall lengths: the planner fills base, wall and tall units to fit and adds running feet and countertop to the quotation at the finish the client picks.',
    links: [['quotations', 'Quotations'], ['leads', 'Leads'], ['purchase', 'Purchase']],
  },
] as const;

export function SolutionsPage() {
  // HubSpot: "CRM for Small Business" / "...without the complexity of enterprise software."
  const lead = 'For firms of every size, from a solo designer to a large turnkey contractor, without the complexity of enterprise software.';
  usePageMeta(site.nav.solutions, lead, '/solutions');
  return (
    <>
      <PageHeader title="CRM for interior designers, architects and builders" lead={lead} />
      {solutions.map((s, i) => (
        <section key={s.key} id={s.key} className={i % 2 === 0 ? 'home-chapter home-ground-surface' : 'home-chapter'}>
          <div className="site-container">
            <div className="site-prose">
            <h2 className="home-h2">{s.title}</h2>
            <p className="home-lede">{s.body}</p>
            <p className="site-chips">
              {s.links.map(([key, name]) => (
                <Link key={key} to={`/features#${key}`} className="site-chip">{name}</Link>
              ))}
            </p>
            </div>
          </div>
        </section>
      ))}
      <CallBand />
    </>
  );
}

const steps = [
  { screen: 'lead', title: 'A lead comes in', text: 'A 3BHK enquiry comes in from Instagram with its budget and carpet area. The owner calls, logs how it went and sets the next follow-up.' },
  { screen: 'deals', title: 'The deal moves to quotation', text: 'After the site visit the deal moves through design brief and 3D to quotation sent.' },
  { screen: 'quotation', title: 'The client accepts the quotation', text: 'The quotation is priced room by room from the firm’s catalogue, and the client accepts it from a WhatsApp link.' },
  { screen: 'project', title: 'Work starts on site', text: 'Booking starts the project with its stages and payment schedule. The site supervisor sends a daily report with photos.' },
  { screen: 'purchase', title: 'Material is ordered and stages are billed', text: 'Purchase orders go to vendors, deliveries are checked on site, and each instalment is invoiced when its stage is done.' },
] as const;

export function ExampleProjectPage() {
  const lead = 'How a home interiors job moves through ArchCRM, from enquiry to material on site.';
  usePageMeta(site.nav.example, lead, '/example-project');
  return (
    <>
      <PageHeader title="An example project" lead={lead}>
        <p className="site-note">This is an example. The firm, Kaarigar Interiors, and its clients are demo data in ArchCRM, not a customer. The screens come from different jobs of the same firm.</p>
      </PageHeader>
      {steps.map((s, i) => (
        <section key={s.screen} className={i % 2 === 0 ? 'home-chapter home-ground-surface' : 'home-chapter'}>
          <div className="site-container">
            <div className="product-block">
              <div className="product-intro">
                <h2 className="home-h2">{`${i + 1}. ${s.title}`}</h2>
                <p className="home-lede">{s.text}</p>
              </div>
              <div className="product-shot">
                <ScreenCard name={s.screen} />
              </div>
            </div>
          </div>
        </section>
      ))}
      <CallBand />
    </>
  );
}

const guides = [
  {
    key: 'rfi-consultants',
    title: 'Getting answers from consultants without chasing them',
    date: '22 December 2026',
    paras: [
      'A question that holds up site work, such as a beam that does not match the drawing, is an RFI. In ArchCRM it lives on the project under RFIs, with the drawing it is about and the date the answer is needed by.',
      'Send it to the structural or MEP consultant by e-mail. They open a link, read the question and reply, with no account to make. Their reply lands on the RFI and the person who asked is told.',
      'If several people reply, mark one reply as the official answer. That is the one the site team works to.',
    ],
  },
  {
    key: 'kitchen-quote',
    title: 'Quoting a modular kitchen from wall lengths',
    date: '22 December 2026',
    paras: [
      'On a quotation, choose Plan kitchen. Pick the layout, straight, L, U or parallel, and enter each wall as your team measured it: 10\'6", 3200 mm or 3.2 m all work.',
      'The planner places the corner, sink and hob units and fills the rest with drawer and shutter units of standard widths. Change any unit; the plan shows what is left on each wall.',
      'Add it to the quotation. Base units and wall units go in as running feet and the countertop as square feet, at the rates of the finish tier you picked, with the unit list in the line details.',
    ],
  },
] as const;

export function GuidesPage() {
  const lead = 'Short guides to getting work done in ArchCRM.';
  usePageMeta(site.nav.guides, lead, '/guides');
  return (
    <>
      <PageHeader title={site.nav.guides} lead={lead}>
        <nav className="site-chips" aria-label="Guides on this page">
          {guides.map((g) => (
            <a key={g.key} href={`#${g.key}`} className="site-chip">{g.title}</a>
          ))}
        </nav>
      </PageHeader>
      {guides.map((g, i) => (
        <article key={g.key} id={g.key} className={i % 2 === 0 ? 'home-chapter home-ground-surface' : 'home-chapter'}>
          <div className="site-container">
            <div className="site-prose">
            <h2 className="home-h2">{g.title}</h2>
            <p className="site-note">{g.date}</p>
            {g.paras.map((p) => (
              <p key={p.slice(0, 20)} className="home-lede">{p}</p>
            ))}
            <p>
              <Link to="/signup" className="site-btn site-btn-primary">{site.startTrial}</Link>
            </p>
            </div>
          </div>
        </article>
      ))}
      <CallBand />
    </>
  );
}
