import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import Lozenge from '@atlaskit/lozenge';
import { Link } from 'react-router';
import { features, site } from './content';

export function FeaturesPage() {
  return (
    <>
      <section className="site-hero site-hero-center">
        <div className="site-container">
          <p className="site-eyebrow">{site.nav.features}</p>
          <h1 className="site-display">Everything a design firm needs, from enquiry to handover</h1>
          <p className="site-lead">ArchCRM is being built module by module. What is ready today is marked below.</p>
        </div>
      </section>
      <section className="site-section">
        <div className="site-container site-feature-list">
          {features.map((f) => (
            <article key={f.title} className="site-feature-row">
              <div className="site-feature-row-head">
                <h2 className="site-h3">{f.title}</h2>
                <Lozenge appearance={f.available ? 'success' : 'default'}>{f.available ? site.available : site.comingSoon}</Lozenge>
              </div>
              <p>{f.body}</p>
              <ul className="site-checks">
                {f.points.map((p) => (
                  <li key={p}>
                    <CheckMarkIcon label="" color="currentColor" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <div className="site-container site-cta-band">
          <Link to="/signup" className="site-btn site-btn-primary site-btn-lg">{site.startTrial}</Link>
          <Link to="/demo" className="site-btn site-btn-lg">{site.requestDemo}</Link>
        </div>
      </section>
    </>
  );
}
