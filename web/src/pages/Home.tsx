import BoardIcon from '@atlaskit/icon/core/board';
import FileIcon from '@atlaskit/icon/core/file';
import LocationIcon from '@atlaskit/icon/core/location';
import PersonAddIcon from '@atlaskit/icon/core/person-add';
import { LinkButton } from '@atlaskit/button/new';
import { Initials } from '../components/Initials';
import { BarChart, ColumnChart } from '../components/Charts';
import { useIsMobile } from '../shell/use-is-mobile';
import Lozenge from '../components/Lozenge';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../components/common';
import { api } from '../lib/api';
import { formatDate, labelOf, statusAppearance, useLeadOptions } from '../lib/leads';
import { inrShort } from '../lib/money';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';

const h = labels.home;

interface Dashboard {
  kpis: { wonValue?: number; wonCount?: number; quotesOutValue?: number; quotesOutCount?: number; visitsWeek?: number; visitsToday?: number } | null;
  pipelineStages: Array<{ id: string; name: string; kind: string; count: number; value: number }> | null;
  todayItems: Array<{ kind: string; id: string; time: string | null; title: string; sub: string | null; to: string }>;
  newLeads: Array<{ id: string; name: string; phone: string; source: string; service: string | null; city: string | null; locality: string | null; budget: string | null; status: string; ownerName: string | null; createdAt: string }> | null;
  leads: { open: number; new: number; last7Days: number } | null;
  leadsByWeek: Array<{ week: string; count: number }> | null;
  leadsBySource: Array<{ source: string; count: number }> | null;
}

const kindAppearance: Record<string, 'success' | 'inprogress' | 'moved' | 'default'> = { visit: 'success', meeting: 'default', task: 'moved', follow_up: 'inprogress' };
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
const weekFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

export function Home() {
  const { can } = useSession();
  const options = useLeadOptions().data;
  const isMobile = useIsMobile();
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/api/dashboard'), refetchInterval: 60_000 });
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { kpis, pipelineStages, todayItems, newLeads, leads, leadsByWeek, leadsBySource } = query.data;

  type Card = { label: string; value: string; sub: string; to: string; tone: string; Icon: typeof PersonAddIcon; up?: boolean };
  const cards: Card[] = ([
    leads && { label: h.kpiOpen, value: String(leads.open), sub: h.kpiOpenSub(leads.last7Days), to: '/app/leads', tone: 'teal', Icon: PersonAddIcon, up: leads.last7Days > 0 },
    kpis?.visitsWeek !== undefined && { label: h.kpiVisits, value: String(kpis.visitsWeek), sub: h.kpiVisitsSub(kpis.visitsToday ?? 0), to: '/app/site-visits', tone: 'green', Icon: LocationIcon },
    kpis?.quotesOutValue !== undefined && { label: h.kpiQuotes, value: inrShort(kpis.quotesOutValue), sub: h.kpiQuotesSub(kpis.quotesOutCount ?? 0), to: '/app/quotations?status=sent', tone: 'yellow', Icon: FileIcon },
    kpis?.wonValue !== undefined && { label: h.kpiWon, value: inrShort(kpis.wonValue), sub: h.kpiWonSub(kpis.wonCount ?? 0), to: '/app/pipeline', tone: 'blue', Icon: BoardIcon, up: (kpis.wonCount ?? 0) > 0 },
  ] as Array<Card | null | false | undefined>).filter((c): c is Card => Boolean(c));

  return (
    <div className="dash">
      <PageHeader
        crumbs={[{ label: h.title }]}
        title={h.dashboard}
        actions={can('leads.create') && <LinkButton appearance="primary" href="/app/leads/new">{labels.leads.add}</LinkButton>}
      />
      {cards.length > 0 && (
        <div className="kpi-grid">
          {cards.map((c) => (
            <Link key={c.label} to={c.to} className="kpi">
              <span className="kpi-label">{c.label}</span>
              <span className="kpi-value">{c.value}</span>
              <span className={c.up ? 'kpi-sub' : 'kpi-sub is-flat'}>{c.sub}</span>
            </Link>
          ))}
        </div>
      )}
      {(leadsByWeek || leadsBySource) && (
        <div className="dash-charts">
          {leadsByWeek && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">{h.chartWeeks}</h2>
                <span className="muted">{h.chartWeeksSub}</span>
              </div>
              <ColumnChart narrow={isMobile} label={h.chartWeeks} data={leadsByWeek.map((w) => ({ label: weekFmt.format(new Date(`${w.week}T00:00:00+05:30`)), value: w.count }))} />
            </section>
          )}
          {leadsBySource && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">{h.chartSources}</h2>
                <span className="muted">{h.chartSourcesSub}</span>
              </div>
              {leadsBySource.length ? <BarChart colours label={h.chartSources} data={leadsBySource.map((x) => ({ label: x.source, value: x.count }))} /> : <p className="muted">{h.chartEmpty}</p>}
            </section>
          )}
        </div>
      )}
      <div className="dash-main">
        {pipelineStages && (
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">{h.pipelineTitle}</h2>
              <Link to="/app/pipeline">{h.openPipeline}</Link>
            </div>
            <BarChart colours label={h.pipelineTitle} format={inrShort} data={pipelineStages.map((st) => ({ label: st.name, value: st.value, note: h.dealsCount(st.count), won: st.kind === 'won' }))} />
          </section>
        )}
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">{h.todayPanel}</h2>
            <span className="muted">{dayFmt.format(new Date())}</span>
          </div>
          {todayItems.length === 0 ? (
            <p className="muted">{h.todayNothing}</p>
          ) : (
            <ul className="today-list">
              {todayItems.map((i) => (
                <li key={`${i.kind}-${i.id}-${i.time}`}>
                  <Link to={i.to} className="list-item">
                    <span className="time">{i.time ? timeFmt.format(new Date(i.time)) : h.allDay}</span>
                    <span className="grow">
                      <span className="cell-main">{i.title}</span>
                      {i.sub && <span className="cell-sub">{i.sub}</span>}
                    </span>
                    <Lozenge appearance={kindAppearance[i.kind] ?? 'default'}>{h.kind[i.kind] ?? i.kind}</Lozenge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {newLeads && (
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">{h.newLeads}</h2>
            <Link to="/app/leads">{h.viewAllLeads}</Link>
          </div>
          {newLeads.length === 0 ? (
            <p className="muted">{h.noLeads}</p>
          ) : (
            <div className="table-wrap">
              <table className="dtable">
                <thead>
                  <tr>
                    <th>{h.colName}</th>
                    <th>{h.colSource}</th>
                    <th>{h.colProject}</th>
                    <th>{h.colCity}</th>
                    <th className="r">{h.colBudget}</th>
                    <th>{h.colStage}</th>
                    <th>{h.colOwner}</th>
                    <th>{labels.leads.addedCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {newLeads.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <Link to={`/app/leads/${l.id}`} className="cell-main">{l.name}</Link>
                      </td>
                      <td>{l.source}</td>
                      <td>{l.service ?? '—'}</td>
                      <td>{[l.locality, l.city].filter(Boolean).join(', ') || '—'}</td>
                      <td className="r">{l.budget ?? '—'}</td>
                      <td>
                        <Lozenge appearance={statusAppearance[l.status] ?? 'default'}>{labelOf(options?.statuses, l.status)}</Lozenge>
                      </td>
                      <td>{l.ownerName ? <Initials name={l.ownerName} small /> : '—'}</td>
                      <td>{formatDate(l.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
