// Zoho's list view picker ("All Bills ▾"), shared by every money list: one button naming the current view, opening the
// views with their counts. It replaces rows of chips, so lists look the same and fit a phone.
import Button from '../ui/Button';
import { DropdownItemRadio, DropdownItemRadioGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { ChevronDownIcon } from '../ui/icons';
import { useState } from 'react';

export interface View {
  key: string;
  label: string;
  count?: number;
}

export function ViewPicker({ label, views, active, onChange }: { label: string; views: View[]; active: string; onChange: (key: string) => void }) {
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
          <DropdownItemRadio key={v.key} id={v.key} isSelected={v.key === active} onClick={() => { setOpen(false); onChange(v.key); }}>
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
