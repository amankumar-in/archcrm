import { Link } from 'react-router';
import { features, homeFaq, inr, journey, plans, proofPoints, roadmap, site } from './content';
import { BrowserShot, PhoneShot, Photo, TourVideo } from './media';
import { CtaBand, FeatureRow } from './sections';

const audiences = [
  { photo: 'livingKochi' as const, title: 'Interior designers', body: 'Full home interiors, modular kitchens and wardrobes. Track every enquiry from the first call to the booking advance.' },
  { photo: 'siteTeam' as const, title: 'Architects', body: 'New houses, villas and offices. Keep site visits, measurements and client follow-ups in one place.' },
  { photo: 'diningKitchen' as const, title: 'Design and build firms', body: 'Sales, design and site teams on the same records, each seeing only what their role allows.' },
];

export function HomePage() {
  return (
    <>
      <section className="site-hero">
        <div className="site-container site-hero-text">
          <h1 className="site-display">{site.heroTitle}</h1>
          <p className="site-lead">{site.heroBody}</p>
          <div className="site-cta-row">
            <Link to="/signup" className="site-btn site-btn-primary site-btn-lg">{site.startTrial}</Link>
            <Link to="/demo" className="site-btn site-btn-lg">{site.bookDemo}</Link>
          </div>
          <p className="site-fine">{site.trialNote}</p>
        </div>
        <div className="site-container site-hero-media">
          <BrowserShot name="home" className="site-hero-browser" eager />
          <PhoneShot name="leads" className="site-hero-phone" eager />
        </div>
      </section>

      <section className="site-proof" aria-label="Why ArchCRM">
        <ul className="site-container site-proof-grid">
          {proofPoints.map((p) => (
            <li key={p.title}>
              <strong>{p.title}</strong>
              <span>{p.body}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="site-section">
        <div className="site-container">
          <h2 className="site-h2 site-measure">From the first call to the day you hand over the keys</h2>
          <ol className="site-journey">
            {journey.map((j, i) => (
              <li key={j.title}>
                <Photo name={j.photo} className="site-journey-photo" sizes="(width >= 64rem) 33vw, 100vw" />
                <h3 className="site-h3">{`${i + 1}. ${j.title}`}</h3>
                <p>{j.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {features.slice(0, 5).map((f, i) => (
        <FeatureRow key={f.key} feature={f} index={i} />
      ))}

      <section className="site-section">
        <div className="site-container site-tour">
          <div className="site-tour-text">
            <h2 className="site-h2">See ArchCRM in 2 minutes</h2>
            <p className="site-body-lg">A narrated tour of the real app: the home screen, leads, calls, the pipeline, site visits, tasks and the phone view.</p>
          </div>
          <TourVideo />
        </div>
      </section>

      <section className="site-section site-section-alt">
        <div className="site-container">
          <h2 className="site-h2 site-measure">Made for the way design firms in India work</h2>
          <div className="site-audiences">
            {audiences.map((a) => (
              <article key={a.title} className="site-audience">
                <Photo name={a.photo} className="site-audience-photo" sizes="(width >= 64rem) 33vw, 100vw" />
                <h3 className="site-h3">{a.title}</h3>
                <p>{a.body}</p>
              </article>
            ))}
          </div>
          <p className="site-roadmap">
            <strong>Coming next</strong>
            {roadmap.map((r) => (
              <span key={r}>{r}</span>
            ))}
          </p>
        </div>
      </section>

      <section className="site-section">
        <div className="site-container">
          <div className="site-section-head">
            <h2 className="site-h2">Priced per user, billed in rupees</h2>
            <Link to="/pricing" className="site-text-link">Compare plans</Link>
          </div>
          <div className="site-price-teaser">
            {plans.map((p) => (
              <Link key={p.key} to={`/pricing#${p.key}`} className={p.highlight ? 'site-price-mini is-highlight' : 'site-price-mini'}>
                <span className="site-h3">{p.name}</span>
                <span className="site-price-number">{inr(p.yearly)}</span>
                <span className="site-price-unit">per user / month, billed yearly</span>
                <span className="site-price-desc">{p.description}</span>
              </Link>
            ))}
          </div>
          <p className="site-fine">Prices are before 18% GST. Monthly billing is also available.</p>
        </div>
      </section>

      <section className="site-section site-section-alt">
        <div className="site-container site-narrow">
          <h2 className="site-h2">Questions studios ask</h2>
          <div className="site-faq">
            {homeFaq.map((f) => (
              <details key={f.q} className="site-faq-item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
