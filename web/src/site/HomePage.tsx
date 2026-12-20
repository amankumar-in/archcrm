import { Link } from 'react-router';
import { home, homeFaq, homeSections, leadSources, modules, pricing, site, whatsappNote } from './content';
import { HomePhoto, ProductTour, Reveal, UiCard } from './home-media';
import { usePageMeta } from './meta';
import { PlanCards } from './plans';
import { CallBand, Faq } from './sections';

/**
 * The homepage follows one project: the room it ends in, the office (a tour of the real app), the site visit,
 * the client's yes, the work on site, where leads come from, and plans. Every picture is the real product,
 * cropped to the part that matters and shown at a readable size, or a real photograph of the work.
 */
export function HomePage() {
  usePageMeta(site.heroTitle, site.heroBody, '/');
  const visit = homeSections[2]!;
  const reports = modules[5]!;
  return (
    <>
      <section className="home-hero">
        <HomePhoto name="room" widths={[1280, 1920, 2800]} sizes="100vw" className="home-hero-photo" eager />
        <div className="home-hero-wash" aria-hidden="true" />
        <div className="site-container home-hero-inner">
          <div className="home-hero-text">
            <h1 className="home-hero-title">{site.heroTitle}</h1>
            <p className="home-hero-lead">{site.heroBody}</p>
            <div className="site-cta-row">
              <Link to="/signup" className="site-btn site-btn-primary site-btn-lg">{site.startTrial}</Link>
              <Link to="/demo" className="site-btn site-btn-lg home-btn-on-photo">{site.requestDemo}</Link>
            </div>
          </div>
          <UiCard name="heroDeals" className="home-hero-ui" eager />
        </div>
      </section>

      <section className="home-chapter" id="tour">
        <div className="site-container">
          <Reveal>
            <h2 className="home-h2">{home.tourTitle}</h2>
          </Reveal>
          <ProductTour />
        </div>
      </section>

      <section className="home-chapter home-ground-surface" id="site">
        <div className="site-container home-split">
          <Reveal className="home-split-media home-visit-media">
            <HomePhoto name="measure" widths={[800, 1400]} sizes="(width >= 56rem) 34rem, 100vw" className="home-visit-photo" />
            <UiCard name="visitRooms" className="home-visit-ui" />
          </Reveal>
          <Reveal className="home-split-text">
            <h2 className="home-h2">{visit.title}</h2>
            <p className="home-lede">{home.visitBody}</p>
          </Reveal>
        </div>
      </section>

      <section className="home-chapter" id="approvals">
        <div className="site-container home-split home-split-flip">
          <Reveal className="home-split-text">
            <h2 className="home-h2">{home.approvalTitle}</h2>
            <p className="home-lede">{home.approvalBody}</p>
          </Reveal>
          <Reveal className="home-split-media home-approval-media">
            <UiCard name="clientDrawing" className="home-approval-drawing" />
            <UiCard name="clientQuote" className="home-approval-quote" />
          </Reveal>
        </div>
      </section>

      <section className="home-chapter home-ground-surface" id="work">
        <div className="site-container">
          <Reveal>
            <h2 className="home-h2">{reports.lines[1]}</h2>
            <p className="home-lede">{reports.lines[2]}</p>
          </Reveal>
          <ul className="home-bento">
            <li className="home-bento-main">
              <HomePhoto name="siteTeam" widths={[800, 1600, 2400]} sizes="(width >= 48rem) 50vw, 100vw" className="home-bento-photo" />
              <UiCard name="report" className="home-bento-ui" />
            </li>
            <li>
              <HomePhoto name="sanding" widths={[800, 1400]} sizes="(width >= 48rem) 25vw, 50vw" className="home-bento-photo" />
            </li>
            <li>
              <HomePhoto name="drawings" widths={[800, 1600]} sizes="(width >= 48rem) 25vw, 50vw" className="home-bento-photo" />
            </li>
            <li className="home-bento-wide">
              <HomePhoto name="carpenter" widths={[800, 1400]} sizes="(width >= 48rem) 50vw, 100vw" className="home-bento-photo home-bento-photo-top" />
            </li>
          </ul>
        </div>
      </section>

      <section className="home-chapter" id="lead-sources">
        <div className="site-container">
          <Reveal>
            <h2 className="home-h2 home-h2-wide">{home.sourcesTitle}</h2>
          </Reveal>
          <ul className="home-sources">
            {leadSources.map((g) => (
              <li key={g.group} className="home-source">
                <h3 className="home-source-group">{g.group}</h3>
                <ul className="home-source-names">
                  {g.names.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
                <p className="home-source-how">{g.how}</p>
              </li>
            ))}
          </ul>
          <p className="home-sources-note">{whatsappNote}</p>
        </div>
      </section>

      <section className="home-chapter home-ground-surface" id="pricing">
        <div className="site-container">
          <div className="home-head">
            <h2 className="home-h2">{pricing.title}</h2>
            <Link to="/pricing" className="site-text-link home-head-link">{pricing.intro}</Link>
          </div>
          <PlanCards />
        </div>
      </section>

      <section className="home-chapter" id="faq">
        <div className="site-container home-faq">
          <h2 className="home-h2">{home.faqTitle}</h2>
          <Faq items={homeFaq} />
        </div>
      </section>

      <CallBand />
    </>
  );
}
