import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import { Link } from 'react-router';
import { company, home, site, whatsappLink } from './content';

/** The closing call to action at the end of a page. */
export function CtaBand() {
  return (
    <section className="site-cta-band">
      <div className="site-container">
        <h2 className="site-cta-title">{site.ready}</h2>
        <div className="site-cta-row site-cta-row-center">
          <Link to="/signup" className="site-btn site-btn-inverse site-btn-lg">{site.startTrial}</Link>
          <Link to="/demo" className="site-btn site-btn-outline-inverse site-btn-lg">{site.requestDemo}</Link>
        </div>
      </div>
    </section>
  );
}

/** A plain page header for inner pages. */
export function PageHeader({ title, lead, children }: { title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <section className="site-page-head">
      <div className="site-container site-page-head-inner">
        <h1 className="site-display site-display-page">{title}</h1>
        {lead && <p className="site-lead">{lead}</p>}
        {children}
      </div>
    </section>
  );
}

/** Questions and answers as an accordion (native details and summary). */
export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="site-faq">
      {items.map((f) => (
        <details key={f.q} className="site-faq-item">
          <summary>
            <span>{f.q}</span>
            <span className="site-faq-icon">
              <ChevronDownIcon label="" color="currentColor" />
            </span>
          </summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/** The closing band: HubSpot's call line with the firm's real phone, WhatsApp and email. */
export function CallBand() {
  const wa = whatsappLink();
  if (!company.phone && !company.email) return null;
  return (
    <section className="home-call">
      <div className="site-container home-call-inner">
        <h2 className="home-call-title">{home.callTitle}</h2>
        <div className="home-call-actions">
          {company.phone && (
            <a href={`tel:${company.phone.replace(/\s/g, '')}`} className="site-btn site-btn-primary site-btn-lg">{company.phone}</a>
          )}
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="site-btn site-btn-lg">WhatsApp</a>
          )}
          {company.email && (
            <a href={`mailto:${company.email}`} className="site-btn site-btn-lg">{company.email}</a>
          )}
        </div>
      </div>
    </section>
  );
}
