import Heading from '@atlaskit/heading';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '../../components/Logo';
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
        <Link to="/" className="auth-brand" aria-label={`${labels.appName} home`}>
          <Logo />
        </Link>
        <Heading size="large" as="h1">{title}</Heading>
        {intro && <p className="auth-intro">{intro}</p>}
        {children}
        {footer && <div className="auth-footer">{footer}</div>}
      </main>
    </div>
  );
}
