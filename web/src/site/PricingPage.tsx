import { Link } from 'react-router';
import { pricing, pricingFaq, site } from './content';
import { usePageMeta } from './meta';
import { PlanCards } from './plans';
import { Faq, PageHeader } from './sections';

export function PricingPage() {
  usePageMeta(pricing.title, pricing.intro, '/pricing');
  return (
    <>
      <PageHeader title={pricing.title} lead={pricing.intro} />
      <section className="site-section site-section-tight">
        <div className="site-container">
          <PlanCards headingLevel="h2" />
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
