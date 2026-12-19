import { usePageMeta } from './meta';
import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import { useState } from 'react';
import { Link } from 'react-router';
import { inr, plans, planValue, pricingFaq, site } from './content';
import { CtaBand, Faq, PageHeader } from './sections';

export function PricingPage() {
  usePageMeta('Pricing', 'Simple per-user pricing in rupees, from ₹799 per user per month billed yearly, plus GST. 14-day free trial, no card needed.', '/pricing');
  const [yearly, setYearly] = useState(true);
  return (
    <>
      <PageHeader title="Simple per-user pricing" lead="Pay for the people in your firm who log in. Every plan starts with a 14-day free trial, no card needed.">
        <div className="site-toggle" role="group" aria-label="Billing period">
          <button type="button" className={yearly ? 'is-on' : undefined} aria-pressed={yearly} onClick={() => setYearly(true)}>
            Yearly <span className="site-toggle-note">save about 17%</span>
          </button>
          <button type="button" className={!yearly ? 'is-on' : undefined} aria-pressed={!yearly} onClick={() => setYearly(false)}>
            Monthly
          </button>
        </div>
      </PageHeader>
      <section className="site-section site-section-tight">
        <div className="site-container site-price-grid">
          {plans.map((p) => (
            <article key={p.key} id={p.key} className={p.highlight ? 'site-price is-highlight' : 'site-price'}>
              {p.tag && <span className="site-price-tag">{p.tag}</span>}
              <h2 className="site-h3">{p.name}</h2>
              <p className="site-price-desc">{p.description}</p>
              <p className="site-price-amount">
                <span className="site-price-number">{inr(yearly ? p.yearly : p.monthly)}</span>
                <span className="site-price-unit">per user / month</span>
              </p>
              <p className="site-fine">{yearly ? 'Billed yearly, plus GST' : 'Billed monthly, plus GST'}</p>
              <Link to={`/signup?plan=${p.key}`} className={p.highlight ? 'site-btn site-btn-primary site-btn-block' : 'site-btn site-btn-block'}>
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
      </section>
      <section className="site-section site-section-tight">
        <div className="site-container">
          <p className="site-body-lg site-measure">{planValue}</p>
        </div>
      </section>
      <section className="site-section site-section-alt">
        <div className="site-container site-narrow">
          <h2 className="site-h2">Questions about pricing</h2>
          <Faq items={pricingFaq} />
          <p className="site-fine">Need more than 50 users, or help moving data? <Link to="/contact">Talk to us</Link>.</p>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
