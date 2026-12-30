import { MonthPick } from '../../components/DayPick';
import Button from '../../ui/Button';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { ErrorNotice, Loading, PageHeader, useConfirm } from '../../components/common';
import { CreatePanel } from '../../components/CreatePanel';
import { MoneyField, SelectField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { inrShort, usePipelines } from '../../lib/deals';
import { useMembers } from '../../lib/leads';
import { PeopleField, PersonSelect } from '../../components/People';
import { TextSelect } from '../../components/TextSelect';
import { DayPick } from '../../components/DayPick';
import { inr } from '../../lib/money';
import { LostBreakdown } from './LostReport';
import { labels } from '../../labels';
import { useIsMobile } from '../../shell/use-is-mobile';
import { PhoneRows } from '../purchase/parts';
import { leadValueBasis } from '../../lib/lead-value';
import { useSession } from '../../session/SessionProvider';

const t = labels.reports;
const KEYS = ['funnel', 'sources', 'acquisition', 'forecast', 'response', 'winloss', 'team', 'visits', 'collections', 'margin'] as const;
type Key = (typeof KEYS)[number];
/** Money columns the server sends as text ("Overpaid ₹32,851", "No purchases yet"). */
const NUMERIC_TEXT = new Set(['materialMargin', 'marginPct', 'balanceDue']);
type Format = 'number' | 'inr' | 'pct' | 'minutes' | 'days' | 'text' | 'date';

interface ReportData {
  key: string;
  name?: string;
  range: { from: string; to: string };
  previous?: { from: string; to: string };
  kpis: Array<{ key: string; label?: string; value: number | null; prev?: number | null; format: Format; lowerIsBetter?: boolean }>;
  chart?: { type: 'bar' | 'funnel'; format: Format; items: Array<{ label: string; value: number; secondary?: number }> };
  columns: Array<{ key: string; label?: string; format: Format }>;
  rows: Array<Record<string, string | number | null>>;
}
interface Built {
  catalogue: Array<{ key: string; label: string; measures: Array<{ key: string; label: string }>; groups: Array<{ key: string; label: string }> }>;
  saved: Array<{ id: string; name: string; createdBy: string | null; config: { source: string; measure: string; groupBy: string; chart: 'bar' | 'table' } }>;
}

/** India dates: today, and the ranges people ask for. The financial year runs April to March. */
function rangeFor(key: string, todayIso: string): { from: string; to: string } {
  const d = new Date(`${todayIso}T00:00:00Z`);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  const day = (offset: number) => iso(new Date(d.getTime() + offset * 86_400_000));
  const ymd = (yy: number, mm: number, dd: number) => iso(new Date(Date.UTC(yy, mm, dd)));
  const q = Math.floor(m / 3);
  const fy = m >= 3 ? y : y - 1;
  switch (key) {
    case 'today':
      return { from: todayIso, to: todayIso };
    case 'yesterday':
      return { from: day(-1), to: day(-1) };
    case 'this_week': {
      const back = (d.getUTCDay() + 6) % 7; // weeks start on Monday
      return { from: day(-back), to: todayIso };
    }
    case 'last_7':
      return { from: day(-6), to: todayIso };
    case 'last_30':
      return { from: day(-29), to: todayIso };
    case 'last_90':
      return { from: day(-89), to: todayIso };
    case 'last_month':
      return { from: ymd(y, m - 1, 1), to: ymd(y, m, 0) };
    case 'this_quarter':
      return { from: ymd(y, q * 3, 1), to: todayIso };
    case 'last_quarter':
      return { from: ymd(y, q * 3 - 3, 1), to: ymd(y, q * 3, 0) };
    case 'this_fy':
      return { from: ymd(fy, 3, 1), to: todayIso };
    case 'last_fy':
      return { from: ymd(fy - 1, 3, 1), to: ymd(fy, 2, 31) };
    case 'this_month':
    default:
      return { from: ymd(y, m, 1), to: todayIso };
  }
}

const niceDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function fmt(v: string | number | null | undefined, format: Format, full = false): string {
  if (v == null || v === '') return '';
  if (typeof v === 'string') return v;
  switch (format) {
    case 'inr':
      return full ? inr(v) : inrShort(v);
    case 'pct':
      return `${v}%`;
    case 'minutes':
      return t.minutes(v);
    case 'days':
      return t.days(v);
    default:
      return v.toLocaleString('en-IN');
  }
}

export function ReportsPage() {
  const isMobile = useIsMobile();
  const { can } = useSession();
  const named = useNamed();
  const [params, setParams] = useSearchParams();
  const pipelines = usePipelines().data?.pipelines ?? [];
  const [todayIso] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  const keys = KEYS.filter((k) => (k !== 'margin' && k !== 'collections' && k !== 'acquisition') || can('costs.view'));
  const key = (keys as readonly string[]).includes(params.get('report') ?? '') ? (params.get('report') as Key) : 'funnel';
  // A report from the builder: ?custom=<id>.
  const customId = params.get('custom');
  const built = useQuery({ queryKey: ['report-builder'], queryFn: () => api<Built>('/api/report-builder') });
  const saved = built.data?.saved ?? [];
  const current = customId ? saved.find((r) => r.id === customId) : undefined;
  const [building, setBuilding] = useState(false);
  const [askConfirm, confirmUi] = useConfirm();
  const rangeKey = params.get('range') ?? 'this_month';
  const custom = rangeKey === 'custom';
  const preset = rangeFor(rangeKey, todayIso);
  const from = custom ? (params.get('from') ?? preset.from) : preset.from;
  const to = custom ? (params.get('to') ?? preset.to) : preset.to;
  const owner = params.get('owner') ?? '';
  const [spending, setSpending] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const pipelineId = params.get('pipeline') ?? '';

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  const q = new URLSearchParams({ from, to });
  if (owner) q.set('owner', owner);
  if (pipelineId && key === 'winloss') q.set('pipelineId', pipelineId);
  const report = useQuery({
    queryKey: ['report', customId ?? key, q.toString()],
    queryFn: () => api<ReportData>(customId ? `/api/reports/custom/${customId}?${q}` : `/api/reports/${key}?${q}`),
    placeholderData: keepPreviousData,
    enabled: from <= to,
  });
  const data = report.data?.key === (customId ? `custom:${customId}` : key) ? report.data : undefined;

  const rangeOptions = Object.entries(t.ranges).map(([value, label]) => ({ key: value, label }));
  const pipelineOptions = [{ key: '', label: t.allPipelines }, ...pipelines.map((p) => ({ key: p.id, label: p.name }))];

  const exportCsv = () => {
    if (!data) return;
    const cell = (v: string) => {
      const safe = /^[=+\-@]/.test(v) ? `'${v}` : v;
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const head = data.columns.map((c) => c.label ?? named(t.col, c.key));
    const lines = data.rows.map((r) => data.columns.map((c) => cell(c.key === 'step' ? (t.steps[String(r[c.key])] ?? String(r[c.key])) : r[c.key] == null ? '' : String(r[c.key]))).join(','));
    const blob = new Blob([`\uFEFF${[head.map(cell).join(','), ...lines].join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${key}-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const groups = ['sales', 'team', 'money'];
  // A phone has room for the counts and their share; the step-to-step rate is in the export.
  const shownColumns = (data?.columns ?? []).filter((c) => !(isMobile && !customId && key === 'funnel' && c.key === 'fromPrevious'));
  // Across the page the client sits under the project, and an age with nothing in it takes no column, so a report
  // fits a laptop.
  const under = shownColumns.some((c) => c.key === 'project') && shownColumns.some((c) => c.key === 'client');
  // Project margin has ten figures: the ones that are part of another sit under it.
  const inside: Record<string, string[]> = !customId && key === 'margin' ? { contractValue: ['contractBeforeGst'], costs: ['purchases', 'labour'], materialMargin: ['marginPct'] } : {};
  const tucked = new Set(Object.values(inside).flat());
  const tableColumns = shownColumns.filter((c) => !tucked.has(c.key) && !(under && c.key === 'client') && !(!customId && key === 'collections' && /^d\d+$/.test(c.key) && !data?.rows.some((r) => r[c.key])));
  return (
    <>
      <PageHeader
        crumbs={[{ label: t.crumbs }]}
        title={t.title}
        actions={
          isMobile ? (
            <DropdownMenu<HTMLButtonElement>
              shouldRenderToParent
              placement="bottom-end"
              trigger={({ triggerRef, ...props }) => <button {...props} ref={triggerRef} type="button" className="btn btn-subtle btn-icon no-print" aria-label={t.more}>⋯</button>}
            >
              <DropdownItemGroup>
                {key === 'acquisition' && can('settings.workspace') && <DropdownItem onClick={() => setSpending(true)}>{t.spendButton}</DropdownItem>}
                <DropdownItem onClick={exportCsv} isDisabled={!data?.rows.length}>{t.exportCsv}</DropdownItem>
                <DropdownItem onClick={() => setScheduling(true)}>{t.schedule.button}</DropdownItem>
              </DropdownItemGroup>
            </DropdownMenu>
          ) : (
          <span className="quick-actions no-print">
            {key === 'acquisition' && can('settings.workspace') && <Button onClick={() => setSpending(true)}>{t.spendButton}</Button>}
            <Button onClick={exportCsv} isDisabled={!data?.rows.length}>
              {t.exportCsv}
            </Button>
            <Button onClick={() => window.print()}>{t.print}</Button>
            <Button onClick={() => setScheduling(true)}>{t.schedule.button}</Button>
          </span>
          )
        }
      />
      <div className="reports">
        {isMobile ? (
          <div className="report-pick no-print">
            <TextSelect
              label={t.title}
              value={customId ?? key}
              options={[...keys.map((k) => ({ key: k as string, label: t.list[k]!.name })), ...saved.map((r) => ({ key: r.id, label: r.name })), { key: 'new', label: t.newReport }]}
              onChange={(v) => (v === 'new' ? setBuilding(true) : saved.some((r) => r.id === v) ? set({ custom: v, report: null }) : set({ report: v === 'funnel' ? null : v, custom: null }))}
            />
          </div>
        ) : (
        <nav className="report-nav no-print" aria-label={t.title}>
          <div className="report-nav-group">
            <h2 className="report-nav-title">{t.myReports}</h2>
            {saved.map((r) => (
              <button key={r.id} type="button" className={r.id === customId ? 'report-link is-on' : 'report-link'} aria-current={r.id === customId ? 'page' : undefined} onClick={() => set({ custom: r.id, report: null })}>
                {r.name}
              </button>
            ))}
            <button type="button" className="report-link" onClick={() => setBuilding(true)}>
              {`+ ${t.newReport}`}
            </button>
          </div>
          {groups.map((g) => (
            <div key={g} className="report-nav-group">
              <h2 className="report-nav-title">{t.groups[g]}</h2>
              {keys
                .filter((k) => t.list[k]!.group === g)
                .map((k) => (
                  <button key={k} type="button" className={!customId && k === key ? 'report-link is-on' : 'report-link'} aria-current={!customId && k === key ? 'page' : undefined} onClick={() => set({ report: k === 'funnel' ? null : k, custom: null })}>
                    {t.list[k]!.name}
                  </button>
                ))}
            </div>
          ))}
        </nav>
        )}
        <section className="report-main stack-sm">
          <div>
            {!isMobile && <h2 className="report-title">{customId ? (current?.name ?? data?.name ?? '') : t.list[key]!.name}</h2>}
            {!customId && t.list[key]!.about && <p className="muted">{t.list[key]!.about}</p>}
            {customId && current && (
              <Button
                spacing="compact"
                appearance="subtle"
                onClick={async () => {
                  if (!(await askConfirm({ title: t.deleteReportTitle(current.name), body: t.deleteReportBody, action: t.deleteReport, danger: true }))) return;
                  await api(`/api/saved-reports/${current.id}`, { method: 'DELETE' });
                  await built.refetch();
                  set({ custom: null });
                }}
              >
                {t.deleteReport}
              </Button>
            )}
          </div>
          <div className="toolbar no-print">
            <TextSelect label={t.range} options={rangeOptions} value={rangeKey} onChange={(v) => set(v === 'custom' ? { range: 'custom', from, to } : { range: v === 'this_month' ? null : v, from: null, to: null })} />
            {custom && (
              <>
                <DayPick label={t.from} value={from} onChange={(v) => set({ from: v })} />
                <DayPick label={t.to} value={to} min={from} onChange={(v) => set({ to: v })} />
              </>
            )}
            <PersonSelect inline label={t.owner} teams extra={[{ value: '', label: t.everyone }]} value={owner ?? ''} onChange={(v) => set({ owner: v || null })} />
            {key === 'winloss' && pipelines.length > 1 && (
              <TextSelect label={t.pipeline} options={pipelineOptions} value={pipelineId} onChange={(v) => set({ pipeline: v || null })} />
            )}
            <span className="spacer" />
            {data?.previous && data.kpis.some((k) => k.prev) && <span className="toolbar-note">{t.vsPrevious(niceDate(data.previous.from), niceDate(data.previous.to))}</span>}
          </div>
          <ErrorNotice error={report.error} />
          {!data ? (
            <Loading />
          ) : (
            <>
              <div className="kpi-grid is-wrap">
                {/* The funnel's table already gives the counts and rates; only the money is not in it. */}
                {data.kpis.filter((k) => !!customId || key !== 'funnel' || k.format === 'inr').map((k) => (
                  <KpiTile key={k.key} kpi={k} />
                ))}
              </div>
              {data.chart && (customId || key !== 'winloss') && data.chart.items.some((i) => i.value || i.secondary) && <Chart reportKey={customId ? 'custom' : key} chart={data.chart} leads={(data as { drill?: Array<Array<{ id: string; name: string }>> }).drill ?? []} />}
              {/* The funnel says its counts in the chart itself. */}
              {(customId || key !== 'funnel') && <div className="surface">
                {data.rows.length === 0 ? (
                  <p className="muted">{t.noRows}</p>
                ) : isMobile ? (
                  // Six columns do not fit a phone: each line of the report is a row, its figures named under it.
                  <PhoneRows
                    rows={data.rows.map((r, i) => {
                      const cell = (c: ReportData['columns'][number]) => String((c.key === 'step' ? (t.steps[String(r[c.key])] ?? r[c.key]) : fmt(r[c.key], c.format, true)) ?? '');
                      const [first, ...rest] = shownColumns;
                      return { key: String(i), to: typeof r._link === 'string' ? r._link : undefined, title: first ? cell(first) : '', meta: rest.map((c) => (cell(c) ? `${c.label ?? named(t.col, c.key)} ${cell(c)}` : null)) };
                    })}
                  />
                ) : (
                  <div className="table-wrap">
                    <table className="dtable report-table">
                      <thead>
                        <tr>
                          {tableColumns.map((c) => (
                            <th key={c.key} className={c.format !== 'text' || NUMERIC_TEXT.has(c.key) ? 'r' : undefined}>
                              {c.label ?? named(t.col, c.key)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.rows.map((r, i) => (
                          <tr key={i}>
                            {tableColumns.map((c, ci) => {
                              const text = c.key === 'step' ? (t.steps[String(r[c.key])] ?? r[c.key]) : fmt(r[c.key], c.format, true);
                              return (
                                <td key={c.key} className={c.format !== 'text' || NUMERIC_TEXT.has(c.key) ? 'r num' : undefined}>
                                  {ci === 0 && typeof r._link === 'string' ? (
                                    <Link to={r._link} className="cell-main">
                                      {text}
                                    </Link>
                                  ) : (
                                    text
                                  )}
                                  {under && c.key === 'project' && r.client && !String(text).endsWith(String(r.client)) && <span className="cell-sub">{r.client}</span>}
                                  {(inside[c.key] ?? []).map((k) => {
                                    const part = shownColumns.find((x) => x.key === k);
                                    return part && r[k] && r[k] !== '—' ? <span key={k} className="cell-sub">{k === 'marginPct' ? fmt(r[k], part.format, true) : `${part.label ?? named(t.col, k)} ${fmt(r[k], part.format, true)}`}</span> : null;
                                  })}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>}
              {!customId && key === 'winloss' && <LostBreakdown from={from} to={to} owner={owner} />}
            </>
          )}
        </section>
      </div>
      {spending && <SpendModal onClose={() => setSpending(false)} onSaved={() => report.refetch()} />}
      {scheduling && <ScheduleModal reportKey={customId ? `custom:${customId}` : key} name={current?.name ?? t.list[key]?.name ?? ''} onClose={() => setScheduling(false)} />}
      {building && built.data && (
        <BuilderPanel
          catalogue={built.data.catalogue}
          onClose={() => setBuilding(false)}
          onSaved={async (id) => {
            await built.refetch();
            set({ custom: id, report: null });
          }}
        />
      )}
      {confirmUi}
    </>
  );
}

/** The report builder (HubSpot's custom report): records, measure, group, with a live preview for this month. */
function BuilderPanel({ catalogue, onClose, onSaved }: { catalogue: Built['catalogue']; onClose: () => void; onSaved: (id: string) => Promise<unknown> }) {
  const [v, setV] = useState({ name: '', source: catalogue[0]?.key ?? 'lead', measure: 'count', groupBy: catalogue[0]?.groups[0]?.key ?? 'month', chart: 'bar' as 'bar' | 'table' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const src = catalogue.find((c) => c.key === v.source);
  const [range] = useState(() => {
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    return { from: `${today.slice(0, 7)}-01`, to: today };
  });
  const config = { source: v.source, measure: v.measure, groupBy: v.groupBy, chart: v.chart };
  const preview = useQuery({
    queryKey: ['report-preview', config, range],
    queryFn: () => api<ReportData>('/api/report-builder/preview', { method: 'POST', json: { config, ...range } }),
    placeholderData: keepPreviousData,
  });
  return (
    <CreatePanel title={t.builderTitle} onClose={onClose}>
      {() => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              const res = await api<{ report: { id: string } }>('/api/saved-reports', { method: 'POST', json: { name: v.name, config } });
              toast(t.builderSaved(v.name), { kind: 'success' });
              await onSaved(res.report.id);
              onClose();
            } catch (err) {
              setError(err as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <ErrorNotice error={error} />
          <TextField id="rb-name" label={t.builderName} value={v.name} onChange={(name) => setV({ ...v, name })} />
          <SelectField
            id="rb-source"
            label={t.builderSource}
            options={catalogue.map((c) => ({ key: c.key, label: c.label }))}
            value={v.source}
            onChange={(source) => {
              const next = catalogue.find((c) => c.key === source);
              setV({ ...v, source: source ?? 'lead', measure: 'count', groupBy: next?.groups[0]?.key ?? 'month' });
            }}
          />
          <SelectField id="rb-measure" label={t.builderMeasure} options={(src?.measures ?? []).map((m) => ({ key: m.key, label: m.label }))} value={v.measure} onChange={(measure) => setV({ ...v, measure: measure ?? 'count' })} />
          <SelectField id="rb-group" label={t.builderGroup} options={(src?.groups ?? []).map((g) => ({ key: g.key, label: g.label }))} value={v.groupBy} onChange={(groupBy) => setV({ ...v, groupBy: groupBy ?? 'month' })} />
          <SelectField id="rb-chart" label={t.builderChart} options={Object.entries(t.builderCharts).map(([key, label]) => ({ key, label }))} value={v.chart} onChange={(chart) => setV({ ...v, chart: (chart as 'bar' | 'table') ?? 'bar' })} />
          <fieldset className="fieldset">
            <legend>{t.builderPreview}</legend>
            <ErrorNotice error={preview.error} />
            {preview.data && (preview.data.rows.length ? (
              <table className="dtable">
                <tbody>
                  {preview.data.rows.slice(0, 8).map((r, i) => (
                    <tr key={i}>
                      <td>{String(r.group)}</td>
                      <td className="r num">{fmt(r.value, preview.data!.columns[1]?.format ?? 'number')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">{t.noRows}</p>
            ))}
          </fieldset>
          <div className="create-foot">
            <Button appearance="subtle" onClick={onClose}>
              {labels.common.cancel}
            </Button>
            <Button appearance="primary" type="submit" isLoading={busy} isDisabled={!v.name.trim()}>
              {t.builderSave}
            </Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}

/** Enter what each source cost in a month (HubSpot's ad spend; here typed in until the ad accounts send it). */
function SpendModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => unknown }) {
  const [month, setMonth] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7));
  const q = useQuery({ queryKey: ['marketing-spend', month], queryFn: () => api<{ spend: Array<{ source: string; amount: number }>; sources: Array<{ key: string; label: string }> }>(`/api/marketing-spend?month=${month}`) });
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const value = (key: string) => edits[`${month}|${key}`] ?? String(q.data?.spend.find((x) => x.source === key)?.amount ?? '');
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{t.spendTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error ?? q.error} />
          <p className="muted">{t.spendIntro}</p>
          <MonthPick id="spend-month" label={t.spendMonth} value={month} onChange={setMonth} />
          <div className="form-grid">
            {(q.data?.sources ?? []).map((src) => (
              <MoneyField key={src.key} id={`spend-${src.key}`} label={src.label} value={value(src.key)} onChange={(v) => setEdits({ ...edits, [`${month}|${src.key}`]: v })} />
            ))}
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const items = Object.entries(edits)
                .filter(([k]) => k.startsWith(`${month}|`))
                .map(([k, v]) => ({ source: k.split('|')[1]!, amount: Number(v.replace(/[^0-9.]/g, '')) || 0 }));
              await api('/api/marketing-spend', { method: 'PUT', json: { month, items } });
              toast(t.spendSaved, { kind: 'success' });
              await onSaved();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Sums of lead values say whether they are before or with GST, as set in Organization details. */
const ofLeads = new Set(['bookedValue', 'avgDeal', 'openValue', 'weighted', 'commit']);
function useNamed() {
  const { workspace } = useSession();
  return (names: Record<string, string>, key: string) => (ofLeads.has(key) ? `${names[key] ?? key}, ${leadValueBasis(workspace)}` : (names[key] ?? key));
}

function KpiTile({ kpi }: { kpi: ReportData['kpis'][number] }) {
  const named = useNamed();
  const change = kpi.prev !== undefined && kpi.value != null && kpi.prev != null && kpi.prev !== 0 ? Math.round(((kpi.value - kpi.prev) / Math.abs(kpi.prev)) * 100) : null;
  const good = change == null || change === 0 ? null : (change > 0) !== Boolean(kpi.lowerIsBetter);
  return (
    <div className="kpi">
      <span className="kpi-label">{kpi.label ?? named(t.kpi, kpi.key)}</span>
      <span className="kpi-value">{fmt(kpi.value, kpi.format) || '—'}</span>
      {change != null && (
        <span className={good == null ? 'kpi-sub is-flat' : good ? 'kpi-sub' : 'kpi-sub is-bad'}>
          {change === 0 ? t.noChange : `${t.change(change)} · ${fmt(kpi.prev, kpi.format)}`}
        </span>
      )}
    </div>
  );
}

function Chart({ reportKey, chart, leads }: { reportKey: string; chart: NonNullable<ReportData['chart']>; leads: Array<Array<{ id: string; name: string }>> }) {
  /** The funnel step whose leads are listed. */
  const [step, setStep] = useState<number | null>(null);
  const max = Math.max(1, ...chart.items.map((i) => Math.max(i.value, i.secondary ?? 0)));
  const hasSecondary = chart.items.some((i) => i.secondary !== undefined);
  return (
    <div className="surface stack-sm">
      {hasSecondary && (
        <p className="chart-legend">
          <span className="legend-swatch" />
          {t.legendPrimary[reportKey]}
          <span className="legend-swatch is-secondary" />
          {t.legendSecondary[reportKey]}
        </p>
      )}
      {chart.type === 'funnel' && <p className="muted">{t.funnelNote}</p>}
      {chart.type === 'funnel' ? chart.items.map((i, n) => {
        // Each step is drawn as wide as the share that reached it, centred, so the narrowing is the funnel.
        const width = (i.value / max) * 100;
        const before = chart.items[n - 1]?.value;
        return (
          <Fragment key={i.label}>
          <button type="button" className="chart-row is-funnel chart-press" aria-expanded={step === n} onClick={() => setStep(step === n ? null : n)}>
            <span className="chart-label">{t.steps[i.label] ?? i.label}</span>
            <svg className="funnel-bar" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label={`${t.steps[i.label] ?? i.label} ${fmt(i.value, chart.format)}`}>
              <rect x={(100 - width) / 2} width={width} height="10" />
            </svg>
            <span className="num">
              {fmt(i.value, chart.format)}
              {before ? <span className="cell-sub">{`${Math.round((i.value / before) * 100)}%`}</span> : null}
            </span>
          </button>
          {step === n && <p className="chart-leads">{(leads[n] ?? []).map((l) => <Link key={l.id} to={`/app/leads/${l.id}`}>{l.name}</Link>)}</p>}
          </Fragment>
        );
      }) : chart.items.filter((i) => reportKey !== 'team' || i.value > 0).map((i) => (
        <div key={i.label} className="chart-row">
          <span className="chart-label">{i.label}</span>
          <span className="fbar">
            <meter className="bar-meter" min={0} max={max} value={i.value} aria-label={`${i.label} ${fmt(i.value, chart.format)}`} />
            {i.secondary !== undefined && <meter className="bar-meter is-weighted" min={0} max={max} value={i.secondary} aria-label={`${i.label} ${fmt(i.secondary, chart.format)}`} />}
          </span>
          <span className="num">
            {fmt(i.value, chart.format)}
            {i.secondary !== undefined && <span className="cell-sub">{fmt(i.secondary, chart.format)}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

interface Schedule { id: string; frequency: 'daily' | 'weekly' | 'monthly'; recipients: string[]; createdBy: string; byName: string | null }

/** Schedule this report by e-mail (HubSpot's report subscriptions, Zoho Analytics' e-mail schedules). */
function ScheduleModal({ reportKey, name, onClose }: { reportKey: string; name: string; onClose: () => void }) {
  const s = t.schedule;
  const { user } = useSession();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const list = useQuery({ queryKey: ['report-schedules', reportKey], queryFn: () => api<{ schedules: Schedule[]; emailReady: boolean }>(`/api/report-schedules?report=${encodeURIComponent(reportKey)}`) });
  const [frequency, setFrequency] = useState<string>('weekly');
  const [recipients, setRecipients] = useState<string[]>(user ? [user.id] : []);
  const [error, setError] = useState<Error | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      await list.refetch();
    } catch (e) {
      setError(e as Error);
    }
  };
  const who = (ids: string[]) => ids.map((id) => members.find((m) => m.userId === id)?.name).filter(Boolean).join(', ');
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{s.title(name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <p>{s.intro}</p>
        {list.data && !list.data.emailReady && <p className="text-warning schedule-note">{s.noEmail}</p>}
        <ErrorNotice error={error} />
        {(list.data?.schedules ?? []).length > 0 && <h3 className="schedule-sub">{s.existing}</h3>}
        {list.isPending ? (
          <Loading />
        ) : (list.data?.schedules ?? []).length === 0 ? null : (
          <ul className="schedule-list">
            {list.data!.schedules.map((x) => (
              <li key={x.id} className="schedule-row">
                <span className="schedule-main">
                  <span>{s.frequencies[x.frequency]}</span>
                  <span className="muted">{[who(x.recipients), x.byName ? s.by(x.byName) : null].filter(Boolean).join(' · ')}</span>
                </span>
                {list.data!.emailReady && (
                  <Button spacing="compact" onClick={() => void run(async () => { const r = await api<{ sent: number }>(`/api/report-schedules/${x.id}/send`, { method: 'POST' }); toast(s.sentNow(r.sent)); })}>
                    {s.sendNow}
                  </Button>
                )}
                <Button spacing="compact" appearance="subtle" onClick={() => void run(() => api(`/api/report-schedules/${x.id}`, { method: 'DELETE' }))}>
                  {s.remove}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="form-grid">
          <SelectField id="sch-frequency" label={s.frequency} options={Object.entries(s.frequencies).map(([key, label]) => ({ key, label }))} value={frequency} onChange={(v) => setFrequency(v ?? 'weekly')} />
          <PeopleField id="sch-recipients" label={s.recipients} value={recipients} onChange={setRecipients} hint={s.figuresNote} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.close}</Button>
        <Button appearance="primary" isDisabled={recipients.length === 0} onClick={() => void run(async () => { await api('/api/report-schedules', { method: 'POST', json: { reportKey, frequency, recipients } }); toast(s.added); })}>
          {s.add}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
