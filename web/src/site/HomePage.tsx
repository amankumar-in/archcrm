import { Link } from 'react-router';
import { homeSections, inr, plans, pricing, site } from './content';
import { BrowserShot, PhoneShot, TourVideo } from './media';
import { usePageMeta } from './meta';
import { CtaBand } from './sections';

export function HomePage() {
  usePageMeta(site.heroTitle, site.heroBody, '/');
  return (
    <>
      <section className="site-hero">
        <div className="site-container site-hero-text">
          <h1 className="site-display">{site.heroTitle}</h1>
          <p className="site-lead">{site.heroBody}</p>
          <div className="site-cta-row">
            <Link to="/signup" className="site-btn site-btn-primary site-btn-lg">{site.startTrial}</Link>
            <Link to="/demo" className="site-btn site-btn-lg">{site.requestDemo}</Link>
          </div>
        </div>
        <div className="site-container site-hero-media">
          <BrowserShot name="hero" className="site-hero-browser" eager />
          <PhoneShot name="home" className="site-hero-phone" eager />
        </div>
      </section>

      {homeSections.map((s, i) => (
        <section key={s.key} id={s.key} className={i % 2 === 0 ? 'site-section site-section-alt' : 'site-section'}>
          <div className={i % 2 === 0 ? 'site-container site-feature' : 'site-container site-feature site-feature-flip'}>
            <div className="site-feature-text">
              <h2 className="site-h2 site-h2-line">{s.title}</h2>
              {s.body && <p className="site-body-lg">{s.body}</p>}
            </div>
            {s.phones ? (
              <div className="site-approval-phones">
                {s.phones.map((ph) => (
                  <PhoneShot key={ph} name={ph} className="site-approval-phone" />
                ))}
              </div>
            ) : (
              s.screen && (
                <div className="site-feature-media">
                  <BrowserShot name={s.screen} className="site-feature-browser" narrow={s.narrow} />
                </div>
              )
            )}
          </div>
        </section>
      ))}

      <section className="site-section">
        <div className="site-container site-tour">
          <TourVideo />
        </div>
      </section>

      <section className="site-section site-section-alt">
        <div className="site-container">
          <div className="site-section-head">
            <h2 className="site-h2">{pricing.title}</h2>
            <Link to="/pricing" className="site-text-link">{pricing.intro}</Link>
          </div>
          <div className="site-price-teaser">
            {plans.map((p) => (
              <Link key={p.key} to={`/pricing#${p.key}`} className="site-price-mini">
                <span className="site-h3">{p.name}</span>
                <span className="site-price-number">{inr(p.yearly)}</span>
                <span className="site-price-unit">{pricing.priceUnit}</span>
                <span className="site-price-desc">{p.line}</span>
              </Link>
            ))}
          </div>
          <p className="site-fine">{pricing.tax}</p>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
