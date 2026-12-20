import Button from '@atlaskit/button/new';
import Heading from '@atlaskit/heading';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { moduleFor } from '../shell/nav';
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
  const mod = moduleFor(useLocation().pathname);
  const Icon = mod?.icon;
  return (
    <header className="page-header">
      {Icon && (
        <span className={`page-icon tone-${mod.tone ?? 'blue'}`} aria-hidden>
          <Icon label="" color="currentColor" />
        </span>
      )}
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

/**
 * A design-system confirmation instead of the browser's confirm box.
 * const [confirm, dialog] = useConfirm(); … if (await confirm({ title, body, action })) …; render {dialog}.
 */
export function useConfirm(): [(o: { title: string; body?: string; action: string; danger?: boolean }) => Promise<boolean>, ReactNode] {
  const [state, setState] = useState<{ title: string; body?: string; action: string; danger?: boolean; resolve: (ok: boolean) => void } | null>(null);
  const confirm = (o: { title: string; body?: string; action: string; danger?: boolean }) => new Promise<boolean>((resolve) => setState({ ...o, resolve }));
  const close = (ok: boolean) => {
    state?.resolve(ok);
    setState(null);
  };
  const dialog = state ? (
    <ModalDialog onClose={() => close(false)} width="small">
      <ModalHeader>
        <ModalTitle appearance={state.danger === false ? undefined : 'danger'}>{state.title}</ModalTitle>
      </ModalHeader>
      {state.body && (
        <ModalBody>
          <p>{state.body}</p>
        </ModalBody>
      )}
      <ModalFooter>
        <Button appearance="subtle" onClick={() => close(false)}>
          {labels.common.cancel}
        </Button>
        <Button appearance={state.danger === false ? 'primary' : 'danger'} onClick={() => close(true)}>
          {state.action}
        </Button>
      </ModalFooter>
    </ModalDialog>
  ) : null;
  return [confirm, dialog];
}
