import { home, modules, site } from './content';
import { ScreenCard, UiCard } from './home-media';
import { usePageMeta } from './meta';
import { CallBand, PageHeader } from './sections';

/** Product page: each module with its approved lines and a readable crop of the real screen. */
export function FeaturesPage() {
  usePageMeta(site.nav.product, home.productLead, '/features');
  return (
    <>
      <PageHeader title={home.productTitle} lead={home.productLead}>
        <nav className="site-chips" aria-label="On this page">
          {modules.map((m) => (
            <a key={m.key} href={`#${m.key}`} className="site-chip">{m.name}</a>
          ))}
        </nav>
      </PageHeader>
      {modules.map((m, i) => (
        <section key={m.key} id={m.key} className={i % 2 === 0 ? 'home-chapter home-ground-surface' : 'home-chapter'}>
          <div className="site-container home-split home-feature">
            <div className="home-split-text">
              <h2 className="home-h2">{m.name}</h2>
              {m.lines.map((l) => (
                <p key={l} className="home-lede">{l}</p>
              ))}
            </div>
            <div className="home-split-media">
              {m.shot.screen ? <ScreenCard name={m.shot.screen} /> : m.shot.crop && <UiCard name={m.shot.crop} />}
            </div>
          </div>
        </section>
      ))}
      <CallBand />
    </>
  );
}
