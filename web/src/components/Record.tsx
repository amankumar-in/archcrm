import Button from '@atlaskit/button/new';
import { useState } from 'react';
import { labels } from '../labels';
import { IconButton } from '@atlaskit/button/new';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ShowMoreHorizontalIcon from '@atlaskit/icon/core/show-more-horizontal';
import type { ReactNode } from 'react';

/**
 * Stage path across the top of a record (approved design `.path`, Salesforce path). As in Salesforce, clicking a step
 * selects it and the button beside the path moves the record there; with nothing selected it completes the current step.
 */
export function PathBar({ steps, current, onSelect, label, visited }: { steps: Array<{ key: string; label: string }>; current: string; onSelect?: (key: string) => void; label: string; visited?: string[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const at = steps.findIndex((s) => s.key === current);
  const target = picked && picked !== current ? picked : null;
  const next = steps[at + 1];
  return (
    <div className="path-wrap">
      <ol className="path" aria-label={label}>
        {steps.map((s, i) => {
          // Earlier steps are ticked only if the record really went through them; skipped ones stay plain.
          const state = i < at ? (!visited || visited.includes(s.key) ? 'is-done' : 'is-skipped') : i === at ? 'is-current' : '';
          return (
            <li key={s.key} className={`path-step ${state}${s.key === target ? ' is-picked' : ''}`} aria-current={i === at ? 'step' : undefined}>
              {onSelect ? (
                <button type="button" aria-pressed={s.key === target} onClick={() => setPicked(s.key === picked ? null : s.key)}>
                  {s.label}
                </button>
              ) : (
                <span>{s.label}</span>
              )}
            </li>
          );
        })}
      </ol>
      {onSelect && (target || next) && (
        <Button
          appearance="primary"
          onClick={() => {
            const to = target ?? next!.key;
            setPicked(null);
            onSelect(to);
          }}
        >
          {target ? labels.record.markCurrent : labels.record.markComplete}
        </Button>
      )}
    </div>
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

/** The "…" button at the end of a record's actions, for rarer actions such as Delete (Jira, HubSpot). */
export function MoreActions({ items, label }: { items: Array<{ label: string; onClick: () => void } | false | null | undefined>; label: string }) {
  const list = items.filter((x): x is { label: string; onClick: () => void } => Boolean(x));
  if (list.length === 0) return null;
  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreHorizontalIcon} label={label} />}
    >
      <DropdownItemGroup>
        {list.map((x) => (
          <DropdownItem key={x.label} onClick={x.onClick}>
            {x.label}
          </DropdownItem>
        ))}
      </DropdownItemGroup>
    </DropdownMenu>
  );
}
