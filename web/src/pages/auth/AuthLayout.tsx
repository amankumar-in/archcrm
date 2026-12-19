import Heading from '@atlaskit/heading';
import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo, LogoMark } from '../../components/Logo';
import { labels } from '../../labels';

const a = labels.auth;

export function AuthLayout({ title, intro, children, footer }: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="auth">
      <aside className="auth-aside" aria-label={labels.appName}>
        <Link to="/" className="auth-aside-logo" aria-label={`${labels.appName} home`}>
          <Logo />
        </Link>
        <div className="auth-aside-body">
          <LogoMark className="auth-aside-mark" />
          <p className="auth-aside-title">{a.asideTitle}</p>
          <ul className="auth-aside-points">
            {a.asidePoints.map((p) => (
              <li key={p}>
                <CheckMarkIcon label="" color="currentColor" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <Link to="/" className="auth-brand" aria-label={`${labels.appName} home`}>
            <Logo />
          </Link>
          <Heading size="large" as="h1">{title}</Heading>
          {intro && <p className="auth-intro">{intro}</p>}
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
