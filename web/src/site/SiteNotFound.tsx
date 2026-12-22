import { SITE_HOST } from '../config';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { modules, site } from './content';
import { usePageMeta } from './meta';

/** The public 404: its own tab title, noindex, and the places a visitor most likely wanted. */
export function SiteNotFound() {
  const { pathname } = useLocation();
  usePageMeta('Page not found', `This page does not exist on ${SITE_HOST}.`, pathname);
  useEffect(() => {
    const tag = document.createElement('meta');
    tag.name = 'robots';
    tag.content = 'noindex';
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);
  return (
    <section className="site-section">
      <div className="site-container notfound">
        <p className="notfound-code">404</p>
        <h1 className="site-display site-display-page">Page not found</h1>
        <p className="site-lead">The link may be wrong, or the page may have moved.</p>
        <div className="site-cta-row">
          <Link to="/" className="site-btn site-btn-primary site-btn-lg">Go to the homepage</Link>
          <Link to="/contact" className="site-btn site-btn-lg">{site.contactUs}</Link>
        </div>
        <h2 className="demo-sub">Popular pages</h2>
        <ul className="notfound-links">
          <li><Link to="/features">All features</Link></li>
          <li><Link to="/pricing">{site.nav.pricing}</Link></li>
          <li><Link to="/demo">{site.requestDemo}</Link></li>
          {modules.slice(0, 5).map((m) => (
            <li key={m.key}><Link to={`/features#${m.key}`}>{m.name}</Link></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
