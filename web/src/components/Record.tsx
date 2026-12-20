import type { ReactNode } from 'react';

/** Stage path across the top of a record (approved design `.path`, Salesforce path). */
export function PathBar({ steps, current, onSelect, label }: { steps: Array<{ key: string; label: string }>; current: string; onSelect?: (key: string) => void; label: string }) {
  const at = steps.findIndex((s) => s.key === current);
  return (
    <ol className="path" aria-label={label}>
      {steps.map((s, i) => {
        const state = i < at ? 'is-done' : i === at ? 'is-current' : '';
        return (
          <li key={s.key} className={`path-step ${state}`} aria-current={i === at ? 'step' : undefined}>
            {onSelect && i !== at ? (
              <button type="button" onClick={() => onSelect(s.key)}>
                {s.label}
              </button>
            ) : (
              <span>{s.label}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Tabs under a record header with a blue underline on the open one (approved design `.tabs`). */
export function RecordTabs<K extends string>({ tabs, active, onChange, label }: { tabs: Array<{ key: K; label: string; count?: number }>; active: K; onChange: (k: K) => void; label: string }) {
  return (
    <div className="rtabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={t.key === active} className={t.key === active ? 'rtab is-active' : 'rtab'} onClick={() => onChange(t.key)}>
          {t.count !== undefined ? `${t.label} (${t.count})` : t.label}
        </button>
      ))}
    </div>
  );
}

/** Two columns: the open tab on the left, a summary column on the right (approved design `.grid-main`). */
export function RecordLayout({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="record-grid">
      <div className="stack-sm record-main">{main}</div>
      <aside className="stack-sm record-side">{side}</aside>
    </div>
  );
}
