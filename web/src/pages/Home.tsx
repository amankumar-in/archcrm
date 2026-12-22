import BoardIcon from '@atlaskit/icon/core/board';
import FileIcon from '@atlaskit/icon/core/file';
import LocationIcon from '@atlaskit/icon/core/location';
import PersonAddIcon from '@atlaskit/icon/core/person-add';
import Button, { IconButton } from '@atlaskit/button/new';
import SidebarIcon from '@atlaskit/icon/core/layout-two-columns-sidebar-right';
import { listLink } from '../components/DataTable';
import { AttentionWidget, CustomiseHome, DayPanel, HomeWidget, loadLayout, MeetingsWidget, RecentWidget, saveLayoutTo, TasksWidget, type WidgetKey } from './HomeWidgets';
import { Initials } from '../components/Initials';
import { BarChart, ColumnChart } from '../components/Charts';
import { useIsMobile } from '../shell/use-is-mobile';
import Lozenge from '../components/Lozenge';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Loading } from '../components/common';
import { api } from '../lib/api';
import { formatDate, labelOf, statusAppearance, useLeadOptions } from '../lib/leads';
import { inrShort } from '../lib/money';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';

const h = labels.home;

interface Overview {
  leads?: { open: number; added: number; addedPrev: number };
  visits?: { count: number; prev: number };
  quotes?: { value: number; count: number; prevValue: number };
  booked?: { value: number; count: number; prevValue: number };
  collections?: { due: number; overdue: number };
  team?: Array<{ userId: string; name: string; booked: number; won: number; open: number }>;
}

interface Dashboard {
  kpis: { wonValue?: number; wonCount?: number; quotesOutValue?: number; quotesOutCount?: number; visitsWeek?: number; visitsToday?: number } | null;
  pipelineStages: Array<{ id: string; name: string; kind: string; count: number; value: number }> | null;
  todayItems: Array<{ kind: string; id: string; time: string | null; title: string; sub: string | null; to: string }>;
  newLeads: Array<{ id: string; name: string; phone: string | null; source: string; service: string | null; city: string | null; locality: string | null; budget: string | null; status: string; ownerName: string | null; createdAt: string }> | null;
  leads: { open: number; new: number; last7Days: number } | null;
  leadsByWeek: Array<{ week: string; count: number }> | null;
  leadsBySource: Array<{ source: string; count: number }> | null;
}

const weekFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

const dateFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const greetingWord = () => {
  const hr = new Date().getHours();
  return hr < 12 ? h.morning : hr < 17 ? h.afternoon : h.evening;
};
const setupLinks = { firm: '/app/settings/firm', team: '/app/settings/users', source: '/app/settings/lead-sources', rates: '/app/quotations/catalogue', lead: '/app/leads/new' } as const;

export function Home() {
  const { can, user } = useSession();
  const [layout, setLayout] = useState(loadLayout);
  const saveLayout = (l: typeof layout) => {
    saveLayoutTo(l);
    setLayout(l);
  };
  const [customising, setCustomising] = useState(false);
  const [panelOpen, setPanelOpen] = useState(() => localStorage.getItem('archcrm.home.panel') !== '0' && window.matchMedia('(min-width: 75rem)').matches);
  const setPanel = (on: boolean) => {
    localStorage.setItem('archcrm.home.panel', on ? '1' : '0');
    setPanelOpen(on);
  };
  const options = useLeadOptions().data;
  const isMobile = useIsMobile();
  const { role } = useSession();
  const [range, setRange] = useState<'week' | 'month' | 'quarter'>('month');
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/api/dashboard'), refetchInterval: 60_000 });
  const overview = useQuery({ queryKey: ['dashboard', 'overview', range], queryFn: () => api<Overview>(`/api/dashboard/overview?range=${range}`) });
  const setup = useQuery({ queryKey: ['setup'], queryFn: () => api<{ steps: Record<string, boolean> }>('/api/setup'), enabled: can('settings.workspace') });
  const [hideSetup, setHideSetup] = useState(() => localStorage.getItem('archcrm.setup.hidden') === '1');
  if (query.isPending) return <Loading />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { kpis, pipelineStages, newLeads, leads, leadsByWeek, leadsBySource } = query.data;

  const o = overview.data;
  // Always against the same part of the previous period (HubSpot's comparison): a % when there is a base, else the difference.
  const change = (cur: number, prev: number, fmt: (n: number) => string = String) =>
    cur === prev ? `${h.same} ${h.vsPrev[range]}` : prev === 0 ? `↑ ${fmt(cur)} ${h.vsPrev[range]}` : `${cur > prev ? '↑' : '↓'} ${Math.abs(Math.round(((cur - prev) / prev) * 100))}% ${h.vsPrev[range]} (${fmt(prev)})`;
  const stats: Array<{ label: string; value: string; sub: string; up: boolean; to: string }> = o
    ? ([
        o.leads && { label: h.k.leads, value: String(o.leads.added), sub: change(o.leads.added, o.leads.addedPrev), up: o.leads.added >= o.leads.addedPrev, to: '/app/leads' },
        o.visits && { label: h.k.visits, value: String(o.visits.count), sub: change(o.visits.count, o.visits.prev), up: o.visits.count >= o.visits.prev, to: '/app/site-visits' },
        o.quotes && { label: h.k.quotes, value: inrShort(o.quotes.value), sub: [h.quotesCount(o.quotes.count), change(o.quotes.value, o.quotes.prevValue, inrShort)].filter(Boolean).join(' · '), up: o.quotes.value >= o.quotes.prevValue, to: '/app/quotations' },
        o.booked && { label: h.k.booked, value: inrShort(o.booked.value), sub: [h.dealsCount(o.booked.count), change(o.booked.value, o.booked.prevValue, inrShort)].filter(Boolean).join(' · '), up: o.booked.value >= o.booked.prevValue, to: '/app/pipeline' },
        o.collections && { label: h.k.due, value: inrShort(o.collections.due), sub: o.collections.overdue ? h.overdueAmt(inrShort(o.collections.overdue)) : h.nothingOverdue, up: !o.collections.overdue, to: '/app/invoices?tab=unpaid' },
      ] as Array<{ label: string; value: string; sub: string; up: boolean; to: string } | undefined | null>).filter((k): k is NonNullable<typeof k> => Boolean(k))
    : [];
  const steps = setup.data?.steps;
  const setupLeft = steps ? Object.values(steps).filter((v) => !v).length : 0;
  type Card = { label: string; value: string; sub: string; to: string; tone: string; Icon: typeof PersonAddIcon; up?: boolean };
  const cards: Card[] = ([
    leads && { label: h.kpiOpen, value: String(leads.open), sub: h.kpiOpenSub(leads.last7Days), to: '/app/leads', tone: 'teal', Icon: PersonAddIcon, up: leads.last7Days > 0 },
    kpis?.visitsWeek !== undefined && { label: h.kpiVisits, value: String(kpis.visitsWeek), sub: h.kpiVisitsSub(kpis.visitsToday ?? 0), to: '/app/site-visits', tone: 'green', Icon: LocationIcon },
    kpis?.quotesOutValue !== undefined && { label: h.kpiQuotes, value: inrShort(kpis.quotesOutValue), sub: h.kpiQuotesSub(kpis.quotesOutCount ?? 0), to: '/app/quotations?status=sent', tone: 'yellow', Icon: FileIcon },
    kpis?.wonValue !== undefined && { label: h.kpiWon, value: inrShort(kpis.wonValue), sub: h.kpiWonSub(kpis.wonCount ?? 0), to: '/app/pipeline', tone: 'blue', Icon: BoardIcon, up: (kpis.wonCount ?? 0) > 0 },
  ] as Array<Card | null | false | undefined>).filter((c): c is Card => Boolean(c));

  // HubSpot's homepage: date and greeting, Customize Home, widgets in the order you choose, and "Your day at a glance".
  const widgets: Record<WidgetKey, React.ReactNode> = {
    meetings: <MeetingsWidget />,
    tasks: <TasksWidget />,
    attention: <AttentionWidget />,
    recent: <RecentWidget />,
    metrics: (
      <HomeWidget title={h.w.metrics}>
      <div className="dash-range seg" role="group" aria-label={h.rangeLabel}>
        {(['week', 'month', 'quarter'] as const).map((r) => (
          <button key={r} type="button" aria-pressed={range === r} className={range === r ? 'is-on' : undefined} onClick={() => setRange(r)}>
            {h.ranges[r]}
          </button>
        ))}
      </div>
      {stats.length > 0 ? (
        <div className="kpi-grid kpi-grid-5">
          {stats.map((c) => (
            <Link key={c.label} to={c.to} className="kpi">
              <span className="kpi-label">{c.label}</span>
              <span className="kpi-value">{c.value}</span>
              <span className={c.up ? 'kpi-sub' : 'kpi-sub is-down'}>{c.sub}</span>
            </Link>
          ))}
        </div>
      ) : (
        cards.length > 0 && (
          <div className="kpi-grid">
            {cards.map((c) => (
              <Link key={c.label} to={c.to} className="kpi">
                <span className="kpi-label">{c.label}</span>
                <span className="kpi-value">{c.value}</span>
                <span className={c.up ? 'kpi-sub' : 'kpi-sub is-flat'}>{c.sub}</span>
              </Link>
            ))}
          </div>
        )
      )}
      </HomeWidget>
    ),
    charts: (leadsByWeek || leadsBySource) ? (
        <div className="dash-charts">
          {leadsByWeek && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">{h.chartWeeks}</h2>
                <span className="muted">{h.chartWeeksSub}</span>
              </div>
              <ColumnChart
                narrow={isMobile}
                label={h.chartWeeks}
                data={leadsByWeek.map((w) => {
                  const start = `${w.week}T00:00:00+05:30`;
                  const end = new Date(new Date(start).getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
                  // Each week's bar opens the leads added that week.
                  return { label: weekFmt.format(new Date(start)), value: w.count, to: listLink('/app/leads', { filters: [{ col: 'created', op: 'after', value: w.week }, { col: 'created', op: 'before', value: end }] }) };
                })}
              />
            </section>
          )}
          {leadsBySource && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">{h.chartSources}</h2>
                <span className="muted">{h.chartSourcesSub}</span>
              </div>
              {leadsBySource.length ? <BarChart colours label={h.chartSources} data={leadsBySource.map((x) => ({ label: x.source, value: x.count, to: listLink('/app/leads', { filters: [{ col: 'source', op: 'in', value: x.source, quick: true }] }) }))} /> : <p className="muted">{h.chartEmpty}</p>}
            </section>
          )}
        </div>
    ) : null,
    pipeline: pipelineStages ? (
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">{h.pipelineTitle}</h2>
              <Link to="/app/pipeline">{h.openPipeline}</Link>
            </div>
            <BarChart colours label={h.pipelineTitle} format={inrShort} data={pipelineStages.map((st) => ({ label: st.name, value: st.value, note: h.dealsCount(st.count), won: st.kind === 'won', to: listLink('/app/pipeline?view=list', { filters: [{ col: 'stage', op: 'in', value: st.name, quick: true }] }) }))} />
          </section>
    ) : null,
    team: o?.team && o.team.length > 0 && (role?.key === 'owner' || role?.key === 'admin') ? (
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">{h.teamTitle}</h2>
            <span className="muted">{h.ranges[range]}</span>
          </div>
          <table className="dtable">
            <thead>
              <tr>
                <th>{h.colOwner}</th>
                <th className="r">{h.teamBooked}</th>
                <th className="r">{h.teamWon}</th>
                <th className="r">{h.teamOpen}</th>
              </tr>
            </thead>
            <tbody>
              {o.team.map((m) => (
                <tr key={m.userId}>
                  <td>
                    <span className="cell-person">
                      <Initials name={m.name} small title={false} />
                      {m.name}
                    </span>
                  </td>
                  <td className="num">{inrShort(m.booked)}</td>
                  <td className="num">{m.won}</td>
                  <td className="num">{inrShort(m.open)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
    ) : null,
    newLeads: newLeads ? (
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
    ) : null,
  };
  return (
    <div className="home">
      <header className="home-head">
        <div>
          <p className="home-date">{dateFmt.format(new Date())}</p>
          <h1 className="home-greeting">{h.greetingTime(greetingWord(), (user?.name ?? '').split(' ')[0] ?? '')}</h1>
        </div>
        <span className="quick-actions">
          <Button onClick={() => setCustomising(true)}>{h.customise}</Button>
          <IconButton icon={SidebarIcon} label={panelOpen ? h.hidePanel : h.showPanel} isSelected={panelOpen} onClick={() => setPanel(!panelOpen)} />
        </span>
      </header>
      {steps && setupLeft > 0 && !hideSetup && setupLeft > 1 && (
        <section className="rcard setup">
          <div className="rcard-head">
            <h2 className="rcard-title">{h.setupProgress(5 - setupLeft, 5)}</h2>
            <button
              type="button"
              className="link-button"
              onClick={() => {
                localStorage.setItem('archcrm.setup.hidden', '1');
                setHideSetup(true);
              }}
            >
              {h.hideSetup}
            </button>
          </div>
          <meter className="setup-meter" min={0} max={5} value={5 - setupLeft} aria-label={h.setupProgress(5 - setupLeft, 5)} />
          <ol className="setup-steps">
            {(
              [
                ['firm', '/app/settings/firm'],
                ['team', '/app/settings/users'],
                ['source', '/app/settings/lead-sources'],
                ['rates', '/app/quotations/catalogue'],
                ['lead', '/app/leads/new'],
              ] as const
            ).map(([k, to]) => (
              <li key={k} className={steps[k] ? 'is-done' : undefined}>
                <span className="setup-check" aria-hidden="true">{steps[k] ? '✓' : ''}</span>
                <span className="setup-text">
                  <span className="setup-name">{h.setup[k]!.name}</span>
                  <span className="muted">{h.setup[k]!.about}</span>
                </span>
                {!steps[k] && <Link to={to}>{h.setup[k]!.action}</Link>}
              </li>
            ))}
          </ol>
        </section>
      )}
      {steps && setupLeft === 1 && !hideSetup && (
        // Nearly set up: one line, not a full card on every visit (design audit).
        <p className="setup-line">
          <meter className="setup-meter" min={0} max={5} value={4} aria-label={h.setupProgress(4, 5)} />
          <span>{h.setupProgress(4, 5)}</span>
          {(['firm', 'team', 'source', 'rates', 'lead'] as const).filter((k) => !steps[k]).map((k) => (
            <Link key={k} to={setupLinks[k]}>{h.setup[k]!.action}</Link>
          ))}
          <button type="button" className="link-button" onClick={() => { localStorage.setItem('archcrm.setup.hidden', '1'); setHideSetup(true); }}>{h.hideSetup}</button>
        </p>
      )}
      <div className={panelOpen ? 'home-grid has-panel' : 'home-grid'}>
        <div className="home-main">
          {layout.filter((w) => w.on).map((w) => (widgets[w.key] ? <div key={w.key} className={`home-slot w-${w.key}`}>{widgets[w.key]}</div> : null))}
        </div>
        {panelOpen && <DayPanel />}
      </div>
      {customising && <CustomiseHome layout={layout} onSave={(l) => { saveLayout(l); setCustomising(false); }} onClose={() => setCustomising(false)} />}
    </div>
  );
}
