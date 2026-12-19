import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import Lozenge from '@atlaskit/lozenge';
import { Link } from 'react-router';
import { DemoForm, NewsletterForm } from './forms';
import { features, site } from './content';

const preview = [
  { stage: 'Enquiry', total: '₹3.1 Cr', cards: [['Kavya Iyer', 'Villa, Bengaluru', '₹1.2 Cr'], ['Sneha Patil', '2 BHK, Mumbai', '₹14 L']] },
  { stage: 'Site visit', total: '₹1.9 Cr', cards: [['Rohan Mehta', '3 BHK, Pune', '₹32 L'], ['Ananya Sharma', 'Duplex, Noida', '₹45 L']] },
  { stage: 'Quotation', total: '₹46 L', cards: [['Arjun Kapoor', 'Office, Gurugram', '₹58 L'], ['Divya Menon', '3 BHK, Kochi', '₹24 L']] },
];

export function HomePage() {
  return (
    <>
      <section className="site-hero">
        <div className="site-container site-hero-grid">
          <div className="site-hero-text">
            <p className="site-eyebrow">{site.tagline}</p>
            <h1 className="site-display">{site.heroTitle}</h1>
            <p className="site-lead">{site.heroBody}</p>
            <div className="site-cta-row">
              <Link to="/signup" className="site-btn site-btn-primary site-btn-lg">{site.startTrial}</Link>
              <Link to="/demo" className="site-btn site-btn-lg">{site.requestDemo}</Link>
            </div>
            <p className="site-fine">{site.trialNote}</p>
          </div>
          <figure className="site-preview" aria-label="Example sales pipeline board">
            <figcaption className="site-preview-bar">
              <span>Residential projects</span>
              <span className="site-preview-note">{site.sampleData}</span>
            </figcaption>
            <div className="site-preview-board">
              {preview.map((col) => (
                <div key={col.stage} className="site-preview-col">
                  <div className="site-preview-head">
                    <span>{col.stage}</span>
                    <span className="site-preview-total">{col.total}</span>
                  </div>
                  {col.cards.map(([name, sub, value]) => (
                    <div key={name} className="site-preview-card">
                      <span className="site-preview-name">{name}</span>
                      <span className="site-preview-sub">{sub}</span>
                      <span className="site-preview-value">{value}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </figure>
        </div>
      </section>

      <section className="site-section">
        <div className="site-container">
          <h2 className="site-h2">{site.featuresTitle}</h2>
          <p className="site-section-lead">{site.featuresBody}</p>
          <div className="site-feature-grid">
            {features.slice(0, 6).map((f) => (
              <article key={f.title} className="site-feature">
                <h3 className="site-h3">{f.title}</h3>
                <p>{f.body}</p>
                {!f.available && <Lozenge>{site.comingSoon}</Lozenge>}
              </article>
            ))}
          </div>
          <p className="site-more">
            <Link to="/features">See all features</Link>
          </p>
        </div>
      </section>

      <section className="site-section site-section-alt">
        <div className="site-container site-split">
          <div className="site-split-text">
            <h2 className="site-h2">{site.demoTitle}</h2>
            <p className="site-section-lead">{site.demoBody}</p>
            <ul className="site-checks">
              {['A 30-minute call at a time that suits you', 'Set up with your lead sources and team roles', 'Help moving your leads from Excel or another CRM'].map((t) => (
                <li key={t}>
                  <CheckMarkIcon label="" color="currentColor" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <div className="site-newsletter">
              <h3 className="site-h3">{site.newsletterTitle}</h3>
              <p>{site.newsletterBody}</p>
              <NewsletterForm />
            </div>
          </div>
          <DemoForm />
        </div>
      </section>
    </>
  );
}
