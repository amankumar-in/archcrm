import Heading from '@atlaskit/heading';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../lib/api';
import { labels } from '../labels';

export function PageHeader({
  title,
  description,
  actions,
  crumbs,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Breadcrumb trail above the title, as in the approved design ("Sales / Leads"). */
  crumbs?: Array<{ label: string; to?: string }>;
}) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {crumbs && crumbs.length > 0 && (
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={`${c.label}-${i}`} className="crumb">
                {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}
              </span>
            ))}
          </nav>
        )}
        <Heading size="medium" as="h1">
          {title}
        </Heading>
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Loading({ label = labels.common.loading }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <Spinner size="large" label={label} />
    </div>
  );
}

/** Error box that lists each field problem and scrolls itself into view (so it is never off-screen on a phone). */
export function ErrorNotice({ error }: { error: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [error]);
  if (!error) return null;
  const fields = error instanceof ApiError ? error.fields : [];
  const message = fields.length > 1 ? labels.common.fixFields : error instanceof Error ? error.message : labels.common.errorGeneric;
  return (
    <div ref={ref} className="error-notice">
      <SectionMessage appearance="error">
        <p>{message}</p>
        {fields.length > 1 && (
          <ul className="plain-list">
            {fields.map((f) => (
              <li key={f.path + f.message}>{f.message}</li>
            ))}
          </ul>
        )}
      </SectionMessage>
    </div>
  );
}

export function Panel({ title, children, actions, className }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={className ? `panel ${className}` : 'panel'}>
      {(title || actions) && (
        <div className="panel-head">
          {title && (
            <Heading size="small" as="h2">
              {title}
            </Heading>
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
