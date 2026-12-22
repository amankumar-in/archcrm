// A labelled button that opens a short menu ("Send ▾", "PDF ▾", "Convert ▾"), as Zoho groups record actions.
import type { ComponentType } from 'react';
import type { NewCoreIconProps } from '../ui/icons';
import Button from '../ui/Button';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { ChevronDownIcon } from '../ui/icons';

type IconType = ComponentType<NewCoreIconProps>;
type Item = { label: string; icon?: IconType; onClick: () => unknown } | false | null | undefined | '';

export function MenuButton({ label, items, iconBefore, isDisabled, appearance, spacing }: { label: string; items: Item[]; iconBefore?: IconType; isDisabled?: boolean; appearance?: 'subtle'; spacing?: 'compact' }) {
  const list = items.filter((x): x is Exclude<Item, false | null | undefined | ''> => Boolean(x));
  if (!list.length) return null;
  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        <Button {...props} ref={triggerRef} appearance={appearance} spacing={spacing} iconBefore={iconBefore} isDisabled={isDisabled} iconAfter={ChevronDownIcon}>
          {label}
        </Button>
      )}
    >
      <DropdownItemGroup>
        {list.map((x) => (
          <DropdownItem key={x.label} elemBefore={x.icon && <x.icon label="" size="small" />} onClick={() => void x.onClick()}>
            {x.label}
          </DropdownItem>
        ))}
      </DropdownItemGroup>
    </DropdownMenu>
  );
}
