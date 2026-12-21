import Heading from '@atlaskit/heading';
import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '../../components/Logo';
import { labels } from '../../labels';

const a = labels.auth;

export function AuthLayout({ title, intro, children, footer }: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  // Each auth page has its own tab title, not the homepage's.
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | ${labels.appName}`;
    return () => {
      document.title = previous;
    };
  }, [title]);
  return (
    <div className="auth">
      <aside className="auth-aside">
        <Link to="/" className="auth-aside-logo" aria-label={`${labels.appName} home`}>
          <Logo />
        </Link>
        <div className="auth-aside-body">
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
        <p className="auth-aside-foot">{a.asideFoot}</p>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <Heading size="large" as="h1">{title}</Heading>
          {intro && <p className="auth-intro">{intro}</p>}
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
