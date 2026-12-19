import CrossIcon from '@atlaskit/icon/core/cross';
import MenuIcon from '@atlaskit/icon/core/menu';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Logo } from '../components/Logo';
import { useSession } from '../session/SessionProvider';
import { site } from './content';

export function SiteLayout() {
  const { status } = useSession();
  const { pathname } = useLocation();
  // The menu belongs to the page it was opened on, so it closes on navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const signedIn = status === 'ready' || status === 'no-workspace';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const links = (
    <>
      <NavLink to="/features" className="site-link">{site.nav.features}</NavLink>
      <NavLink to="/pricing" className="site-link">{site.nav.pricing}</NavLink>
      <NavLink to="/demo" className="site-link">{site.nav.demo}</NavLink>
    </>
  );
  const actions = signedIn ? (
    <Link to="/app" className="site-btn site-btn-primary">{site.openApp}</Link>
  ) : (
    <>
      <Link to="/login" className="site-link">{site.logIn}</Link>
      <Link to="/signup" className="site-btn site-btn-primary">{site.startTrial}</Link>
    </>
  );

  return (
    <div className="site">
      <header className="site-header">
        <div className="site-container site-header-row">
          <Link to="/" className="site-logo" aria-label="ArchCRM home">
            <Logo />
          </Link>
          <nav className="site-nav" aria-label="Main">{links}</nav>
          <div className="site-actions">{actions}</div>
          <button
            type="button"
            className="site-menu-button"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpenOn(open ? null : pathname)}
          >
            {open ? <CrossIcon label="" color="currentColor" /> : <MenuIcon label="" color="currentColor" />}
          </button>
        </div>
        {open && (
          <div id="site-menu" className="site-menu">
            <nav className="site-menu-links" aria-label="Main">{links}</nav>
            <div className="site-menu-actions">{actions}</div>
          </div>
        )}
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="site-container site-footer-grid">
          <div className="site-footer-about">
            <Logo />
            <p>{site.footerAbout}</p>
          </div>
          <div className="site-footer-col">
            <span className="site-footer-title">Product</span>
            <Link to="/features">{site.nav.features}</Link>
            <Link to="/pricing">{site.nav.pricing}</Link>
          </div>
          <div className="site-footer-col">
            <span className="site-footer-title">Get started</span>
            <Link to="/signup">{site.startTrial}</Link>
            <Link to="/demo">{site.requestDemo}</Link>
            <Link to="/login">{site.logIn}</Link>
          </div>
        </div>
        <div className="site-container site-footer-bottom">
          <span>{`© ${new Date().getFullYear()} ArchCRM`}</span>
        </div>
      </footer>
    </div>
  );
}
