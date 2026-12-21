// Zoho's list view picker ("All Bills ▾"), shared by every money list: one button naming the current view, opening the
// views with their counts. It replaces rows of chips, so lists look the same and fit a phone.
import Button from '@atlaskit/button/new';
import { DropdownItemCheckbox, DropdownItemCheckboxGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';

export interface View {
  key: string;
  label: string;
  count?: number;
}

export function ViewPicker({ label, views, active, onChange }: { label: string; views: View[]; active: string; onChange: (key: string) => void }) {
  const current = views.find((v) => v.key === active) ?? views[0];
  return (
    <DropdownMenu<HTMLButtonElement>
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
      <DropdownItemCheckboxGroup id="views" title={label}>
        {views.map((v) => (
          <DropdownItemCheckbox key={v.key} id={v.key} isSelected={v.key === active} onClick={() => onChange(v.key)}>
            <span className="view-picker-item">
              <span>{v.label}</span>
              {v.count !== undefined && <span className="muted">{v.count}</span>}
            </span>
          </DropdownItemCheckbox>
        ))}
      </DropdownItemCheckboxGroup>
    </DropdownMenu>
  );
}
