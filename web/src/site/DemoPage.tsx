import { usePageMeta } from './meta';
import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import { DemoForm } from './forms';
import { Photo } from './media';

const expect = ['A 30-minute video call at a time that suits you', 'ArchCRM shown with projects like yours', 'Help moving your leads from Excel or another CRM'];

export function DemoPage() {
  usePageMeta('Book a demo', 'See ArchCRM with projects like yours on a 30-minute call. Leave your details and we will call you to fix a time.', '/demo');
  return (
    <section className="site-section">
      <div className="site-container site-split">
        <div className="site-split-text">
          <h1 className="site-display site-display-page">See ArchCRM with your kind of projects</h1>
          <p className="site-lead">Leave your details and we will call you to fix a time.</p>
          <ul className="site-checks">
            {expect.map((t) => (
              <li key={t}>
                <CheckMarkIcon label="" color="currentColor" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <Photo name="designerCalls" className="site-split-photo" sizes="(width >= 64rem) 40vw, 100vw" />
        </div>
        <DemoForm />
      </div>
    </section>
  );
}
