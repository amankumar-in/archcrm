import { site } from './content';
import { DemoForm } from './forms';
import { usePageMeta } from './meta';

export function DemoPage() {
  usePageMeta(site.requestDemo, site.heroBody, '/demo');
  return (
    <section className="site-section">
      <div className="site-container site-split">
        <div className="site-split-text">
          <h1 className="site-display site-display-page">{site.requestDemo}</h1>
        </div>
        <DemoForm />
      </div>
    </section>
  );
}
