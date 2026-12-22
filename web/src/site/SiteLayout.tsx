import CrossIcon from '@atlaskit/icon/core/cross';
import MenuIcon from '@atlaskit/icon/core/menu';
import { useSetColorMode } from '@atlaskit/app-provider';
import { useEffect, useState } from 'react';
import { storedColorMode } from '../theme/color-mode';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Logo } from '../components/Logo';
import { company, modules, organizationJsonLd, site, whatsappLink } from './content';

export function SiteLayout() {
  const { pathname, hash } = useLocation();
  // The menu belongs to the page it was opened on, so it closes on navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const wa = whatsappLink();
  // The marketing site is designed for light only (third-party logos are dark ink); the app keeps the person's choice.
  const setColorMode = useSetColorMode();
  useEffect(() => {
    setColorMode('light');
    return () => setColorMode(storedColorMode());
  }, [setColorMode]);

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  const links = (
    <>
      <NavLink to="/features" className="site-link">{site.nav.product}</NavLink>
      <NavLink to="/solutions" className="site-link">{site.nav.solutions}</NavLink>
      <NavLink to="/pricing" className="site-link">{site.nav.pricing}</NavLink>
      <NavLink to="/contact" className="site-link">{site.nav.contact}</NavLink>
    </>
  );
  // Visitors always see Log in and Start free trial, as HubSpot and Atlassian show them. Someone already
  // signed in who presses Log in goes straight into the app (the sign-in page sends them there).
  const actions = (
    <>
      <Link to="/login" className="site-link">{site.logIn}</Link>
      <Link to="/signup" className="site-btn site-btn-primary">{site.startTrial}</Link>
    </>
  );

  return (
    <div className="site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: organizationJsonLd() }} />
      <a className="site-skip" href="#main">Skip to content</a>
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
            <div className="site-menu-actions">
              {actions}
              <Link to="/demo" className="site-btn">{site.requestDemo}</Link>
              {wa && (
                <a href={wa} target="_blank" rel="noreferrer" className="site-btn">WhatsApp {company.whatsapp}</a>
              )}
            </div>
          </div>
        )}
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="site-container site-footer-grid">
          <div className="site-footer-about">
            <Logo />
            <address className="site-footer-contact">
              {company.address ? <span>{company.address}</span> : company.city && <span>{company.city}, India</span>}
              {company.phone && <a href={`tel:${company.phone.replace(/\s/g, '')}`}>{company.phone}</a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer">WhatsApp {company.whatsapp}</a>}
              {company.email && <a href={`mailto:${company.email}`}>{company.email}</a>}
            </address>
          </div>
          <nav className="site-footer-col" aria-label="Product">
            <span className="site-footer-title">Product</span>
            {modules.map((m) => (
              <Link key={m.key} to={`/features#${m.key}`}>{m.name}</Link>
            ))}
            <Link to="/pricing">{site.nav.pricing}</Link>
            <Link to="/solutions">{site.nav.solutions}</Link>
            <Link to="/example-project">{site.nav.example}</Link>
            <Link to="/guides">{site.nav.guides}</Link>
          </nav>
          <nav className="site-footer-col" aria-label="Company">
            <span className="site-footer-title">Company</span>
            <Link to="/contact">{site.nav.contact}</Link>
            <Link to="/demo">{site.requestDemo}</Link>
            <Link to="/login">{site.logIn}</Link>
          </nav>
          <nav className="site-footer-col" aria-label="Legal">
            <span className="site-footer-title">Legal</span>
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms of service</Link>
          </nav>
        </div>
        <div className="site-container site-footer-bottom">
          <span>{`© ${new Date().getFullYear()} ${company.legalName ?? 'ArchCRM'}`}</span>
        </div>
      </footer>
      {wa && (
        <a className="site-whatsapp" href={wa} target="_blank" rel="noreferrer" aria-label="Chat with us on WhatsApp">
          <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
            <path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.6a10.6 10.6 0 0 1-5.4-1.5l-.4-.2-3.9 1 1-3.8-.2-.4A10.6 10.6 0 1 1 16 26.6zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.7 3.7 0 0 0-1.1 2.7 6.4 6.4 0 0 0 1.3 3.4 14.6 14.6 0 0 0 5.6 5c2.1.9 2.9 1 4 .8a3.4 3.4 0 0 0 2.2-1.6 2.8 2.8 0 0 0 .2-1.6c-.1-.1-.3-.2-.6-.4z" />
          </svg>
        </a>
      )}
    </div>
  );
}
