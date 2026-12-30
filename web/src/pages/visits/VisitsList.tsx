import { Fragment } from 'react';
import { LinkedTo, linkedName, linkedOf } from '../../components/LinkedTo';
import Button, { LinkIconButton } from '../../ui/Button';
import EmptyState from '@atlaskit/empty-state';
import { LocationIcon, PhoneIcon } from '../../ui/icons';
import Lozenge from '../../components/Lozenge';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { formatTime } from '../../lib/calendar';
import { formatDate } from '../../lib/leads';
import { directionsUrl, statusAppearance, useVisitOptions, visitNumber, type VisitSummary } from '../../lib/visits';
import { labels } from '../../labels';
import { DataTable } from '../../components/DataTable';
import { Initials } from '../../components/Initials';
import { TextSelect } from '../../components/TextSelect';
import { ViewPicker, ViewSwitch } from '../../components/ViewPicker';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useSession } from '../../session/SessionProvider';
import { oneLineAddress } from '../../lib/quotations';
import { MoreActions } from '../../components/Record';
import { BookVisit } from './BookVisit';
import { VisitRowActions } from './VisitActions';

const v = labels.visits;

/** `booking`: opened at /app/site-visits/new (links from other pages), with the booking window over the list. */
export function VisitsList({ booking = false }: { booking?: boolean }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { can } = useSession();
  const [adding, setAdding] = useState(false);
  const purposes = useVisitOptions().data?.purposes ?? [];
  const purposeOf = (x: VisitSummary) => purposes.find((p) => p.key === x.purpose)?.label ?? x.purpose;
  // Opens on everything still to be done, so overdue visits head the list.
  const range = (booking ? null : params.get('range')) ?? 'open';
  const assigned = params.get('assigned') ?? 'all';
  const visits = useQuery({
    queryKey: ['visits', range, assigned],
    queryFn: () => api<{ visits: VisitSummary[]; overdue: number }>(`/api/site-visits?range=${range === 'open' ? 'scheduled' : range}&assigned=${assigned}`),
    placeholderData: (old) => old,
  });
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };
  const overdue = visits.data?.overdue ?? 0;
  const tabs = [
    { key: 'open', label: v.scheduled },
    { key: 'today', label: v.today },
    { key: 'overdue', label: v.overdueTab },
    { key: 'past', label: v.past },
  ];
  const rows = visits.data?.visits ?? [];
  // Under the Overdue tab every row is late, so the tab says it; elsewhere a late one says so itself.
  const allLate = range === 'overdue';
  /** The day is said once, above its visits. */
  const dayOf = (x: VisitSummary) => {
    const d = new Date(x.scheduledAt);
    const at = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return { key: String(at), label: `${d.toLocaleDateString('en-IN', { weekday: 'short' })}, ${formatDate(d)}`, order: range === 'past' ? -at : at };
  };
  const isMobile = useIsMobile();
  const book = can('site_visits.create') && <Button appearance="primary" onClick={() => setAdding(true)}>{v.schedule}</Button>;
  const empty = <EmptyState header={range === 'overdue' ? v.noneOverdue : v.empty} primaryAction={range === 'overdue' ? undefined : book || undefined} />;
  const whose = <TextSelect label={v.assignedTo} options={[{ key: 'all', label: v.everyone }, { key: 'me', label: v.mine }]} value={assigned === 'me' ? 'me' : 'all'} onChange={(x) => set('assigned', x)} />;
  const views = (
    <div className="visit-views">
      <ViewSwitch label={v.title} views={tabs.map((x) => ({ ...x, count: x.key === 'overdue' ? overdue : undefined }))} active={range} onChange={(k) => set('range', k)} />
      {whose}
    </div>
  );
  // A link from another page is one step in the history, so closing goes back to it.
  const closeLinked = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/app/site-visits', { replace: true }));
  const preset = Object.fromEntries(['leadId', 'dealId', 'projectId', 'claimId', 'purpose', 'note'].flatMap((k) => (params.get(k) ? [[k, params.get(k)!]] : [])));
  const phoneLink = (x: VisitSummary) => {
    const dir = directionsUrl(x);
    return (
      <>
        {x.contactPhone && <LinkIconButton href={`tel:${x.contactPhone}`} icon={PhoneIcon} label={`${labels.leads.call} ${x.contactName}`} appearance="subtle" />}
        {dir && <LinkIconButton href={dir} target="_blank" icon={LocationIcon} label={`${v.directions}: ${x.contactName}`} appearance="subtle" />}
      </>
    );
  };
  const state = (x: VisitSummary) => (x.late ? <Lozenge appearance="removed">{v.overdue}</Lozenge> : <Lozenge appearance={statusAppearance[x.status] ?? 'default'}>{v.status[x.status]}</Lozenge>);

  return (
    <>
      <PageHeader title={v.title} actions={<span className="quick-actions">{isMobile ? <MoreActions label={labels.invoices.more} items={[{ label: labels.map.title, onClick: () => navigate('/app/map?kinds=visit') }, { label: labels.dayRoute.open, onClick: () => navigate('/app/site-visits/route') }]} /> : <><Button onClick={() => navigate('/app/map?kinds=visit')}>{labels.map.title}</Button><Button onClick={() => navigate('/app/site-visits/route')}>{labels.dayRoute.open}</Button></>}{book}</span>} />
      <ErrorNotice error={visits.error} />
      <div className="list-panel">
        {visits.isPending && !visits.data ? (
          <Loading />
        ) : (
          <DataTable
            id="visit-list"
            ownViews
            noun={v.count}
            rows={rows}
            rowKey={(x) => x.id}
            rowHref={(x) => `/app/site-visits/${x.id}`}
            exportName="site-visits"
            phone={{
              picker: (
                <>
                  <ViewPicker label={v.title} views={tabs.map((t) => ({ key: t.key, label: t.label, count: t.key === 'overdue' && overdue > 0 ? overdue : undefined }))} active={range} onChange={(k) => set('range', k)} />
                  {whose}
                </>
              ),
              list: (shown) => (
                <ul className="card-list">
                {shown.map((x, i) => (
                  <Fragment key={x.id}>
                  {(i === 0 || dayOf(shown[i - 1]!).key !== dayOf(x).key) && <li className="visit-day">{dayOf(x).label}</li>}
                  <li className="lead-card-item visit-card">
                    <Link to={`/app/site-visits/${x.id}`} className="lead-card">
                      <span className="lead-card-top">
                        <span className="lead-card-name">{x.contactName}</span>
                        {((x.late && !allLate) || (!x.late && x.status !== 'scheduled')) && state(x)}
                      </span>
                      <span className="lead-card-sub">{`${formatTime(new Date(x.scheduledAt))} · ${purposeOf(x)}`}</span>
                      {x.address && <span className="lead-card-sub">{oneLineAddress(x.address)}</span>}
                      {assigned !== 'me' && x.assignedName && <span className="lead-card-sub">{x.assignedName}</span>}
                    </Link>
                    <span className="lead-card-actions">{phoneLink(x)}</span>
                    {x.late && <VisitRowActions visit={x} />}
                  </li>
                  </Fragment>
                ))}
              </ul>
              ),
            }}
            empty={empty}
            toolbar={views}
            groupBy={[{ key: 'day', label: v.colWhen, of: dayOf }]}
            defaultGroup="day"
            groupFixed
            columns={[
              { key: 'when', label: v.colTime, value: (x) => x.scheduledAt, filter: 'date', render: (x) => <span className="nowrap">{formatTime(new Date(x.scheduledAt))}</span> },
              { key: 'client', label: v.colClient, fixed: true, value: (x) => x.contactName, render: (x) => (<><Link to={`/app/site-visits/${x.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{x.contactName}</Link><span className="cell-sub visit-sub">{purposeOf(x)}</span></>) },
              { key: 'place', label: v.colPlace, value: (x) => oneLineAddress(x.address), render: (x) => oneLineAddress(x.address) },
              { key: 'assigned', label: v.assignedTo, value: (x) => x.assignedName, render: (x) => (x.assignedName ? <span className="cell-person"><Initials name={x.assignedName} small title={false} />{x.assignedName}</span> : '') },
              // "Scheduled" on every row of the scheduled list says nothing; only the other states show.
              { key: 'status', label: labels.leads.status, hidden: rows.every((x) => allLate || (!x.late && x.status === 'scheduled')), value: (x) => (x.late ? v.overdue : v.status[x.status]), filter: range === 'past' ? Object.values(v.status).map((x) => ({ value: x!, label: x! })) : undefined, render: (x) => ((x.late && !allLate) || (!x.late && x.status !== 'scheduled') ? state(x) : '') },
              { key: 'purpose', label: v.purpose, hidden: true, value: purposeOf, filter: purposes.map((p) => ({ value: p.label, label: p.label })), render: purposeOf },
              { key: 'linked', label: labels.linked.col, hidden: true, value: (x) => linkedName(x), filter: [...new Set(rows.map((r) => linkedName(r)).filter(Boolean))].map((n) => ({ value: n, label: n })), render: (x) => (linkedOf(x) ? <LinkedTo record={x} /> : '') },
              { key: 'number', label: v.colNumber, hidden: true, value: (x) => visitNumber(x.number), render: (x) => visitNumber(x.number) },
            ]}
            rowActions={(x) => {
              const dir = directionsUrl(x);
              return (
                <VisitRowActions
                  visit={x}
                  menu={[
                    ...(x.contactPhone ? [{ label: labels.leads.call, onClick: () => window.location.assign(`tel:${x.contactPhone}`) }] : []),
                    ...(dir ? [{ label: v.directions, onClick: () => void window.open(dir, '_blank', 'noopener') }] : []),
                  ]}
                />
              );
            }}
          />
        )}
      </div>
      {adding && <BookVisit onClose={() => setAdding(false)} />}
      {booking && can('site_visits.create') && <BookVisit preset={preset} onClose={closeLinked} />}
    </>
  );
}
