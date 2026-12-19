import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import { Link } from 'react-router';
import { approvals, site, whatsappLink, type Feature } from './content';
import { BrowserShot, PhoneShot } from './media';

/** One feature: text on one side, a real screenshot (and phone view) on the other. */
export function FeatureRow({ feature: f, index }: { feature: Feature; index: number }) {
  const even = index % 2 === 0;
  return (
    <section id={f.key} className={even ? 'site-section site-section-alt' : 'site-section'}>
      <div className={even ? 'site-container site-feature' : 'site-container site-feature site-feature-flip'}>
        <div className="site-feature-text">
          <p className="site-kicker">{f.label}</p>
          <h2 className="site-h2">{f.title}</h2>
          <p className="site-body-lg">{f.body}</p>
          <ul className="site-checks">
            {f.points.map((p) => (
              <li key={p}>
                <CheckMarkIcon label="" color="currentColor" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className={f.phone ? 'site-feature-media has-phone' : 'site-feature-media'}>
          <BrowserShot name={f.screen} className="site-feature-browser" narrow={f.narrow} />
          {f.phone && <PhoneShot name={f.phone} className="site-feature-phone" />}
        </div>
      </div>
    </section>
  );
}

/** The closing call to action used at the end of each page. */
export function CtaBand({ title = 'Bring your leads into ArchCRM this week', body = 'Start free for 14 days. We will import your Excel sheet for you.' }: { title?: string; body?: string }) {
  const wa = whatsappLink();
  return (
    <section className="site-cta-band">
      <div className="site-container">
        <h2 className="site-cta-title">{title}</h2>
        <p className="site-cta-body">{body}</p>
        <div className="site-cta-row site-cta-row-center">
          <Link to="/signup" className="site-btn site-btn-inverse site-btn-lg">{site.startTrial}</Link>
          {wa ? (
            <a href={wa} className="site-btn site-btn-outline-inverse site-btn-lg" target="_blank" rel="noreferrer">Chat on WhatsApp</a>
          ) : (
            <Link to="/demo" className="site-btn site-btn-outline-inverse site-btn-lg">{site.bookDemo}</Link>
          )}
        </div>
      </div>
    </section>
  );
}

/** A plain page header for inner pages: big title and a short lead. */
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

/** Questions and answers as an accordion. Native details/summary, so it works without script and with the keyboard. */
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

/** Client approvals: two phones showing what the client sees after tapping the WhatsApp link. */
export function ApprovalSection({ alt }: { alt?: boolean }) {
  return (
    <section id="approvals" className={alt ? 'site-section site-section-alt' : 'site-section'}>
      <div className="site-container site-feature">
        <div className="site-feature-text">
          <p className="site-kicker">{approvals.label}</p>
          <h2 className="site-h2">{approvals.title}</h2>
          <p className="site-body-lg">{approvals.body}</p>
          <ul className="site-checks">
            {approvals.points.map((p) => (
              <li key={p}>
                <CheckMarkIcon label="" color="currentColor" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="site-approval-phones">
          <PhoneShot name="clientDoc" className="site-approval-phone" />
          <PhoneShot name="clientQuote" className="site-approval-phone" />
        </div>
      </div>
    </section>
  );
}
