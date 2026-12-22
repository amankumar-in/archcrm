import { useEffect, useRef, type ReactNode } from 'react';

/** Sections of a page or a window: words in a row, a line under the open one. Every tab bar in the app is this. */
export function Tabs<K extends string>({ label, tabs, value, onChange }: { /** Read out; not shown. */ label: string; tabs: Array<{ key: K; label: ReactNode; /** How many are inside; nothing is shown for none. */ count?: number }>; value: K; onChange: (key: K) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  // On a phone the open tab may sit past the edge: bring it in, moving only the row and not the page.
  useEffect(() => {
    const open = bar.current?.querySelector<HTMLElement>('[aria-selected=true]');
    if (bar.current && open) bar.current.scrollLeft = open.offsetLeft - (bar.current.clientWidth - open.offsetWidth) / 2;
  }, [value]);
  return (
    <div ref={bar} className="tabs tabs-line tabs-scroll" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={t.key === value} className="tab" onClick={() => onChange(t.key)}>
          {t.label}
          {t.count ? <span className="tab-n">{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
