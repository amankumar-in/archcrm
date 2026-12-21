import Button, { LinkButton } from '@atlaskit/button/new';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { MoneyField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { inrShort, usePipelines } from '../../lib/deals';
import { useMembers } from '../../lib/leads';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.reports;
const sel = { menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select', spacing: 'compact' as const };
const KEYS = ['funnel', 'sources', 'acquisition', 'forecast', 'response', 'winloss', 'team', 'visits', 'collections', 'margin'] as const;
type Key = (typeof KEYS)[number];
/** Money columns the server sends as text ("Overpaid ₹32,851", "No purchases yet"). */
const NUMERIC_TEXT = new Set(['materialMargin', 'marginPct', 'balanceDue']);
type Format = 'number' | 'inr' | 'pct' | 'minutes' | 'days' | 'text' | 'date';

interface ReportData {
  key: Key;
  range: { from: string; to: string };
  previous: { from: string; to: string };
  kpis: Array<{ key: string; value: number | null; prev?: number | null; format: Format; lowerIsBetter?: boolean }>;
  chart?: { type: 'bar' | 'funnel'; format: Format; items: Array<{ label: string; value: number; secondary?: number }> };
  columns: Array<{ key: string; format: Format }>;
  rows: Array<Record<string, string | number | null>>;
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

function fmt(v: string | number | null | undefined, format: Format): string {
  if (v == null || v === '') return '—';
  if (typeof v === 'string') return v;
  switch (format) {
    case 'inr':
      return inrShort(v);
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
  const { can } = useSession();
  const [params, setParams] = useSearchParams();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const pipelines = usePipelines().data?.pipelines ?? [];
  const [todayIso] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  const keys = KEYS.filter((k) => (k !== 'margin' && k !== 'collections' && k !== 'acquisition') || can('costs.view'));
  const key = (keys as readonly string[]).includes(params.get('report') ?? '') ? (params.get('report') as Key) : 'funnel';
  const rangeKey = params.get('range') ?? 'this_month';
  const custom = rangeKey === 'custom';
  const preset = rangeFor(rangeKey, todayIso);
  const from = custom ? (params.get('from') ?? preset.from) : preset.from;
  const to = custom ? (params.get('to') ?? preset.to) : preset.to;
  const owner = params.get('owner') ?? '';
  const [spending, setSpending] = useState(false);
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
    queryKey: ['report', key, q.toString()],
    queryFn: () => api<ReportData>(`/api/reports/${key}?${q}`),
    placeholderData: keepPreviousData,
    enabled: from <= to,
  });
  const data = report.data?.key === key ? report.data : undefined;

  const rangeOptions = Object.entries(t.ranges).map(([value, label]) => ({ value, label }));
  const ownerOptions = [{ value: '', label: t.everyone }, ...members.map((m) => ({ value: m.userId, label: members.filter((x) => x.name === m.name).length > 1 ? `${m.name} (${m.email})` : m.name }))];
  const pipelineOptions = [{ value: '', label: t.allPipelines }, ...pipelines.map((p) => ({ value: p.id, label: p.name }))];

  const exportCsv = () => {
    if (!data) return;
    const cell = (v: string) => {
      const safe = /^[=+\-@]/.test(v) ? `'${v}` : v;
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const head = data.columns.map((c) => t.col[c.key] ?? c.key);
    const lines = data.rows.map((r) => data.columns.map((c) => cell(c.key === 'step' ? (t.steps[String(r[c.key])] ?? String(r[c.key])) : r[c.key] == null ? '' : String(r[c.key]))).join(','));
    const blob = new Blob([`\uFEFF${[head.map(cell).join(','), ...lines].join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${key}-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const groups = ['sales', 'team', 'money'];
  return (
    <>
      <PageHeader
        crumbs={[{ label: t.crumbs }]}
        title={t.title}
        actions={
          <span className="quick-actions no-print">
            {key === 'acquisition' && can('settings.workspace') && <Button onClick={() => setSpending(true)}>{t.spendButton}</Button>}
            <LinkButton href="/app/reports/lost">{labels.lost.openReport}</LinkButton>
            <Button onClick={exportCsv} isDisabled={!data?.rows.length}>
              {t.exportCsv}
            </Button>
            <Button onClick={() => window.print()}>{t.print}</Button>
          </span>
        }
      />
      <div className="reports">
        <nav className="report-nav no-print" aria-label={t.title}>
          {groups.map((g) => (
            <div key={g} className="report-nav-group">
              <h2 className="report-nav-title">{t.groups[g]}</h2>
              {keys
                .filter((k) => t.list[k]!.group === g)
                .map((k) => (
                  <button key={k} type="button" className={k === key ? 'report-link is-on' : 'report-link'} aria-current={k === key ? 'page' : undefined} onClick={() => set({ report: k === 'funnel' ? null : k })}>
                    {t.list[k]!.name}
                  </button>
                ))}
            </div>
          ))}
        </nav>
        <section className="report-main stack-sm">
          <div>
            <h2 className="report-title">{t.list[key]!.name}</h2>
            <p className="muted">{t.list[key]!.about}</p>
          </div>
          <div className="toolbar no-print">
            <div className="toolbar-select toolbar-view">
              <Select aria-label={t.range} options={rangeOptions} value={rangeOptions.find((o) => o.value === rangeKey)} onChange={(o) => set(o?.value === 'custom' ? { range: 'custom', from, to } : { range: o?.value === 'this_month' ? null : (o?.value ?? null), from: null, to: null })} {...sel} />
            </div>
            {custom && (
              <>
                <div className="toolbar-date">
                  <Textfield isCompact type="date" aria-label={t.from} value={from} max={to} onChange={(e) => set({ from: e.currentTarget.value })} />
                </div>
                <div className="toolbar-date">
                  <Textfield isCompact type="date" aria-label={t.to} value={to} min={from} onChange={(e) => set({ to: e.currentTarget.value })} />
                </div>
              </>
            )}
            <div className={`toolbar-select${owner ? ' is-on' : ''}`}>
              <Select aria-label={t.owner} options={ownerOptions} value={ownerOptions.find((o) => o.value === owner) ?? ownerOptions[0]} onChange={(o) => set({ owner: o?.value ?? null })} isSearchable={ownerOptions.length > 8} {...sel} />
            </div>
            {key === 'winloss' && pipelines.length > 1 && (
              <div className={`toolbar-select${pipelineId ? ' is-on' : ''}`}>
                <Select aria-label={t.pipeline} options={pipelineOptions} value={pipelineOptions.find((o) => o.value === pipelineId) ?? pipelineOptions[0]} onChange={(o) => set({ pipeline: o?.value ?? null })} {...sel} />
              </div>
            )}
            <span className="spacer" />
            {data && <span className="toolbar-note">{t.vsPrevious(niceDate(data.previous.from), niceDate(data.previous.to))}</span>}
          </div>
          <ErrorNotice error={report.error} />
          {!data ? (
            <Loading />
          ) : (
            <>
              <div className="kpi-grid">
                {data.kpis.map((k) => (
                  <KpiTile key={k.key} kpi={k} />
                ))}
              </div>
              {data.chart && data.chart.items.some((i) => i.value || i.secondary) && <Chart reportKey={key} chart={data.chart} />}
              <div className="surface">
                {data.rows.length === 0 ? (
                  <p className="muted">{t.noRows}</p>
                ) : (
                  <div className="table-wrap">
                    <table className="dtable">
                      <thead>
                        <tr>
                          {data.columns.map((c) => (
                            <th key={c.key} className={c.format !== 'text' || NUMERIC_TEXT.has(c.key) ? 'r' : undefined}>
                              {t.col[c.key] ?? c.key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.rows.map((r, i) => (
                          <tr key={i}>
                            {data.columns.map((c, ci) => {
                              const text = c.key === 'step' ? (t.steps[String(r[c.key])] ?? r[c.key]) : fmt(r[c.key], c.format);
                              return (
                                <td key={c.key} className={c.format !== 'text' || NUMERIC_TEXT.has(c.key) ? 'r num' : undefined}>
                                  {ci === 0 && typeof r._link === 'string' ? (
                                    <Link to={r._link} className="cell-main">
                                      {text}
                                    </Link>
                                  ) : (
                                    text
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
      {spending && <SpendModal onClose={() => setSpending(false)} onSaved={() => report.refetch()} />}
    </>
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
          <TextField id="spend-month" label={t.spendMonth} type="month" value={month} onChange={(m) => m && setMonth(m)} />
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

function KpiTile({ kpi }: { kpi: ReportData['kpis'][number] }) {
  const has = kpi.prev !== undefined;
  const change = has && kpi.value != null && kpi.prev != null && kpi.prev !== 0 ? Math.round(((kpi.value - kpi.prev) / Math.abs(kpi.prev)) * 100) : null;
  const good = change == null || change === 0 ? null : (change > 0) !== Boolean(kpi.lowerIsBetter);
  return (
    <div className="kpi">
      <span className="kpi-label">{t.kpi[kpi.key] ?? kpi.key}</span>
      <span className="kpi-value">{fmt(kpi.value, kpi.format)}</span>
      {has && (
        <span className={good == null ? 'kpi-sub is-flat' : good ? 'kpi-sub' : 'kpi-sub is-bad'}>
          {change != null ? (change === 0 ? t.noChange : t.change(change)) : kpi.prev ? t.noChange : t.noPrevious}
          {change != null && ` · ${fmt(kpi.prev, kpi.format)}`}
        </span>
      )}
    </div>
  );
}

function Chart({ reportKey, chart }: { reportKey: Key; chart: NonNullable<ReportData['chart']> }) {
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
      {chart.items.map((i) => (
        <div key={i.label} className={chart.type === 'funnel' ? 'chart-row is-funnel' : 'chart-row'}>
          <span className="chart-label">{chart.type === 'funnel' ? (t.steps[i.label] ?? i.label) : i.label}</span>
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
