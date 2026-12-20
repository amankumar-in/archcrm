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

export function ColumnChart({ data, label, narrow = false }: { data: Array<{ label: string; value: number }>; label: string; narrow?: boolean }) {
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
            <rect className="chart-bar" x={x} y={top + plotH - h} width={barW} height={Math.max(h, d.value ? 2 : 0)} rx={2}>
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

export function BarChart({ data, label, format = String, colours = false }: { data: Array<{ label: string; value: number; note?: string; won?: boolean }>; label: string; format?: (n: number) => string; colours?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="bar-chart" aria-label={label}>
      {data.map((d, i) => (
        <li key={d.label} className="bar-chart-row">
          <span className="bar-chart-label">
            {colours && <span className={`series-dot ${d.won ? 's-won' : seriesClass(i)}`} aria-hidden="true" />}
            {d.label}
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
