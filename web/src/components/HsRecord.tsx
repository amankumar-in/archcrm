import { BackLink } from '../ui/BackLink';
import Button, { IconButton, LinkButton, LinkIconButton } from '../ui/Button';
import { ChevronDownIcon } from '../ui/icons';
import { ChevronLeftIcon } from '../ui/icons';
import { ChevronRightIcon } from '../ui/icons';
import { useSyncExternalStore } from 'react';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { listPosition } from '../lib/list-nav';
import { labels } from '../labels';
import { useIsMobile } from '../shell/use-is-mobile';
import { useBringIn } from '../lib/use-bring-in';

const h = labels.hsRecord;

import type { NewCoreIconProps } from '../ui/icons';
type IconLike = ComponentType<NewCoreIconProps>;
export interface RoundAction {
  key: string;
  label: string;
  icon: IconLike;
  onClick?: () => void;
  href?: string;
  external?: boolean;
  disabled?: boolean;
  /** Why it is greyed out, shown on hover (Pipedrive says what is missing). */
  disabledReason?: string;
}

const iconOnly = new Set(['call', 'wa', 'email', 'sms', 'note']);

/**
 * HubSpot's classic record page (docs/research/leads-contacts.md, 3.8 and 7A): a left sidebar with the highlight
 * block, round activity buttons and property cards; a middle column with tabs and the timeline; a right sidebar of
 * association cards. On a phone it becomes the HubSpot app's record: highlight, action buttons, then Activity,
 * Associations and About tabs.
 */
export function HsRecord({
  back,
  highlight,
  buttons,
  more,
  primary,
  about,
  tabs,
  active,
  onTab,
  main,
  right,
  strip,
  lead,
  hub = false,
  bare = false,
}: {
  back: { to: string; label: string };
  highlight: ReactNode;
  buttons: RoundAction[];
  /** The "More" round button (a menu), last in the row. */
  more?: ReactNode;
  primary?: ReactNode;
  about: ReactNode;
  /** A tab with items opens a menu of more sections (Procore, Salesforce: one tab row with More ▾). */
  tabs: Array<{ key: string; label: string; count?: number; items?: Array<{ key: string; label: string; count?: number }> }>;
  active: string;
  onTab: (key: string) => void;
  main: ReactNode;
  right: ReactNode;
  /** The job's journey strip, under the header. */
  strip?: ReactNode;
  /** What comes first in the wide column, above the tabs: the thing you came to do. */
  lead?: ReactNode;
  /**
   * A record that is a hub of many sections (a project): the section tabs run across the page under the header, and a
   * section takes the full width unless it brings a side column.
   */
  hub?: boolean;
  /** The section brings its own cards, so it is not put inside another one. */
  bare?: boolean;
}) {
  const isMobile = useIsMobile();
  const bar = useBringIn(active);
  const [phoneTab, setPhoneTab] = useState<'activity' | 'associations' | 'about'>('activity');
  // Kept in the record's "more" menu as "Hide the side column" (see useSideColumn).
  const sideOpen = useSideColumn()[0];
  // The sections under More are listed directly on a phone: there is no second menu there.
  const allTabs = tabs.flatMap((x): Array<{ key: string; label: string; count?: number }> => x.items ?? [x]);
  const acts = (
    <div className="rec-acts" role="group" aria-label={h.actions}>
      {buttons.map((b) =>
        isMobile && iconOnly.has(b.key) ? (
          // On a phone, calling and messaging are plain icons, as in the phone's own contacts.
          b.href && !b.disabled ? (
            <LinkIconButton key={b.key} href={b.href} onClick={b.onClick} target={b.external ? '_blank' : undefined} icon={b.icon} label={b.label} appearance="default" isTooltipDisabled />
          ) : (
            <IconButton key={b.key} isDisabled={b.disabled} icon={b.icon} label={b.label} appearance="default" isTooltipDisabled onClick={b.onClick} />
          )
        ) : b.href ? (
          <LinkButton key={b.key} href={b.disabled ? '#' : b.href} onClick={b.onClick} target={b.external ? '_blank' : undefined} isDisabled={b.disabled} iconBefore={b.icon} title={b.disabled ? b.disabledReason : undefined}>
            {b.label}
          </LinkButton>
        ) : (
          <Button key={b.key} isDisabled={b.disabled} iconBefore={b.icon} title={b.disabled ? b.disabledReason : undefined} onClick={b.onClick}>
            {b.label}
          </Button>
        ),
      )}
      {primary}
      {!isMobile && more}
    </div>
  );
  // A phone shows three whole tabs and More, which takes the name of whatever is open inside it, rather than cutting a word.
  const plain = tabs.filter((x) => !x.items);
  const rest = tabs.find((x) => x.items);
  const shown = isMobile && hub && rest && plain.length > 3 ? [...plain.slice(0, 3), { ...rest, items: [...plain.slice(3), ...rest.items!] }] : tabs;
  const tabRow = (
    <div ref={bar} className={hub ? 'tabs tabs-line tabs-scroll hub-tabs' : 'tabs tabs-line rec-tabs'} role="tablist" aria-label={h.sections}>
      {shown.map((t) =>
        t.items ? (
          <DropdownMenu<HTMLButtonElement>
            key={t.key}
            placement="bottom-end"
            trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => {
              const picked = t.items!.find((x) => x.key === active);
              return (
                <button {...props} ref={triggerRef} type="button" role="tab" aria-selected={Boolean(picked)} className="tab">
                  {picked ? picked.label : t.label}
                  {!picked && Boolean(t.count) && <span className="tab-n">{t.count}</span>}
                  <ChevronDownIcon label="" size="small" color="currentColor" />
                </button>
              );
            }}
          >
            <DropdownItemGroup>
              {t.items.map((x) => (
                <DropdownItem key={x.key} isSelected={active === x.key} onClick={() => onTab(x.key)}>
                  {x.count ? `${x.label} (${x.count})` : x.label}
                </DropdownItem>
              ))}
            </DropdownItemGroup>
          </DropdownMenu>
        ) : (
          <button key={t.key} type="button" role="tab" aria-selected={active === t.key} className="tab" onClick={() => onTab(t.key)}>
            {t.label}
            {Boolean(t.count) && <span className="tab-n">{t.count}</span>}
          </button>
        ),
      )}
    </div>
  );

  const work = bare ? (
    <div className="rec-main">{main}</div>
  ) : (
    <section className="card rec-card">
      <div className="rec-body">{main}</div>
    </section>
  );

  if (isMobile && hub) {
    // Past its first section a hub is its name and its tabs: the work starts near the top of the screen.
    const home = active === tabs[0]?.key;
    return (
      <div className={home ? 'rec rec-phone' : 'rec rec-phone is-compact'}>
        <div className="rec-top">
          <LinkIconButton href={back.to} icon={ChevronLeftIcon} label={back.label} appearance="subtle" isTooltipDisabled />
          <div className="rec-id">{highlight}</div>
          {more}
        </div>
        {home && acts}
        {home && strip}
        {tabRow}
        {lead}
        {work}
        {(about || right) && (
          <div className="rec-side">
            {about}
            {right}
          </div>
        )}
      </div>
    );
  }

  if (isMobile) {
    // One column: who it is, what you can do, where the job stands, then one wrapped row of sections.
    const first = allTabs[0];
    const chips: Array<{ key: string; label: string; count?: number }> = [
          { key: first?.key ?? 'activity', label: first?.label ?? h.phoneTabs.activity },
          { key: '~about', label: h.phoneTabs.about },
          // A record made of cards keeps its details and linked cards together under Details.
          ...(bare ? [] : [{ key: '~related', label: h.phoneTabs.associations }]),
          ...allTabs.slice(1),
        ];
    const shown = phoneTab === 'about' ? '~about' : phoneTab === 'associations' ? '~related' : active;
    return (
      <div className="rec rec-phone">
        {/* Back, who it is, and the menu share one block; then one row of actions. */}
        <div className="rec-top">
          <LinkIconButton href={back.to} icon={ChevronLeftIcon} label={back.label} appearance="subtle" isTooltipDisabled />
          <div className="rec-id">{highlight}</div>
          {more}
        </div>
        {(buttons.length > 0 || primary) && acts}
        {strip}
        {allTabs.length === 0 ? (
          // A record with no sections (a site visit): what to do next, the work, then its details.
          <>
            {lead}
            <section className="card rec-card">
              <div className="rec-body">{main}</div>
            </section>
            <div className="rec-side">
              {about}
              {right}
            </div>
          </>
        ) : (
          <>
        <div className="chips chips-scroll" role="tablist" aria-label={h.sections}>
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={shown === c.key}
              className={shown === c.key ? 'chip is-on' : 'chip'}
              onClick={() => {
                if (c.key === '~about') {
                  if (bare && first) onTab(first.key);
                  return setPhoneTab('about');
                }
                if (c.key === '~related') return setPhoneTab('associations');
                setPhoneTab('activity');
                onTab(c.key);
              }}
            >
              {c.label}
              {c.count ? ` ${c.count}` : ''}
            </button>
          ))}
        </div>
        {phoneTab === 'activity' && (
          <>
            {active === first?.key && lead}
            {work}
          </>
        )}
        {phoneTab === 'associations' && <div className="rec-side">{right}</div>}
        {phoneTab === 'about' && <div className="rec-side">{about}{bare && right}</div>}
          </>
        )}
      </div>
    );
  }

  // Two columns, not three: a header across the page, then a wide working column and one side column.
  const side = Boolean(about || right);
  return (
    <div className={side && sideOpen ? 'rec' : 'rec is-wide'}>
      <div className="rec-back">
        <BackLink to={back.to}>{back.label}</BackLink>
        <ListStepper />
      </div>
      <header className="rec-head">
        <div className="rec-id">{highlight}</div>
        {acts}
      </header>
      {strip}
      {hub && tabRow}
      {hub && lead}
      <div className="rec-cols">
        <div className="rec-main">
          {!hub && lead}
          {bare && hub ? (
            work
          ) : (
            <section className="card rec-card">
              {!hub && tabs.length > 1 && tabRow}
              <div className="rec-body">{main}</div>
            </section>
          )}
        </div>
        {side && sideOpen && (
          <aside className="rec-side">
            {about}
            {right}
          </aside>
        )}
      </div>
    </div>
  );
}

/** A card at the side of a record: its name, a count, one action ("+ Add") and what it holds. */
export function HsCard({ title, count, action, children, empty }: { title: string; count?: number; action?: ReactNode; children?: ReactNode; empty?: string }) {
  // With nothing in it, a card is one line: its name and the button that adds something.
  if (count === 0 && empty)
    return (
      <section className="hs-card is-empty">
        <header className="hs-card-head">
          <span className="hs-card-title fill" title={empty}>{title}</span>
          {action}
        </header>
      </section>
    );
  return (
    <section className="hs-card">
      <header className="hs-card-head">
        <span className="hs-card-title fill">
          {title}
          {count !== undefined && <span className="hs-card-count">{` ${count}`}</span>}
        </span>
        {action}
      </header>
      <div className="hs-card-body">{children}</div>
    </section>
  );
}

/** "+ Add" in a card header. */
export function HsAdd({ label, to, onClick }: { label: string; to?: string; onClick?: () => void }) {
  return to ? (
    <LinkButton spacing="compact" href={to}>
      {`+ ${label}`}
    </LinkButton>
  ) : (
    <button type="button" className="hs-add" onClick={onClick}>{`+ ${label}`}</button>
  );
}

/** "3 of 25" with previous and next, when the record was opened from a list (Salesforce's and Zoho's list stepping). */
function ListStepper() {
  const { pathname } = useLocation();
  const pos = listPosition(pathname);
  if (!pos || pos.total < 2) return null;
  return (
    <span className="hs-stepper">
      {pos.prev ? (
        <Link to={pos.prev} className="hs-step" aria-label={h.prevRecord}>
          <ChevronLeftIcon label="" size="small" color="currentColor" />
        </Link>
      ) : (
        <span className="hs-step is-off" aria-hidden="true">
          <ChevronLeftIcon label="" size="small" color="currentColor" />
        </span>
      )}
      <span className="hs-step-count">{h.position(pos.index + 1, pos.total)}</span>
      {pos.next ? (
        <Link to={pos.next} className="hs-step" aria-label={h.nextRecord}>
          <ChevronRightIcon label="" size="small" color="currentColor" />
        </Link>
      ) : (
        <span className="hs-step is-off" aria-hidden="true">
          <ChevronRightIcon label="" size="small" color="currentColor" />
        </span>
      )}
    </span>
  );
}

/** Whether record pages show their side column. One choice for every record, kept in this browser. */
const SIDE_KEY = 'archcrm.record.side';
const sideListeners = new Set<() => void>();
export function useSideColumn(): [boolean, (on: boolean) => void] {
  const open = useSyncExternalStore(
    (fn) => {
      sideListeners.add(fn);
      return () => sideListeners.delete(fn);
    },
    () => localStorage.getItem(SIDE_KEY) !== '0',
  );
  return [
    open,
    (on) => {
      localStorage.setItem(SIDE_KEY, on ? '1' : '0');
      sideListeners.forEach((fn) => fn());
    },
  ];
}
