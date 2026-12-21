import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import { Link } from 'react-router';
import { home, modules, site } from './content';
import { ScreenCard, UiCard } from './home-media';
import { usePageMeta } from './meta';
import { CallBand, PageHeader } from './sections';

/**
 * Product page, laid out like HubSpot's Sales Hub page: a module nav, then a block per module with what it is
 * for, the named features it has today, the real screen and a trial button (docs/research/site-pages.md).
 */
export function FeaturesPage() {
  usePageMeta(site.nav.product, home.productLead, '/features');
  return (
    <>
      <PageHeader title={home.productTitle} lead={home.productLead}>
        <div className="site-cta-row">
          <Link to="/signup" className="site-btn site-btn-primary site-btn-lg">{site.startTrial}</Link>
          <Link to="/demo" className="site-btn site-btn-lg">{site.requestDemo}</Link>
        </div>
        <nav className="site-chips" aria-label="Modules on this page">
          {modules.map((m) => (
            <a key={m.key} href={`#${m.key}`} className="site-chip">{m.name}</a>
          ))}
        </nav>
      </PageHeader>
      {modules.map((m, i) => (
        <section key={m.key} id={m.key} className={i % 2 === 0 ? 'home-chapter home-ground-surface' : 'home-chapter'}>
          <div className="site-container">
            <div className="product-block">
              <div className="product-intro">
                <h2 className="home-h2">{m.name}</h2>
                <p className="home-lede">{m.summary}</p>
                <Link to="/signup" className="site-btn site-btn-primary">{site.startTrial}</Link>
              </div>
              <div className="product-shot">
                {m.shot.screen ? <ScreenCard name={m.shot.screen} /> : m.shot.crop && <UiCard name={m.shot.crop} />}
              </div>
            </div>
            <ul className="product-features">
              {m.features.map((f) => (
                <li key={f.title}>
                  <CheckMarkIcon label="" color="currentColor" />
                  <div>
                    <h3>{f.title}</h3>
                    <p>{f.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
      <CallBand />
    </>
  );
}
