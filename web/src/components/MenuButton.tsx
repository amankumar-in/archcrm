// A labelled button that opens a short menu ("Send ▾", "PDF ▾", "Convert ▾"), as Zoho groups record actions.
import Button from '@atlaskit/button/new';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';

type Item = { label: string; onClick: () => void } | false | null | undefined;

export function MenuButton({ label, items }: { label: string; items: Item[] }) {
  const list = items.filter((x): x is { label: string; onClick: () => void } => Boolean(x));
  if (!list.length) return null;
  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        <Button {...props} ref={triggerRef} iconAfter={ChevronDownIcon}>
          {label}
        </Button>
      )}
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
