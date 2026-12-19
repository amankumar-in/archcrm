import { Link } from 'react-router';
import { features, roadmap, site } from './content';
import { TourVideo } from './media';
import { CtaBand, FeatureRow, PageHeader } from './sections';

export function FeaturesPage() {
  return (
    <>
      <PageHeader title="Everything your studio needs to win and run projects" lead="Leads, follow-ups, pipeline, site visits, tasks and team roles, set up for interiors and architecture from day one.">
        <nav className="site-chips" aria-label="On this page">
          {features.map((f) => (
            <a key={f.key} href={`#${f.key}`} className="site-chip">{f.label}</a>
          ))}
        </nav>
      </PageHeader>
      {features.map((f, i) => (
        <FeatureRow key={f.key} feature={f} index={i} />
      ))}
      <section className="site-section">
        <div className="site-container site-tour">
          <div className="site-tour-text">
            <h2 className="site-h2">Watch the tour</h2>
            <p className="site-body-lg">Two minutes, recorded from the real app, with captions.</p>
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
