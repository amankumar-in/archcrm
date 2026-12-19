import { DemoForm } from './forms';
import { site } from './content';

export function DemoPage() {
  return (
    <section className="site-section">
      <div className="site-container site-split">
        <div className="site-split-text">
          <p className="site-eyebrow">{site.nav.demo}</p>
          <h1 className="site-display">{site.demoTitle}</h1>
          <p className="site-lead">{site.demoBody}</p>
        </div>
        <DemoForm />
      </div>
    </section>
  );
}
