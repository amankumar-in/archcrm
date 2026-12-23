// Zoho's list view picker ("All Bills ▾"), shared by every money list: one button naming the current view, opening the
// views with their counts. It replaces rows of chips, so lists look the same and fit a phone.
import Button from '../ui/Button';
import { DropdownItemRadio, DropdownItemRadioGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { ChevronDownIcon } from '../ui/icons';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

export interface View {
  key: string;
  label: string;
  count?: number;
}

/** The views people saved on this list. A list with its own picker or switch shows them there, so there is one place to choose what to see. */
export interface SavedChoices {
  views: Array<{ key: string; label: string; own?: string }>;
  active: string | null;
  open: (key: string | null) => void;
  /** What the list's own picker shows now, kept with a view when it is saved. */
  setOwn: (key: string) => void;
}
export const SavedViewsContext = createContext<SavedChoices | null>(null);

function useSaved(views: View[], active: string, onChange: (key: string) => void) {
  const saved = useContext(SavedViewsContext);
  const now = saved?.views.find((v) => v.key === saved.active);
  const started = useRef(false);
  useEffect(() => {
    saved?.setOwn(active);
  }, [saved, active]);
  useEffect(() => {
    if (!saved || !now) return;
    const fromLink = !started.current && active !== views[0]?.key && active !== now.own;
    started.current = true;
    // A link to one of the list's own views wins over the saved view left open last time.
    if (fromLink) saved.open(null);
    else if (now.own && now.own !== active && views.some((v) => v.key === now.own)) onChange(now.own);
    // Only when another saved view opens: choosing one of the list's own closes the saved one first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now?.key]);
  const pick = (key: string) => {
    if (saved?.views.some((v) => v.key === key)) return saved.open(key);
    if (saved?.active) saved.open(null);
    onChange(key);
  };
  return { all: [...views, ...(saved?.views ?? [])] as View[], current: now?.key ?? active, pick };
}

/** Two or three views side by side, with the saved ones after them. */
export function ViewSwitch({ label, views, active, onChange }: { label: string; views: View[]; active: string; onChange: (key: string) => void }) {
  const { all, current, pick } = useSaved(views, active, onChange);
  return (
    <div className="seg" role="group" aria-label={label}>
      {all.map((v) => (
        <button key={v.key} type="button" aria-pressed={current === v.key} className={current === v.key ? 'is-on' : undefined} onClick={() => pick(v.key)}>
          {v.label}
          {Boolean(v.count) && <span className="visit-count">{v.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function ViewPicker({ label, views: own, active: ownActive, onChange }: { label: string; views: View[]; active: string; onChange: (key: string) => void }) {
  const { all: views, current: active, pick } = useSaved(own, ownActive, onChange);
  const current = views.find((v) => v.key === active) ?? views[0];
  // Choosing a view is the whole job, so the list of them closes on it.
  const [open, setOpen] = useState(false);
  return (
    <DropdownMenu<HTMLButtonElement>
      isOpen={open}
      onOpenChange={(e) => setOpen(e.isOpen)}
      placement="bottom-start"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        <Button {...props} ref={triggerRef} iconAfter={ChevronDownIcon} aria-label={`${label}: ${current?.label ?? ''}`}>
          <span className="view-picker-label">
            {current?.label}
            {current?.count !== undefined && <span className="stage-tab-count">{current.count}</span>}
          </span>
        </Button>
      )}
    >
      <DropdownItemRadioGroup id="views" title={label}>
        {views.map((v) => (
          <DropdownItemRadio key={v.key} id={v.key} isSelected={v.key === active} onClick={() => { setOpen(false); pick(v.key); }}>
            <span className="view-picker-item">
              <span>{v.label}</span>
              {v.count !== undefined && <span className="muted">{v.count}</span>}
            </span>
          </DropdownItemRadio>
        ))}
      </DropdownItemRadioGroup>
    </DropdownMenu>
  );
}
