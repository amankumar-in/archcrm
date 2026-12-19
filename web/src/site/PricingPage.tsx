import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import Lozenge from '@atlaskit/lozenge';
import { useState } from 'react';
import { Link } from 'react-router';
import { inr, plans, pricingFaq, site } from './content';

export function PricingPage() {
  const [yearly, setYearly] = useState(true);
  return (
    <>
      <section className="site-hero site-hero-center">
        <div className="site-container">
          <p className="site-eyebrow">{site.nav.pricing}</p>
          <h1 className="site-display">Simple per-user pricing</h1>
          <p className="site-lead">Pay for the people in your firm who use ArchCRM. Every plan starts with a 14-day free trial.</p>
          <div className="site-toggle" role="group" aria-label="Billing period">
            <button type="button" className={yearly ? 'is-on' : undefined} aria-pressed={yearly} onClick={() => setYearly(true)}>
              Yearly <span className="site-toggle-note">save about 17%</span>
            </button>
            <button type="button" className={!yearly ? 'is-on' : undefined} aria-pressed={!yearly} onClick={() => setYearly(false)}>
              Monthly
            </button>
          </div>
          <div className="site-price-grid">
            {plans.map((p) => (
              <article key={p.key} className={p.featured ? 'site-price is-featured' : 'site-price'}>
                <div className="site-price-name">
                  <h2 className="site-h3">{p.name}</h2>
                  {p.featured && <Lozenge appearance="new">Most popular</Lozenge>}
                </div>
                <p className="site-price-amount">
                  <span className="site-price-number">{inr(yearly ? p.yearly : p.monthly)}</span>
                  <span className="site-price-unit">per user / month</span>
                </p>
                <p className="site-price-billing">{yearly ? 'Billed yearly, plus GST' : 'Billed monthly, plus GST'}</p>
                <p>{p.description}</p>
                <Link to={`/signup?plan=${p.key}`} className={p.featured ? 'site-btn site-btn-primary' : 'site-btn'}>
                  {site.startTrial}
                </Link>
                <ul className="site-checks">
                  {p.items.map((i) => (
                    <li key={i}>
                      <CheckMarkIcon label="" color="currentColor" />
                      <span>{i}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="site-section">
        <div className="site-container site-narrow">
          <h2 className="site-h2">Questions</h2>
          <dl className="site-faq">
            {pricingFaq.map((f) => (
              <div key={f.q} className="site-faq-item">
                <dt>{f.q}</dt>
                <dd>{f.a}</dd>
              </div>
            ))}
          </dl>
          <p className="site-more">
            Need more than 50 users or help moving data? <Link to="/demo">Talk to us</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
