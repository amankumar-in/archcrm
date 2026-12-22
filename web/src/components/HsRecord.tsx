import { IconButton, LinkButton } from '@atlaskit/button/new';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import { BottomSheet, SheetChoices } from './Phone';
import { DropdownItemRadio, DropdownItemRadioGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { listPosition } from '../lib/list-nav';
import { labels } from '../labels';
import { useIsMobile } from '../shell/use-is-mobile';

const h = labels.hsRecord;

import type { NewCoreIconProps } from '@atlaskit/icon';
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
}) {
  const isMobile = useIsMobile();
  const [phoneTab, setPhoneTab] = useState<'activity' | 'associations' | 'about'>('activity');
  const [rightOpen, setRightOpen] = useState(true);
  const [sections, setSections] = useState(false);
  // The sections under More are listed directly on a phone: there is no second menu there.
  const allTabs = tabs.flatMap((x): Array<{ key: string; label: string; count?: number }> => x.items ?? [x]);
  const roundRow = (
    <div className="hs-round-row" role="group" aria-label={h.actions}>
      {buttons.map((b) => {
        const Icon = b.icon;
        const inner = (
          <>
            <span className="hs-round-icon">
              <Icon label="" color="currentColor" />
            </span>
            <span className="hs-round-label">{b.label}</span>
          </>
        );
        return b.href ? (
          <a key={b.key} className={b.disabled ? 'hs-round is-disabled' : 'hs-round'} href={b.disabled ? undefined : b.href} target={b.external ? '_blank' : undefined} rel={b.external ? 'noreferrer noopener' : undefined} aria-disabled={b.disabled || undefined} title={b.disabled ? b.disabledReason : undefined}>
            {inner}
          </a>
        ) : (
          <button key={b.key} type="button" className="hs-round" disabled={b.disabled} title={b.disabled ? b.disabledReason : undefined} onClick={b.onClick}>
            {inner}
          </button>
        );
      })}
      {more}
    </div>
  );
  const tabRow = (
    <div className="hs-tabs" role="tablist" aria-label={h.sections}>
      {tabs.map((t) =>
        t.items ? (
          <DropdownMenu<HTMLButtonElement>
            key={t.key}
            placement="bottom-end"
            trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => {
              const picked = t.items!.find((x) => x.key === active);
              return (
                <button {...props} ref={triggerRef} type="button" role="tab" aria-selected={Boolean(picked)} className={picked ? 'hs-tab is-on' : 'hs-tab'}>
                  {picked ? picked.label : t.label}
                  {!picked && t.count !== undefined && <span className="hs-tab-count">{t.count}</span>}
                  <ChevronDownIcon label="" size="small" color="currentColor" />
                </button>
              );
            }}
          >
            <DropdownItemRadioGroup id={`more-${t.key}`}>
              {t.items.map((x) => (
                <DropdownItemRadio key={x.key} id={x.key} isSelected={active === x.key} onClick={() => onTab(x.key)}>
                  {x.count ? `${x.label} (${x.count})` : x.label}
                </DropdownItemRadio>
              ))}
            </DropdownItemRadioGroup>
          </DropdownMenu>
        ) : (
          <button key={t.key} type="button" role="tab" aria-selected={active === t.key} className={active === t.key ? 'hs-tab is-on' : 'hs-tab'} onClick={() => onTab(t.key)}>
            {t.label}
            {t.count !== undefined && <span className="hs-tab-count">{t.count}</span>}
          </button>
        ),
      )}
    </div>
  );

  if (isMobile) {
    return (
      <div className="hs-phone">
        <div className="hs-back-row">
          <Link className="hs-back" to={back.to}>
            <ChevronLeftIcon label="" size="small" color="currentColor" />
            {back.label}
          </Link>
          <ListStepper />
        </div>
        <div className="hs-highlight">{highlight}</div>
        {roundRow}
        {primary && <div className="hs-primary">{primary}</div>}
        <div className="hs-tabs" role="tablist" aria-label={h.sections}>
          {(['activity', 'associations', 'about'] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={phoneTab === k} className={phoneTab === k ? 'hs-tab is-on' : 'hs-tab'} onClick={() => setPhoneTab(k)}>
              {h.phoneTabs[k]}
            </button>
          ))}
        </div>
        {phoneTab === 'activity' && (
          <>
            {/* One tab level on a phone (design audit S14): the record's sections are a menu, not a second tab bar. */}
            {tabs.length > 1 && (
              <>
                <button type="button" className="hs-section-pick" aria-haspopup="dialog" onClick={() => setSections(true)}>
                  {/* "Showing:" so the menu doesn't read as a second "Activity" right under the Activity tab. */}
                  {h.showing(allTabs.find((x) => x.key === active)?.label ?? '')}
                  <ChevronDownIcon label="" size="small" color="currentColor" />
                </button>
                {/* A sheet, not a dropdown: a project has more sections than fit under the button. */}
                <BottomSheet open={sections} title={h.sections} footer="none" onClose={() => setSections(false)}>
                  <SheetChoices
                    title=""
                    options={allTabs.map((x) => ({ value: x.key, label: x.count !== undefined ? `${x.label} (${x.count})` : x.label }))}
                    value={[active]}
                    onChange={(v) => {
                      setSections(false);
                      if (v[0]) onTab(v[0]);
                    }}
                  />
                </BottomSheet>
              </>
            )}
            <div className="hs-main">{main}</div>
          </>
        )}
        {phoneTab === 'associations' && <div className="hs-right">{right}</div>}
        {phoneTab === 'about' && <div className="hs-left-cards">{about}</div>}
      </div>
    );
  }

  return (
    // A record with nothing on the right (an invoice or order document) gives the middle the full width.
    <div className={rightOpen && right ? 'hs-record' : 'hs-record is-wide'}>
      <aside className="hs-left">
        <div className="hs-back-row">
          <Link className="hs-back" to={back.to}>
            <ChevronLeftIcon label="" size="small" color="currentColor" />
            {back.label}
          </Link>
          <ListStepper />
        </div>
        <div className="hs-highlight">{highlight}</div>
        {roundRow}
        {primary && <div className="hs-primary">{primary}</div>}
        <div className="hs-left-cards">{about}</div>
      </aside>
      <section className="hs-middle">
        <div className="hs-middle-head">
          {tabRow}
          {right && <IconButton appearance="subtle" spacing="compact" isTooltipDisabled={false} icon={rightOpen ? ChevronRightIcon : ChevronLeftIcon} label={rightOpen ? h.hideRight : h.showRight} onClick={() => setRightOpen(!rightOpen)} />}
        </div>
        <div className="hs-main">{main}</div>
      </section>
      {rightOpen && right && <aside className="hs-right">{right}</aside>}
    </div>
  );
}

/** A collapsible property or association card with a count and an action ("+ Add"), as on HubSpot's sidebars. */
export function HsCard({ title, count, action, children, defaultOpen = true, empty }: { title: string; count?: number; action?: ReactNode; children?: ReactNode; defaultOpen?: boolean; empty?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="hs-card">
      <header className="hs-card-head">
        <button type="button" className="hs-card-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className={open ? 'hs-chev is-open' : 'hs-chev'}>
            <ChevronDownIcon label="" size="small" color="currentColor" />
          </span>
          <span className="hs-card-title">{title}</span>
          {count !== undefined && <span className="hs-card-count">{`(${count})`}</span>}
        </button>
        {action}
      </header>
      {open && <div className="hs-card-body">{count === 0 && empty ? <p className="muted">{empty}</p> : children}</div>}
    </section>
  );
}

/** "+ Add" in a card header. */
export function HsAdd({ label, to, onClick }: { label: string; to?: string; onClick?: () => void }) {
  return to ? (
    <LinkButton appearance="subtle" spacing="compact" href={to}>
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
