import { modules, site } from './content';
import { BrowserShot } from './media';
import { usePageMeta } from './meta';
import { CtaBand, PageHeader } from './sections';

export function FeaturesPage() {
  usePageMeta(site.nav.product, site.heroBody, '/features');
  return (
    <>
      <PageHeader title={site.heroTitle} lead={site.heroBody}>
        <nav className="site-chips" aria-label="On this page">
          {modules.map((m) => (
            <a key={m.key} href={`#${m.key}`} className="site-chip">{m.name}</a>
          ))}
        </nav>
      </PageHeader>
      {modules.map((m, i) => (
        <section key={m.key} id={m.key} className={i % 2 === 0 ? 'site-section site-section-alt' : 'site-section'}>
          <div className={m.screen ? 'site-container site-feature' : 'site-container site-narrow'}>
            <div className="site-feature-text">
              <h2 className="site-h2">{m.name}</h2>
              {m.lines.map((l) => (
                <p key={l} className="site-body-lg">{l}</p>
              ))}
            </div>
            {m.screen && (
              <div className="site-feature-media">
                <BrowserShot name={m.screen} className="site-feature-browser" narrow={m.narrow} />
              </div>
            )}
          </div>
        </section>
      ))}
      <CtaBand />
    </>
  );
}
