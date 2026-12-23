import EmptyState from '@atlaskit/empty-state';
import Textfield from '@atlaskit/textfield';
import { useState, type ComponentProps } from 'react';
import { labels } from '../labels';
import { useIsMobile } from '../shell/use-is-mobile';
import Button, { IconButton } from '../ui/Button';
import { CrossIcon, SearchIcon } from '../ui/icons';

/** A list the search found nothing in: what was searched for, and the way back. */
export function NoSearchMatch({ q, onClear }: { q: string; onClear: () => void }) {
  return <EmptyState header={labels.common.noSearch(q)} primaryAction={<Button onClick={onClear}>{labels.common.clearSearch}</Button>} />;
}

/** The search of a list. A box on a computer; on a phone an icon in the list's own row, and a line of its own while in use. */
export function ListSearch(props: ComponentProps<typeof Textfield>) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(Boolean(props.value));
  const label = String(props['aria-label'] ?? props.placeholder ?? labels.top.search);
  if (isMobile && !open) return <IconButton icon={SearchIcon} label={label} isTooltipDisabled onClick={() => setOpen(true)} />;
  return (
    <div className={isMobile ? 'toolbar-search is-open' : 'toolbar-search'}>
      <Textfield
        {...props}
        isCompact
        autoFocus={isMobile}
        elemBeforeInput={<span className="input-icon"><SearchIcon label="" color="currentColor" /></span>}
        elemAfterInput={
          isMobile ? (
            <IconButton
              spacing="compact"
              icon={CrossIcon}
              label={labels.common.close}
              isTooltipDisabled
              onClick={() => {
                // Clearing is the same as emptying the box by hand, so the list hears it the way it always does.
                props.onChange?.({ currentTarget: { value: '' }, target: { value: '' } } as unknown as Parameters<NonNullable<typeof props.onChange>>[0]);
                setOpen(false);
              }}
            />
          ) : undefined
        }
      />
    </div>
  );
}
