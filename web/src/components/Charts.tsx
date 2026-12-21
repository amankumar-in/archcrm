import { Link, useNavigate } from 'react-router';
/**
 * Report charts drawn as SVG, styled from ADS tokens in charts.css (HubSpot report cards).
 * Columns for a series over time, horizontal bars for a breakdown by category.
 */

/** A top value that splits into four whole, round steps (4, 8, 20, 40, 100…). */
const nice = (max: number) => {
  const raw = Math.max(1, max / 4);
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * p).find((x) => x >= raw) ?? p * 10;
  return step * 4;
};

export function ColumnChart({ data, label, narrow = false }: { data: Array<{ label: string; value: number; to?: string }>; label: string; narrow?: boolean }) {
  // A bar with a link opens the records behind it (HubSpot's drill-down).
  const navigate = useNavigate();
  // A narrower drawing on phones keeps the labels readable once the chart is scaled to the screen.
  const W = narrow ? 360 : 600;
  const H = 220;
  const left = 32;
  const bottom = 28;
  const top = 12;
  const max = nice(Math.max(1, ...data.map((d) => d.value)));
  const plotH = H - bottom - top;
  const slot = (W - left) / Math.max(1, data.length);
  const barW = Math.min(44, slot * 0.6);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => {
        const y = top + plotH - (t / max) * plotH;
        return (
          <g key={t}>
            <line className="chart-grid" x1={left} x2={W} y1={y} y2={y} />
            <text className="chart-axis" x={left - 6} y={y + 4} textAnchor="end">
              {t}
            </text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const h = (d.value / max) * plotH;
        const x = left + i * slot + (slot - barW) / 2;
        return (
          <g key={d.label}>
            <rect
              className={d.to ? 'chart-bar is-link' : 'chart-bar'}
              x={x}
              y={top + plotH - h}
              width={barW}
              height={Math.max(h, d.value ? 2 : 0)}
              rx={2}
              role={d.to ? 'link' : undefined}
              tabIndex={d.to ? 0 : undefined}
              aria-label={d.to ? `${d.label}: ${d.value}` : undefined}
              onClick={d.to ? () => navigate(d.to!) : undefined}
              onKeyDown={d.to ? (e) => e.key === 'Enter' && navigate(d.to!) : undefined}
            >
              <title>{`${d.label}: ${d.value}`}</title>
            </rect>
            {d.value > 0 && (
              <text className="chart-value" x={x + barW / 2} y={top + plotH - h - 4} textAnchor="middle">
                {d.value}
              </text>
            )}
            {(!narrow || i % 2 === (data.length - 1) % 2) && (
              <text className="chart-axis" x={x + barW / 2} y={H - 8} textAnchor="middle">
                {d.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** The categorical colour class for the nth series or stage, cycling through six. */
export const seriesClass = (i: number) => `s-${(i % 6) + 1}`;

export function BarChart({ data, label, format = String, colours = false }: { data: Array<{ label: string; value: number; note?: string; won?: boolean; to?: string }>; label: string; format?: (n: number) => string; colours?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="bar-chart" aria-label={label}>
      {data.map((d, i) => (
        <li key={d.label} className="bar-chart-row">
          <span className="bar-chart-label">
            {colours && <span className={`series-dot ${d.won ? 's-won' : seriesClass(i)}`} aria-hidden="true" />}
            {d.to ? <Link to={d.to}>{d.label}</Link> : d.label}
          </span>
          <meter className={colours ? `bar-chart-meter ${d.won ? 's-won' : seriesClass(i)}` : 'bar-chart-meter'} min={0} max={max} value={d.value} aria-label={`${d.label}: ${format(d.value)}`} />
          <span className="bar-chart-value">
            <strong>{format(d.value)}</strong>
            {d.note && <span className="muted">{` · ${d.note}`}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A small trend line for a KPI card (HubSpot, Salesforce dashboards). */
export function Sparkline({ values, label, tone = 'up' }: { values: number[]; label: string; tone?: 'up' | 'down' | 'flat' }) {
  const W = 96;
  const H = 32;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? W / (values.length - 1) : W;
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(H - 2 - (v / max) * (H - 6)).toFixed(1)}`).join(' ');
  return (
    <svg className={`spark spark-${tone}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <polyline points={`0,${H} ${pts} ${W},${H}`} className="spark-fill" />
      <polyline points={pts} className="spark-line" />
    </svg>
  );
}

/** Share of a whole by category, with the total in the middle and a table of counts and shares beside it. */
export function Donut({ data, label, centre, centreLabel }: { data: Array<{ label: string; value: number }>; label: string; centre: string; centreLabel: string }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const R = 60;
  const C = 2 * Math.PI * R;
  const starts = data.map((_, i) => data.slice(0, i).reduce((a, d) => a + (d.value / total) * C, 0));
  return (
    <div className="donut">
      <svg className="donut-svg" viewBox="0 0 160 160" role="img" aria-label={label}>
        <circle cx="80" cy="80" r={R} className="donut-track" />
        {data.map((d, i) => {
          const len = (d.value / total) * C;
          return (
            <circle key={d.label} cx="80" cy="80" r={R} className={`donut-seg ${seriesClass(i)}`} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-starts[i]!} transform="rotate(-90 80 80)">
              <title>{`${d.label}: ${d.value}`}</title>
            </circle>
          );
        })}
        <text x="80" y="78" textAnchor="middle" className="donut-total">
          {centre}
        </text>
        <text x="80" y="98" textAnchor="middle" className="donut-caption">
          {centreLabel}
        </text>
      </svg>
      <table className="donut-table">
        <tbody>
          {data.map((d, i) => (
            <tr key={d.label}>
              <td>
                <span className={`series-dot ${seriesClass(i)}`} aria-hidden="true" /> {d.label}
              </td>
              <td className="num">{d.value}</td>
              <td className="num muted">{`${Math.round((d.value / total) * 100)}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Two series side by side per period (this year against last year). */
export function GroupedColumns({ labels: names, series, label }: { labels: string[]; series: Array<{ name: string; values: number[] }>; label: string }) {
  const W = 600;
  const H = 230;
  const left = 32;
  const bottom = 30;
  const top = 12;
  const max = nice(Math.max(1, ...series.flatMap((s) => s.values)));
  const plotH = H - bottom - top;
  const slot = (W - left) / Math.max(1, names.length);
  const barW = Math.min(18, (slot * 0.7) / series.length);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  return (
    <div className="gcols">
      <div className="gcols-legend">
        {series.map((s, i) => (
          <span key={s.name}>
            <span className={`series-dot ${seriesClass(i === 0 ? 0 : 3)}`} aria-hidden="true" /> {s.name}
          </span>
        ))}
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {ticks.map((tk) => {
          const y = top + plotH - (tk / max) * plotH;
          return (
            <g key={tk}>
              <line className="chart-grid" x1={left} x2={W} y1={y} y2={y} />
              <text className="chart-axis" x={left - 6} y={y + 4} textAnchor="end">
                {tk}
              </text>
            </g>
          );
        })}
        {names.map((n, i) => (
          <g key={n}>
            {series.map((s, j) => {
              const v = s.values[i] ?? 0;
              const h = (v / max) * plotH;
              const x = left + i * slot + (slot - barW * series.length) / 2 + j * barW;
              return (
                <rect key={s.name} className={`chart-bar ${seriesClass(j === 0 ? 0 : 3)}`} x={x} y={top + plotH - h} width={barW - 2} height={Math.max(h, v ? 2 : 0)} rx={2}>
                  <title>{`${n} · ${s.name}: ${v}`}</title>
                </rect>
              );
            })}
            <text className="chart-axis" x={left + i * slot + slot / 2} y={H - 10} textAnchor="middle">
              {n}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Funnel by stage: bars narrowing from the first stage, with the count reached and conversion from the first. */
export function Funnel({ data, label, format }: { data: Array<{ label: string; reached: number; value: number; won?: boolean }>; label: string; format: (n: number) => string }) {
  const first = Math.max(1, data[0]?.reached ?? 1);
  return (
    <div className="funnel" role="img" aria-label={label}>
      {data.map((d, i) => (
        <div key={d.label} className="funnel-row">
          <div className="funnel-bar-wrap">
            <meter className={`funnel-bar ${d.won ? 's-won' : seriesClass(i)}`} min={0} max={first} value={Math.max(d.reached, first * 0.08)} aria-label={`${d.label}: ${d.reached}`} />
            <span className="funnel-count">{d.reached}</span>
          </div>
          <span className="funnel-label">
            <span className={`series-dot ${d.won ? 's-won' : seriesClass(i)}`} aria-hidden="true" /> {d.label}
          </span>
          <span className="num">{format(d.value)}</span>
          <span className="num muted">{i === 0 ? '—' : `${Math.round((d.reached / first) * 100)}%`}</span>
        </div>
      ))}
    </div>
  );
}
