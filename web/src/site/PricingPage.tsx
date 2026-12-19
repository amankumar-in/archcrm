import { useState } from 'react';
import { Link } from 'react-router';
import { inr, plans, pricing, pricingFaq, site, yearlySaving } from './content';
import { usePageMeta } from './meta';
import { Faq, PageHeader } from './sections';

export function PricingPage() {
  usePageMeta(pricing.title, pricing.intro, '/pricing');
  const [yearly, setYearly] = useState(true);
  return (
    <>
      <PageHeader title={pricing.title} lead={pricing.intro}>
        <div className="site-toggle" role="group" aria-label="Billing period">
          <button type="button" className={!yearly ? 'is-on' : undefined} aria-pressed={!yearly} onClick={() => setYearly(false)}>
            {pricing.monthly}
          </button>
          <button type="button" className={yearly ? 'is-on' : undefined} aria-pressed={yearly} onClick={() => setYearly(true)}>
            {pricing.yearly} <span className="site-toggle-note">{`(Save up to ${yearlySaving}%)`}</span>
          </button>
        </div>
      </PageHeader>
      <section className="site-section site-section-tight">
        <div className="site-container site-price-grid site-price-grid-2">
          {plans.map((p) => (
            <article key={p.key} id={p.key} className="site-price">
              <h2 className="site-h3">{p.name}</h2>
              <p className="site-price-desc">{p.line}</p>
              <p className="site-price-amount">
                <span className="site-price-number">{`${inr(yearly ? p.yearly : p.monthly)}*`}</span>
              </p>
              <p className="site-fine">{yearly ? pricing.priceUnit : pricing.priceUnitMonthly}</p>
              <Link to={`/signup?plan=${p.key}`} className="site-btn site-btn-primary site-btn-block">{pricing.planButton}</Link>
            </article>
          ))}
        </div>
        <div className="site-container">
          <p className="site-fine">{pricing.tax}</p>
        </div>
      </section>
      <section className="site-section site-section-alt">
        <div className="site-container site-price-boxes">
          <div className="site-price-box">
            <p className="site-body-lg">{pricing.trial}</p>
            <Link to="/signup" className="site-btn site-btn-primary">{site.startTrial}</Link>
          </div>
          <div className="site-price-box">
            <p className="site-body-lg">{site.requestDemo}</p>
            <Link to="/demo" className="site-btn">{site.requestDemo}</Link>
          </div>
        </div>
      </section>
      <section className="site-section">
        <div className="site-container site-narrow">
          <Faq items={pricingFaq} />
        </div>
      </section>
    </>
  );
}
