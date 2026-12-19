import { usePageMeta } from './meta';
import ArrowRightIcon from '@atlaskit/icon/core/arrow-right';
import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import { Fragment } from 'react';
import { Link } from 'react-router';
import { features, homeFaq, inr, journey, plans, planValue, proofPoints, roadmap, site } from './content';
import { BrowserShot, PhoneShot, Photo, TourVideo } from './media';
import { ApprovalSection, CtaBand, Faq, FeatureRow } from './sections';


export function HomePage() {
  usePageMeta('ArchCRM: CRM for interior designers and architects', 'Leads, follow-ups, room-wise quotations with GST, client approvals on WhatsApp, site visits and calendar, made for design studios in India.', '/');
  const homeFeatures = features.filter((f) => f.onHome);
  const more = features.filter((f) => !f.onHome);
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
          <BrowserShot name="hero" className="site-hero-browser" eager />
          <PhoneShot name="home" className="site-hero-phone" eager />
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

      {homeFeatures.map((f, i) => {
        // Client approvals sit right after quotations, so the rows after it shift by one.
        const at = homeFeatures.findIndex((x) => x.key === 'quotes');
        const index = i > at ? i + 1 : i;
        return (
          <Fragment key={f.key}>
            <FeatureRow feature={f} index={index} />
            {i === at && <ApprovalSection alt={(at + 1) % 2 === 0} />}
          </Fragment>
        );
      })}

      <section className="site-section">
        <div className="site-container">
          <h2 className="site-h2">Also in ArchCRM</h2>
          <div className="site-more-grid">
            {more.map((f) => (
              <Link key={f.key} to={`/features#${f.key}`} className="site-more-card">
                <span className="site-h3">{f.label}</span>
                <span className="site-more-body">{f.body}</span>
                <span className="site-more-link">
                  See how it works <ArrowRightIcon label="" color="currentColor" size="small" />
                </span>
              </Link>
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

      <section className="site-section site-section-alt">
        <div className="site-container site-tour">
          <div className="site-tour-text">
            <h2 className="site-h2">See ArchCRM in 80 seconds</h2>
            <p className="site-body-lg">A narrated tour of the real app: the home screen, leads, calls, the pipeline, site visits, tasks and the phone view.</p>
          </div>
          <TourVideo />
        </div>
      </section>

      <section className="site-section site-section-alt">
        <div className="site-container">
          <div className="site-section-head">
            <h2 className="site-h2">Priced per user, billed in rupees</h2>
            <Link to="/pricing" className="site-text-link">Compare plans</Link>
          </div>
          <div className="site-price-teaser">
            {plans.map((p) => (
              <Link key={p.key} to={`/pricing#${p.key}`} className={p.highlight ? 'site-price-mini is-highlight' : 'site-price-mini'}>
                {p.tag && <span className="site-price-tag">{p.tag}</span>}
                <span className="site-h3">{p.name}</span>
                <span className="site-price-number">{inr(p.yearly)}</span>
                <span className="site-price-unit">per user / month, billed yearly</span>
                <span className="site-price-desc">{p.description}</span>
                <span className="site-checks">
                  {p.items.map((i) => (
                    <span key={i} className="site-check-line">
                      <CheckMarkIcon label="" color="currentColor" size="small" />
                      <span>{i}</span>
                    </span>
                  ))}
                </span>
              </Link>
            ))}
          </div>
          <p className="site-body-lg">{planValue}</p>
          <p className="site-fine">Prices are before 18% GST. Monthly billing is also available.</p>
        </div>
      </section>

      <section className="site-section">
        <div className="site-container site-narrow">
          <h2 className="site-h2">Questions studios ask</h2>
          <Faq items={homeFaq} />
        </div>
      </section>

      <CtaBand />
    </>
  );
}
