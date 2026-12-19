import Heading from '@atlaskit/heading';
import type { ReactNode } from 'react';
import { labels } from '../../labels';

export function AuthLayout({ title, intro, children, footer }: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="auth">
      <main className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">A</span>
          <span className="brand-name">{labels.appName}</span>
        </div>
        <Heading size="large" as="h1">{title}</Heading>
        {intro && <p className="auth-intro">{intro}</p>}
        {children}
        {footer && <div className="auth-footer">{footer}</div>}
      </main>
    </div>
  );
}
