import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useState, type ReactNode } from 'react';
import { labels } from '../labels';
import { api } from '../lib/api';
import { quoteNumber } from '../lib/quotations';
import { useFirstSteps, useNextStep, type Setup } from '../lib/setup';
import { useSession } from '../session/SessionProvider';
import { openCreate } from '../shell/GlobalCreate';
import Button, { LinkButton } from '../ui/Button';
import { CheckMarkIcon } from '../ui/icons';
import { UploadModal } from './documents/DocumentsPages';
import { useHomeLists } from './HomeWidgets';

const f = labels.home.first;

function Frame({ title, children }: { title: string; children: ReactNode }) {
  const client = useQueryClient();
  const hide = async () => {
    client.setQueryData<Setup>(['first-steps'], (s) => s && { ...s, hidden: true });
    await api('/api/setup/hide', { method: 'POST', quiet: true, json: {} });
  };
  return (
    <section className="card first" aria-labelledby="home-first">
      <div className="hstack">
        <h2 className="card-title fill" id="home-first">{title}</h2>
        <button type="button" className="lk lk-quiet" onClick={() => void hide()}>{f.hide}</button>
      </div>
      {children}
    </section>
  );
}

/**
 * How a lead becomes a quotation and then a project, for someone who has not taken one through yet. The step to take now
 * has the one blue button; each ticks itself once the work is there, and the card goes when the project is.
 */
function Path({ setup: s }: { setup: Setup }) {
  const { can, workspace } = useSession();
  const next = useNextStep();
  const updates = useHomeLists().data?.updates ?? [];
  const steps = [
    { ...f.lead, done: s.lead && { to: `/app/leads/${s.lead.id}`, name: s.lead.name } },
    { ...f.quotation, done: s.quotation?.sent ? { to: `/app/quotations/${s.quotation.id}`, name: quoteNumber(s.quotation.number, s.quotation.version) } : null },
    { ...f.project, done: s.projects[0] && { to: `/app/projects/${s.projects[0].id}`, name: s.projects[0].name } },
  ];
  const now = steps.findIndex((x) => !x.done);
  // The client's yes is already at the top of Home with its Start project.
  const above = s.quotation?.accepted && updates.some((u) => u.kind === 'accepted' && u.quotationId === s.quotation!.id);
  const also = can('settings.workspace')
    ? [!workspace?.logoKey && { to: '/app/settings/firm', label: f.logo }, !s.team && { to: '/app/settings/users', label: f.team }, !s.bank && { to: '/app/settings/firm#bank', label: f.bank }, !s.lead && { to: '/app/leads?import=1', label: f.import }].filter((x) => x !== false)
    : [];
  return (
    <Frame title={f.title}>
      <ol className="first-steps">
        {steps.map((x, i) => (
          <li key={x.name} className={x.done ? 'first-step is-done' : i === now ? 'first-step is-now' : 'first-step'}>
            <span className="first-mark" aria-hidden="true">{x.done ? <CheckMarkIcon label="" size="small" color="currentColor" /> : i + 1}</span>
            <span className="first-text">
              <span className="t-title">{x.name}</span>
              {x.done ? <Link className="lk" to={x.done.to}>{x.done.name}</Link> : <span className="t-detail">{x.about}</span>}
            </span>
            {i === now && next && !above && (
              <span className="first-act">
                {next.href ? <LinkButton appearance="primary" href={next.href}>{next.label}</LinkButton> : <Button appearance="primary" onClick={() => void next.run!()}>{next.label}</Button>}
              </span>
            )}
            {i === 2 && i !== now && !x.done && can('projects.create') && <span className="first-act"><LinkButton href="/app/projects/new">{f.running}</LinkButton></span>}
          </li>
        ))}
      </ol>
      {also.length > 0 && (
        <p className="first-also">
          <span className="t-detail">{f.also}</span>
          {also.map((x) => <Link key={x.to} className="lk" to={x.to}>{x.label}</Link>)}
        </p>
      )}
    </Frame>
  );
}

/** A colleague's first screen: the jobs they were given, or what their work starts with. Gone once they have done some. */
function Given({ setup: s }: { setup: Setup }) {
  const { can } = useSession();
  const [upload, setUpload] = useState<Setup['projects'][number] | null>(null);
  if (can('invoices.create')) {
    const jobs = s.projects.length > 0;
    return (
      <Frame title={f.title}>
        <ul className="first-steps">
          <li className="first-step is-now">
            <span className="first-text"><span className="t-title">{labels.invoices.title}</span><span className="t-detail">{jobs ? f.money.invoice : f.money.waiting}</span></span>
            {jobs && <span className="first-act"><LinkButton appearance="primary" href="/app/invoices?new=tax">{labels.invoices.new}</LinkButton></span>}
          </li>
          {can('purchase.create') && can('costs.view') && (
            <li className="first-step is-now">
              <span className="first-text"><span className="t-title">{labels.purchase.bills}</span><span className="t-detail">{f.money.bill}</span></span>
              <span className="first-act"><LinkButton appearance={jobs ? 'default' : 'primary'} href="/app/purchase/bills?new=1">{labels.pay.newBill}</LinkButton></span>
            </li>
          )}
        </ul>
      </Frame>
    );
  }
  // Someone on site reports the day; a designer adds the drawings. A lead with no project yet is opened.
  const onSite = !can('quotations.create');
  const rows = [
    ...s.projects.map((p) => ({ id: p.id, to: `/app/projects/${p.id}`, name: p.name, detail: p.name.includes(p.clientName) ? '' : p.clientName, project: p })),
    ...(s.lead && !s.projects.length ? [{ id: s.lead.id, to: `/app/leads/${s.lead.id}`, name: s.lead.name, detail: labels.home.first.lead.name, project: null }] : []),
  ];
  if (!rows.length) {
    return s.planned ? null : (
      <Frame title={f.noneTitle}>
        <p className="t-detail">{f.noneBody}</p>
        {can('site_visits.create') && <div className="first-alone"><Button appearance="primary" onClick={() => openCreate('visit')}>{labels.visits.schedule}</Button></div>}
      </Frame>
    );
  }
  return (
    <Frame title={f.yours}>
      <ul className="first-steps">
        {rows.map((x, i) => {
          const look = i ? 'default' : 'primary';
          return (
            <li key={x.id} className="first-step is-now">
              <span className="first-text">
                <Link className="item-title" to={x.to}>{x.name}</Link>
                {x.detail && <span className="t-detail">{x.detail}</span>}
              </span>
              <span className="first-act">
                {!x.project ? <LinkButton appearance={look} href={x.to}>{labels.home.u.open}</LinkButton>
                  : onSite ? <LinkButton appearance={look} href={`${x.to}/reports?add=1`}>{labels.projects.addReport}</LinkButton>
                    : <Button appearance={look} onClick={() => setUpload(x.project)}>{labels.documents.upload}</Button>}
              </span>
            </li>
          );
        })}
      </ul>
      {upload && <UploadModal projectId={upload.id} clientName={upload.clientName} onClose={() => setUpload(null)} />}
    </Frame>
  );
}

export function FirstSteps() {
  const { setup: s, takesWork, open } = useFirstSteps();
  if (!s) return null;
  if (takesWork) return open ? <Path setup={s} /> : null;
  return s.begun || s.hidden ? null : <Given setup={s} />;
}
