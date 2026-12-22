import { CheckMarkIcon } from '../ui/icons';
import { ChevronDownIcon } from '../ui/icons';
import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { BarChart, ColumnChart } from '../components/Charts';
import { ErrorNotice, Loading } from '../components/common';
import { listLink } from '../components/DataTable';
import Lozenge from '../components/Lozenge';
import { labels } from '../labels';
import { api } from '../lib/api';
import { labelOf, statusAppearance, timeAgo, useLeadOptions } from '../lib/leads';
import { inrShort } from '../lib/money';
import { TextSelect } from '../components/TextSelect';
import { useSession } from '../session/SessionProvider';
import { useIsMobile } from '../shell/use-is-mobile';
import Button from '../ui/Button';
import { CustomiseHome, loadLayout, saveLayoutTo, TodayCard, useHomeLists, type WidgetKey } from './HomeWidgets';

const h = labels.home;

interface Overview {
  leads?: { open: number; added: number; addedPrev: number };
  visits?: { count: number; prev: number };
  quotes?: { value: number; count: number; prevValue: number };
  booked?: { value: number; count: number; prevValue: number };
  owed?: { invoiced: number; overdue: number; overdueCount: number; notInvoiced: number; notInvoicedProjects: number; total: number };
  payable?: { owed: number; overdue: number; bills: number; overdueBills: number };
  team?: Array<{ userId: string; name: string; booked: number; won: number; open: number }>;
}

interface Dashboard {
  pipelineStages: Array<{ id: string; name: string; kind: string; count: number; value: number }> | null;
  otherPipelines: Array<{ id: string; name: string; count: number; value: number }>;
  newLeads: Array<{ id: string; name: string; phone: string | null; source: string; service: string | null; city: string | null; locality: string | null; budget: string | null; status: string; ownerName: string | null; createdAt: string }> | null;
  leadsByWeek: Array<{ week: string; count: number }> | null;
  leadsBySource: Array<{ source: string; count: number }> | null;
}

type Range = 'week' | 'month' | 'quarter';
const weekFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const dateFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const greetingWord = () => {
  const hr = new Date().getHours();
  return hr < 12 ? h.morning : hr < 17 ? h.afternoon : h.evening;
};
const setupOrder = ['company', 'lead', 'team', 'quotation', 'bank'] as const;
const setupLinks: Record<(typeof setupOrder)[number], string> = { company: '/app/settings/firm', lead: '/app/leads/new', team: '/app/settings/users', quotation: '/app/quotations', bank: '/app/settings/firm#bank' };

/** Midnight IST at the start of the first and of the last day of this week, month or quarter. */
const periodOf = (range: Range): [string, string] => {
  const d = new Date(Date.now() + 330 * 60_000);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const first = range === 'week' ? Date.UTC(y, m, d.getUTCDate() - ((d.getUTCDay() + 6) % 7)) : Date.UTC(y, range === 'month' ? m : m - (m % 3), 1);
  const next = range === 'week' ? first + 7 * 86_400_000 : Date.UTC(y, new Date(first).getUTCMonth() + (range === 'month' ? 1 : 3), 1);
  const at = (t: number) => `${new Date(t).toISOString().slice(0, 10)}T00:00:00+05:30`;
  return [at(first), at(next - 86_400_000)];
};

/** A section that is one line on a phone until it is opened (owner reporting should not push the day's work down). */
function Fold({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  return (
    <details className="home-fold">
      <summary>
        <span className="fill">
          <span className="item-title">{title}</span>
          <span className="item-detail">{summary}</span>
        </span>
        <ChevronDownIcon label="" color="currentColor" size="small" />
      </summary>
      {children}
    </details>
  );
}

export function Home() {
  const { can, user, role } = useSession();
  const isMobile = useIsMobile();
  const options = useLeadOptions().data;
  const [layout, setLayout] = useState(loadLayout);
  const [customising, setCustomising] = useState(false);
  const [range, setRange] = useState<Range>('month');
  const [hideSetup, setHideSetup] = useState(() => localStorage.getItem('archcrm.setup.hidden') === '1');
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/api/dashboard'), refetchInterval: 60_000 });
  const overview = useQuery({ queryKey: ['dashboard', 'overview', range], queryFn: () => api<Overview>(`/api/dashboard/overview?range=${range}`), placeholderData: (prev) => prev });
  const setup = useQuery({ queryKey: ['setup'], queryFn: () => api<{ steps: Record<string, boolean> }>('/api/setup'), enabled: can('settings.workspace') });
  const recent = useHomeLists().data?.recent ?? [];

  if (query.isPending) return <Loading label={h.loading} />;
  if (!query.data) return <ErrorNotice error={query.error} />;
  const { pipelineStages, otherPipelines, newLeads, leadsByWeek, leadsBySource } = query.data;
  const o = overview.data;
  const on = (k: WidgetKey) => layout.find((w) => w.key === k)?.on !== false;
  const order = (k: WidgetKey) => layout.findIndex((w) => w.key === k);
  const isOwner = role?.key === 'owner' || role?.key === 'admin';

  const steps = setup.data?.steps;
  const stepsDone = steps ? setupOrder.filter((k) => steps[k]).length : 0;

  /* ---- Money owed to you: invoices, and what is due by payment schedule but not invoiced yet ---- */
  const owed = o?.owed;
  const owedCard = owed && on('metrics') && (
    <section className="card" aria-labelledby="home-owed">
      <h2 className="card-title" id="home-owed">{h.owed.title}</h2>
      {owed.total > 0 ? (
        <>
          <p className="home-figure">
            <span className="t-num">{inrShort(owed.invoiced)}</span> <span className="t-detail">{h.owed.invoiced}</span>
          </p>
          <p className={owed.overdue > 0 ? 't-detail t-late' : 't-detail t-good'}>{owed.overdue > 0 ? h.owed.overdue(inrShort(owed.overdue), owed.overdueCount) : h.owed.noneOverdue}</p>
          {owed.notInvoiced > 0 && <p className="t-detail home-gap">{h.owed.notInvoiced(inrShort(owed.notInvoiced), owed.notInvoicedProjects)}</p>}
        </>
      ) : (
        <p className="t-detail home-gap">{h.owed.nothing}</p>
      )}
      {can('reports.view') && can('costs.view') ? (
        <p className="home-gap"><Link className="lk" to="/app/reports?report=collections">{h.owed.see}</Link></p>
      ) : (
        <p className="home-gap"><Link className="lk" to="/app/invoices?tab=unpaid">{labels.nav.invoices}</Link></p>
      )}
    </section>
  );

  /* ---- Phone: the two money figures a contractor asks for, first thing on the screen ---- */
  const moneyCard = isMobile && (owed || o?.payable) && on('metrics') && (
    <section className="card" aria-labelledby="home-money">
      <div className="hstack">
        <h2 className="card-title fill" id="home-money">{h.owed.money}</h2>
        {owed && can('reports.view') && can('costs.view') && <Link className="lk" to="/app/reports?report=collections">{h.owed.byProject} ›</Link>}
      </div>
      <div className="home-nums">
        {owed && (
          <Link to="/app/invoices?tab=unpaid" className="home-num">
            <span className="t-detail">{h.owed.clientsOwe}</span>
            <span className="t-num">{inrShort(owed.invoiced)}</span>
            <span className={owed.overdue > 0 ? 't-detail t-late' : 't-detail'}>{owed.overdue > 0 ? h.owed.overdue(inrShort(owed.overdue), owed.overdueCount) : h.owed.invoiced}</span>
            {owed.notInvoiced > 0 && <span className="t-detail">{h.owed.plusSchedule(inrShort(owed.notInvoiced))}</span>}
          </Link>
        )}
        {o?.payable && (
          <Link to="/app/purchase/bills" className="home-num">
            <span className="t-detail">{h.owed.youOwe}</span>
            <span className="t-num">{inrShort(o.payable.owed)}</span>
            <span className={o.payable.overdueBills > 0 ? 't-detail t-late' : 't-detail'}>{h.owed.bills(o.payable.bills, o.payable.overdueBills)}</span>
          </Link>
        )}
      </div>
    </section>
  );

  /* ---- Numbers: the same four figures for a week, a month or a quarter ---- */
  const moved = o
    ? ([
        o.leads && { k: 'leads', cur: o.leads.added, prev: o.leads.addedPrev },
        o.visits && { k: 'visits', cur: o.visits.count, prev: o.visits.prev },
        o.quotes && { k: 'quotes', cur: o.quotes.value, prev: o.quotes.prevValue },
        o.booked && { k: 'booked', cur: o.booked.value, prev: o.booked.prevValue },
      ].filter(Boolean) as Array<{ k: string; cur: number; prev: number }>)
    : [];
  const up = moved.filter((m) => m.cur > m.prev).map((m) => h.n.names[m.k]!);
  const down = moved.filter((m) => m.cur < m.prev).map((m) => h.n.names[m.k]!);
  const trend = !moved.length ? '' : !down.length && up.length === moved.length ? h.n.allUp(h.n.last[range]!) : !down.length && !up.length ? h.n.allSame(h.n.last[range]!) : h.n.mixed(up, down, h.n.last[range]!);
  // The first and last day of the chosen period, so the lists these numbers open show the same records.
  const [since, until] = periodOf(range);
  const visitFilters = [
    { col: 'when', op: 'after' as const, value: since },
    { col: 'when', op: 'before' as const, value: until },
    { col: 'status', op: 'in' as const, value: [...Object.entries(labels.visits.status).filter(([k]) => k !== 'cancelled').map(([, v]) => v), labels.visits.overdue].join('|') },
  ];
  const numbersCard = o && moved.length > 0 && on('metrics') && (
    <section className="card" aria-labelledby="home-numbers">
      <div className="hstack">
        <h2 className="card-title fill" id="home-numbers">{h.n.title}</h2>
        <TextSelect label={h.rangeLabel} options={(['week', 'month', 'quarter'] as const).map((key) => ({ key, label: h.n.ranges[key]! }))} value={range} onChange={setRange} />
      </div>
      <div className="home-nums">
        {o.leads && (
          <Link to={listLink('/app/leads', { filters: [{ col: 'created', op: 'after', value: since }] })} className="home-num">
            <span className="t-num">{o.leads.added}</span>
            <span className="t-detail">{h.n.leads}</span>
          </Link>
        )}
        {o.visits && (
          <Link to={listLink('/app/site-visits?range=all', { filters: visitFilters })} className="home-num">
            <span className="t-num">{o.visits.count}</span>
            <span className="t-detail">{h.n.visits}</span>
          </Link>
        )}
        {o.quotes && (
          <p className="home-num">
            <span className="t-num">{inrShort(o.quotes.value)}</span>
            <span className="t-detail">{h.n.quotes(o.quotes.count)}</span>
          </p>
        )}
        {o.booked && (
          <p className="home-num">
            <span className="t-num">{inrShort(o.booked.value)}</span>
            <span className="t-detail">{h.n.booked(o.booked.count)}</span>
          </p>
        )}
      </div>
      {trend && <p className="t-detail home-gap">{trend}</p>}
    </section>
  );

  /* ---- Open pipeline: the total printed, then each stage of the first pipeline and a line for each other one ---- */
  const openStages = (pipelineStages ?? []).filter((st) => st.kind === 'open');
  const wonStages = (pipelineStages ?? []).filter((st) => st.kind === 'won');
  const openTotal = [...openStages, ...(otherPipelines ?? [])].reduce((s, st) => s + st.value, 0);
  const maxStage = Math.max(1, ...openStages.map((st) => st.value));
  const stageLink = (name: string) => listLink('/app/pipeline?view=list', { filters: [{ col: 'stage', op: 'in', value: name, quick: true }] });
  const stageRow = (key: string, to: string, name: string, value: number, count: number, bar: boolean) => (
    <li key={key}>
      <Link to={to} className="home-stage">
        <span className="fill">{name}</span>
        {bar && (
          <span className="bar home-stage-bar" aria-hidden="true">
            <span className="bar-fill" data-w={Math.round((value / maxStage) * 10)} />
          </span>
        )}
        <span className="t-detail home-stage-n">{count ? `${inrShort(value)} · ${count}` : '0'}</span>
      </Link>
    </li>
  );
  const pipelineCard = pipelineStages && on('pipeline') && (
    <section className="card" aria-labelledby="home-pipeline">
      <div className="hstack">
        <h2 className="card-title fill" id="home-pipeline">{h.p.title}</h2>
        <span className="t-title">{inrShort(openTotal)}</span>
      </div>
      <ul className="home-stages">
        {openStages.map((st) => stageRow(st.id, stageLink(st.name), st.name, st.value, st.count, true))}
        {(otherPipelines ?? []).map((p) => stageRow(p.id, `/app/pipeline?pipeline=${p.id}`, p.name, p.value, p.count, false))}
        {wonStages.map((st) => (
          <li key={st.id}>
            <Link to={stageLink(st.name)} className="home-stage t-good">
              <span className="fill">{h.p.booked}</span>
              <span className="home-stage-n">{`${inrShort(st.value)} · ${st.count}`}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="home-gap"><Link className="lk" to="/app/pipeline">{h.p.open}</Link></p>
    </section>
  );

  /* ---- How the business is doing (owners) ---- */
  const weeksCard = leadsByWeek && on('charts') && (
    <section className="card">
      <div className="hstack">
        <h2 className="card-title fill">{h.chartWeeks}</h2>
        <span className="t-detail">{h.weeks8}</span>
      </div>
      <ColumnChart
        narrow
        label={h.chartWeeks}
        data={leadsByWeek.map((w) => {
          const start = `${w.week}T00:00:00+05:30`;
          const end = new Date(new Date(start).getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
          return { label: weekFmt.format(new Date(start)), value: w.count, to: listLink('/app/leads', { filters: [{ col: 'created', op: 'after', value: w.week }, { col: 'created', op: 'before', value: end }] }) };
        })}
      />
    </section>
  );
  const sourcesCard = leadsBySource && on('charts') && (
    <section className="card">
      <div className="hstack">
        <h2 className="card-title fill">{h.chartSources}</h2>
        <span className="t-detail">{h.days90}</span>
      </div>
      {leadsBySource.length ? <BarChart label={h.chartSources} data={leadsBySource.map((x) => ({ label: x.source, value: x.count, to: listLink('/app/leads', { filters: [{ col: 'source', op: 'in', value: x.source, quick: true }] }) }))} /> : <p className="t-detail home-gap">{h.chartEmpty}</p>}
    </section>
  );
  const team = o?.team && o.team.length > 0 && isOwner && on('team') ? o.team : null;
  const teamTable = team && (
    <table className="ptable">
      <thead>
        <tr>
          <th>{h.colOwner}</th>
          <th className="r">{h.teamBooked}</th>
          <th className="r">{h.teamWonShort}</th>
          <th className="r">{h.teamOpenShort}</th>
        </tr>
      </thead>
      <tbody>
        {team.map((m) => (
          <tr key={m.userId}>
            <td>{m.name}</td>
            <td className="r">{inrShort(m.booked)}</td>
            <td className="r">{m.won}</td>
            <td className="r">{inrShort(m.open)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const teamCard = team && (
    <section className="card">
      <h2 className="card-title">{h.teamMonth[range]}</h2>
      {teamTable}
    </section>
  );
  const hasBiz = Boolean(weeksCard || sourcesCard || teamCard);

  const wants = (l: NonNullable<Dashboard['newLeads']>[number]) => l.service ?? '';
  const leadsShown = (newLeads ?? []).slice(0, isMobile ? 3 : 6);
  const leadsCard = newLeads && on('newLeads') && (
    <section className="card">
      <div className="hstack">
        <h2 className="card-title fill">{h.newLeads}</h2>
        <Link className="lk" to="/app/leads">{h.viewAllLeads}</Link>
      </div>
      {newLeads.length === 0 ? (
        <p className="t-detail home-gap">{h.noLeads}</p>
      ) : isMobile ? (
        <ul className="home-list">
          {leadsShown.map((l) => (
            <li key={l.id} className="item">
              <span className="item-main">
                <Link to={`/app/leads/${l.id}`} className="lk">{l.name}</Link>
                <span className="item-detail">{[l.source, l.city].filter(Boolean).join(' · ')}</span>
              </span>
              <Lozenge appearance={statusAppearance[l.status] ?? 'default'}>{labelOf(options?.statuses, l.status)}</Lozenge>
            </li>
          ))}
        </ul>
      ) : (
        <table className="ptable">
          <thead>
            <tr>
              <th>{h.colName}</th>
              <th>{h.colSource}</th>
              <th>{h.colWants}</th>
              <th>{h.colStage}</th>
            </tr>
          </thead>
          <tbody>
            {leadsShown.map((l) => (
              <tr key={l.id}>
                <td><Link to={`/app/leads/${l.id}`} className="lk">{l.name}</Link></td>
                <td>{l.source}</td>
                <td>{wants(l)}</td>
                <td><Lozenge appearance={statusAppearance[l.status] ?? 'default'}>{labelOf(options?.statuses, l.status)}</Lozenge></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
  const recentList = (
    <ul className="home-list">
      {recent.map((x) => (
        <li key={`${x.kind}-${x.id}`} className="item item-sm">
          <span className="pill">{h.recentKinds[x.kind]}</span>
          <Link to={x.href} className="lk home-recent-name">{x.title}</Link>
          <span className="t-detail">{h.since(timeAgo(x.at))}</span>
        </li>
      ))}
    </ul>
  );
  const recentCard = on('recent') && recent.length > 0 && (
    <section className="card">
      <div className="hstack">
        <h2 className="card-title fill">{h.recentTitle}</h2>
      </div>
      {recentList}
    </section>
  );

  const showToday = on('attention') || on('meetings') || on('tasks');
  const side = [
    { k: 'metrics' as WidgetKey, node: owedCard, id: 'owed' },
    { k: 'metrics' as WidgetKey, node: numbersCard, id: 'numbers' },
    { k: 'pipeline' as WidgetKey, node: pipelineCard, id: 'pipeline' },
  ]
    .filter((x) => x.node)
    .sort((a, b) => order(a.k) - order(b.k));

  return (
    <div className="home">
      <header className="hstack">
        <div className="fill">
          <p className="page-sub">{dateFmt.format(new Date())}</p>
          <h1 className="page-title">{h.greetingTime(greetingWord(), (user?.name ?? '').split(' ')[0] ?? '')}</h1>
        </div>
        <Button spacing="compact" onClick={() => setCustomising(true)}>{isMobile ? h.customiseShort : h.customise}</Button>
      </header>

      {steps && stepsDone < setupOrder.length && !hideSetup && (
        <section className="card home-setup" aria-label={h.setupProgress(stepsDone, setupOrder.length)}>
          <p className="t-title home-setup-title">{h.setupProgress(stepsDone, setupOrder.length)}</p>
          <ul className="home-setup-steps">
            {setupOrder.map((k) => (
              <li key={k} className={steps[k] ? 'ck is-done' : 'ck'} title={h.setup[k]!.about}>
                <span className="ck-dot" aria-hidden="true">{steps[k] && <CheckMarkIcon label="" size="small" color="currentColor" />}</span>
                <span>{h.setup[k]!.name}</span>
                {!steps[k] && <Link className="lk" to={setupLinks[k]}>{h.setup[k]!.action}</Link>}
              </li>
            ))}
          </ul>
          <button type="button" className="lk home-setup-hide" onClick={() => { localStorage.setItem('archcrm.setup.hidden', '1'); setHideSetup(true); }}>{h.hideSetup}</button>
        </section>
      )}

      <div className="home-top">
        <div className="home-main">
          {showToday && <TodayCard show={{ attention: on('attention'), meetings: on('meetings'), tasks: on('tasks') }} />}
          {!isMobile && leadsCard}
          {!isMobile && recentCard}
        </div>
        {/* On a phone the person's own day comes first; the money follows it. */}
        {moneyCard}
        {side.length > 0 && (
          <div className="home-side">
            {side.map((x) => (isMobile && x.id === 'owed' ? null : <div key={x.id} className="home-side-slot">{x.node}</div>))}
          </div>
        )}
      </div>

      {hasBiz && !isMobile && (
        <>
          <div className="hstack">
            <h2 className="card-title fill">{h.biz}</h2>
          </div>
          <div className="g3">
            {weeksCard}
            {sourcesCard}
            {teamCard}
          </div>
        </>
      )}
      {hasBiz && isMobile && (
        <section className="card home-folds">
          <h2 className="nav-group-title">{h.biz}</h2>
          {leadsByWeek && on('charts') && (
            <Fold title={h.chartWeeks} summary={`${h.chartWeeksSub}. ${leadsByWeek.at(-2)?.count ?? 0} last week, ${leadsByWeek.at(-1)?.count ?? 0} this week`}>
              <ColumnChart narrow label={h.chartWeeks} data={leadsByWeek.map((w) => ({ label: weekFmt.format(new Date(`${w.week}T00:00:00+05:30`)), value: w.count }))} />
            </Fold>
          )}
          {leadsBySource && on('charts') && leadsBySource.length > 0 && (
            <Fold title={h.chartSources} summary={leadsBySource.slice(0, 6).map((x) => `${x.source} ${x.count}`).join(' · ')}>
              <BarChart label={h.chartSources} data={leadsBySource.map((x) => ({ label: x.source, value: x.count }))} />
            </Fold>
          )}
          {team && (
            <Fold title={h.teamMonth[range]!} summary={team.slice(0, 2).map((m) => `${m.name}: ${inrShort(m.booked)} booked, ${m.won} won, ${inrShort(m.open)} open`).join(' · ')}>
              <div className="table-wrap">{teamTable}</div>
            </Fold>
          )}
        </section>
      )}

      {isMobile && leadsCard}
      {isMobile && on('recent') && recent.length > 0 && (
        <section className="card home-folds">
          <Fold title={h.recentTitle} summary={`${recent.slice(0, 3).map((x) => x.title).join(', ')}${recent.length > 3 ? ` and ${recent.length - 3} more` : ''}`}>
            {recentList}
          </Fold>
        </section>
      )}

      {customising && <CustomiseHome layout={layout} onSave={(l) => { saveLayoutTo(l); setLayout(l); setCustomising(false); }} onClose={() => setCustomising(false)} />}
    </div>
  );
}
