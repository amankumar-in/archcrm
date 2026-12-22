import { LinkedTo, linkedName } from '../../components/LinkedTo';
import Button, { LinkIconButton } from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import LocationIcon from '@atlaskit/icon/core/location';
import PhoneIcon from '@atlaskit/icon/core/phone';
import Lozenge from '../../components/Lozenge';
import Select from '@atlaskit/select';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { directionsUrl, statusAppearance, useVisitOptions, visitNumber, type VisitSummary } from '../../lib/visits';
import { labels } from '../../labels';
import { DataTable } from '../../components/DataTable';
import { Initials } from '../../components/Initials';
import { useIsMobile } from '../../shell/use-is-mobile';
import { useSession } from '../../session/SessionProvider';
import { oneLineAddress } from '../../lib/quotations';

const v = labels.visits;

/** Booked for a past day and still not done. */
const isLate = (x: { scheduledAt: string; status: string }) => (x.status === 'scheduled' || x.status === 'checked_in') && new Date(x.scheduledAt).getTime() < new Date().setHours(0, 0, 0, 0);

export function VisitsList() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { can } = useSession();
  const purposes = useVisitOptions().data?.purposes ?? [];
  // Opens on today's visits, as the team at site needs (overdue ones are flagged).
  const range = params.get('range') ?? 'today';
  const assigned = params.get('assigned') ?? 'all';
  const visits = useQuery({
    queryKey: ['visits', range, assigned],
    queryFn: () => api<{ visits: VisitSummary[] }>(`/api/site-visits?range=${range}&assigned=${assigned}`),
  });
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };
  const tabs = [
    { key: 'today', label: v.today },
    { key: 'overdue', label: v.overdueTab },
    { key: 'upcoming', label: v.upcoming },
    { key: 'past', label: v.past },
  ];
  const rows = visits.data?.visits ?? [];
  const isMobile = useIsMobile();
  const assignedOptions = [
    { label: v.everyone, value: 'all' },
    { label: v.mine, value: 'me' },
  ];

  return (
    <>
      <PageHeader crumbs={[{ label: labels.sections.work }]} title={v.title} actions={<span className="quick-actions"><Button onClick={() => navigate('/app/map?kinds=visit')}>{labels.map.title}</Button><Button onClick={() => navigate('/app/site-visits/route')}>{labels.dayRoute.open}</Button>{can('site_visits.create') && <Button appearance="primary" onClick={() => navigate('/app/site-visits/new')}>{v.schedule}</Button>}</span>} />
      <ErrorNotice error={visits.error} />
      <div className="list-panel">
        {visits.isPending && !visits.data ? (
          <Loading />
        ) : isMobile ? (
          <>
            <div className="visit-filters">
        <div className="seg" role="group" aria-label={v.title}>
          {tabs.map((t) => (
            <button key={t.key} type="button" aria-pressed={range === t.key} className={range === t.key ? 'is-on' : undefined} onClick={() => set('range', t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="filter visit-assigned">
          <Select aria-label={v.assignedTo} spacing="compact" options={assignedOptions} value={assignedOptions.find((o) => o.value === assigned)} onChange={(o) => set('assigned', o?.value ?? 'all')} />
        </div>
            </div>
            {rows.length === 0 ? (
              <EmptyState header={v.empty} description={v.emptyBody} primaryAction={<Button onClick={() => navigate('/app/leads')}>{labels.emptyFlow.goLeads}</Button>} />
            ) : (
              <ul className="card-list">
          {rows.map((x) => {
            const dir = directionsUrl(x);
            return (
              <li key={x.id} className="lead-card-item">
                <Link to={`/app/site-visits/${x.id}`} className="lead-card">
                  <span className="lead-card-top">
                    <span className="lead-card-name">{x.contactName}</span>
                    <Lozenge appearance={statusAppearance[x.status] ?? 'default'}>{v.status[x.status]}</Lozenge>
                  </span>
                  <span className={isLate(x) ? 'lead-card-sub text-danger' : 'lead-card-sub'}>{`${isLate(x) ? `${v.overdue} · ` : ''}${formatDateTime(x.scheduledAt)} · ${purposes.find((p) => p.key === x.purpose)?.label ?? x.purpose}`}</span>
                  {x.address && <span className="lead-card-sub">{oneLineAddress(x.address)}</span>}
                  <span className="lead-card-meta">
                    <span>{visitNumber(x.number)}</span>
                    {x.assignedName && <span>{x.assignedName}</span>}
                  </span>
                </Link>
                <span className="lead-card-actions">
                  {x.contactPhone && <LinkIconButton href={`tel:${x.contactPhone}`} icon={PhoneIcon} label={`${labels.leads.call} ${x.contactName}`} appearance="subtle" />}
                  {dir && <LinkIconButton href={dir} target="_blank" icon={LocationIcon} label={`${v.directions}: ${x.contactName}`} appearance="subtle" />}
                </span>
              </li>
            );
          })}
        </ul>
            )}
          </>
        ) : (
          <DataTable
            id="visits"
            noun={v.count}
            rows={rows}
            rowKey={(x) => x.id}
            rowHref={(x) => `/app/site-visits/${x.id}`}
            exportName="site-visits"
            empty={<EmptyState header={v.empty} description={v.emptyBody} primaryAction={<Button onClick={() => navigate('/app/leads')}>{labels.emptyFlow.goLeads}</Button>} />}
            toolbar={<>
        <div className="seg" role="group" aria-label={v.title}>
          {tabs.map((t) => (
            <button key={t.key} type="button" aria-pressed={range === t.key} className={range === t.key ? 'is-on' : undefined} onClick={() => set('range', t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="filter visit-assigned">
          <Select aria-label={v.assignedTo} spacing="compact" options={assignedOptions} value={assignedOptions.find((o) => o.value === assigned)} onChange={(o) => set('assigned', o?.value ?? 'all')} />
        </div>
            </>}
            columns={[
              { key: 'when', label: v.colWhen, value: (x) => x.scheduledAt, filter: 'date', render: (x) => (isLate(x) ? <span className="cell-person"><span className="text-danger">{formatDateTime(x.scheduledAt)}</span><Lozenge appearance="removed">{v.overdue}</Lozenge></span> : formatDateTime(x.scheduledAt)) },
              { key: 'client', label: v.colClient, fixed: true, value: (x) => x.contactName, render: (x) => <Link to={`/app/site-visits/${x.id}`} className="strong" onClick={(e) => e.stopPropagation()}>{x.contactName}</Link> },
              { key: 'linked', label: labels.linked.col, value: (x) => linkedName(x), filter: [...new Set(visits.data?.visits.map((r) => linkedName(r)).filter(Boolean))].map((n) => ({ value: n, label: n })), render: (x) => <LinkedTo record={x} /> },
              { key: 'purpose', label: v.purpose, value: (x) => purposes.find((p) => p.key === x.purpose)?.label ?? x.purpose, filter: purposes.map((p) => ({ value: p.label, label: p.label })), render: (x) => purposes.find((p) => p.key === x.purpose)?.label ?? x.purpose },
              { key: 'address', label: v.address, value: (x) => oneLineAddress(x.address), render: (x) => <span className="cell-clip">{oneLineAddress(x.address) || '—'}</span> },
              { key: 'assigned', label: v.assignedTo, value: (x) => x.assignedName, render: (x) => (x.assignedName ? <span className="cell-person"><Initials name={x.assignedName} small title={false} />{x.assignedName}</span> : '—') },
              { key: 'number', label: v.colNumber, hidden: true, value: (x) => visitNumber(x.number), render: (x) => visitNumber(x.number) },
              { key: 'status', label: labels.leads.status, value: (x) => v.status[x.status], filter: Object.values(v.status).map((s) => ({ value: s, label: s })), render: (x) => <Lozenge appearance={statusAppearance[x.status] ?? 'default'}>{v.status[x.status]}</Lozenge> },
            ]}
            rowActions={(x) => {
              const dir = directionsUrl(x);
              return (
                <span className="quick-actions">
                  {x.contactPhone && <LinkIconButton spacing="compact" href={`tel:${x.contactPhone}`} icon={PhoneIcon} label={`${labels.leads.call} ${x.contactName}`} appearance="subtle" />}
                  {dir && <LinkIconButton spacing="compact" href={dir} target="_blank" icon={LocationIcon} label={`${v.directions}: ${x.contactName}`} appearance="subtle" />}
                </span>
              );
            }}
          />
        )}
      </div>
    </>
  );
}
