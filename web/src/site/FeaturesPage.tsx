import { usePageMeta } from './meta';
import { Fragment } from 'react';
import { Link } from 'react-router';
import { features, roadmap, site } from './content';
import { TourVideo } from './media';
import { ApprovalSection, CtaBand, FeatureRow, PageHeader } from './sections';

export function FeaturesPage() {
  usePageMeta('Product', 'Everything in ArchCRM: leads, follow-ups, pipeline, quotations with GST, client approvals on WhatsApp, site visits, calendar, tasks, documents and team roles.', '/features');
  return (
    <>
      <PageHeader title="Everything your studio needs to win and run projects" lead="Leads, follow-ups, quotations, client approvals, site visits, calendar, tasks and documents, set up for interiors and architecture from day one.">
        <nav className="site-chips" aria-label="On this page">
          {features.map((f) => (
            <a key={f.key} href={`#${f.key}`} className="site-chip">{f.label}</a>
          ))}
          <a href="#approvals" className="site-chip">Client approvals</a>
        </nav>
      </PageHeader>
      {features.map((f, i) => {
        const at = features.findIndex((x) => x.key === 'quotes');
        return (
          <Fragment key={f.key}>
            <FeatureRow feature={f} index={i > at ? i + 1 : i} />
            {i === at && <ApprovalSection alt={(at + 1) % 2 === 0} />}
          </Fragment>
        );
      })}
      <section className="site-section">
        <div className="site-container site-tour">
          <div className="site-tour-text">
            <h2 className="site-h2">Watch the tour</h2>
            <p className="site-body-lg">80 seconds, recorded from the real app, with captions.</p>
            <Link to="/demo" className="site-text-link">Or book a live demo with your own projects</Link>
          </div>
          <TourVideo />
        </div>
      </section>
      <section id="roadmap" className="site-section site-section-alt">
        <div className="site-container site-narrow">
          <h2 className="site-h2">What we are building next</h2>
          <p className="site-body-lg">These are not available yet. Customers on any plan get them as they ship, at no extra cost.</p>
          <ol className="site-roadmap-list">
            {roadmap.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
          <p className="site-fine">Want something sooner? <Link to="/contact">Tell us</Link>. We build in the order our studios ask.</p>
        </div>
      </section>
      <CtaBand title={`${site.startTrial} today`} />
    </>
  );
}
