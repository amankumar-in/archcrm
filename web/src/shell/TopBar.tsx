import { CalendarIcon } from '../ui/icons';
import { LocationIcon } from '../ui/icons';
import { OfficeBuildingIcon } from '../ui/icons';
import { PeopleGroupIcon } from '../ui/icons';
import { PersonAddIcon } from '../ui/icons';
import { TaskIcon } from '../ui/icons';
import Button, { IconButton } from '../ui/Button';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { AddIcon } from '../ui/icons';
import { openCreate, type CreateKind } from './GlobalCreate';
import { openSearch } from './Search';
import { FileIcon } from '../ui/icons';
import { QuestionCircleIcon } from '../ui/icons';
import { BookWithBookmarkIcon as BookOpenIcon } from '../ui/icons';
import { LightbulbIcon as KeyboardIcon } from '../ui/icons';
import { CommentIcon } from '../ui/icons';
import { SearchIcon } from '../ui/icons';
import ModalDialog, { ModalBody } from '../ui/Window';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';

const t = labels.top;

/** Initials for the avatar: "Aman Kumar" → "AK". */
export const initials = (name: string | null | undefined) =>
  (name ?? '')
    // Letters only, so "Ananya (site)" gives AS, not A(.
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

/** The search box in the top bar: opens the search panel (records, notes, pages); "/" does the same, Ctrl/Cmd+K the command menu. */
export function GlobalSearch() {
  return (
    <button type="button" className="top-search" onClick={() => openSearch()} aria-haspopup="dialog">
      <SearchIcon label="" size="small" />
      <span className="top-search-text">{t.searchPlaceholder}</span>
      <kbd className="top-search-key">/</kbd>
    </button>
  );
}

/** The blue Create button: one place to add anything. */
export function CreateMenu({ compact = false }: { compact?: boolean }) {
  // While someone is taking their first steps, the step to take now has the only blue button.
  // Bordered, never filled: each page has one main button of its own, and two blue buttons compete.
  const look = 'default' as const;
  const { can } = useSession();
  const navigate = useNavigate();
  // Grouped like Atlassian's Create menu: an icon, a name and one line on what it is for.
  const groups: Array<{ title: string; items: Array<{ label: string; about: string; to: string; ok: boolean; Icon: typeof TaskIcon }> }> = [
    {
      title: t.createGroupSales,
      items: [
        { label: t.createLead, about: t.createLeadAbout, to: 'create:lead', ok: can('leads.create') || can('deals.create'), Icon: PersonAddIcon },
        { label: t.createContact, about: t.createContactAbout, to: 'create:contact', ok: can('contacts.create'), Icon: PeopleGroupIcon },
      ],
    },
    {
      title: t.createGroupWork,
      items: [
        { label: t.createTask, about: t.createTaskAbout, to: 'create:task', ok: can('tasks.create'), Icon: TaskIcon },
        { label: t.createMeeting, about: t.createMeetingAbout, to: '/app/calendar?new=1', ok: can('calendar.create'), Icon: CalendarIcon },
        { label: t.createVisit, about: t.createVisitAbout, to: 'create:visit', ok: can('site_visits.create'), Icon: LocationIcon },
        { label: t.createProject, about: t.createProjectAbout, to: '/app/projects/new', ok: can('projects.create'), Icon: OfficeBuildingIcon },
      ],
    },
    {
      title: t.createGroupMoney,
      items: [
        { label: t.createQuote, about: t.createQuoteAbout, to: '/app/quotations/new', ok: can('quotations.create'), Icon: FileIcon },
        { label: t.createInvoice, about: t.createInvoiceAbout, to: 'create:invoice', ok: can('invoices.create'), Icon: FileIcon },
        { label: t.createPo, about: t.createPoAbout, to: 'create:po', ok: can('purchase.create'), Icon: FileIcon },
        { label: t.createBill, about: t.createBillAbout, to: '/app/purchase/bills?new=1', ok: can('purchase.create') && can('costs.view'), Icon: FileIcon },
        { label: t.createExpense, about: t.createExpenseAbout, to: '/app/purchase/expenses?new=1', ok: can('purchase.create'), Icon: FileIcon },
        { label: t.createDoc, about: t.createDocAbout, to: 'create:document', ok: can('documents.create'), Icon: FileIcon },
      ],
    },
  ];
  const shown = groups.map((g) => ({ ...g, items: g.items.filter((i) => i.ok) })).filter((g) => g.items.length);
  if (!shown.length) return null;
  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-start"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        compact ? (
          <IconButton {...props} ref={triggerRef} appearance={look} icon={AddIcon} label={t.create} />
        ) : (
          <Button {...props} ref={triggerRef} appearance={look} iconBefore={AddIcon}>
            {t.create}
          </Button>
        )
      )}
    >
      <div className="create-menu">
        {shown.map((g, i) => (
          <DropdownItemGroup key={g.title} title={g.title} hasSeparator={i > 0}>
            {g.items.map(({ label, about, to, Icon }) => (
              <DropdownItem
                key={to}
                description={about}
                elemBefore={<Icon label="" color="currentColor" />}
                onClick={async () => {
                  if (to.startsWith('create:')) return openCreate(to.slice(7) as CreateKind);
                  // A meeting added from the calendar starts on the day you are looking at.
                  const day = to === '/app/calendar?new=1' && window.location.pathname === '/app/calendar' && new URLSearchParams(window.location.search).get('date');
                  navigate(day ? `${to}&date=${day}&newDay=${day}` : to);
                }}
              >
                {label}
              </DropdownItem>
            ))}
          </DropdownItemGroup>
        ))}
      </div>
    </DropdownMenu>
  );
}

/** Bell with what needs attention now: overdue tasks, tasks due today, follow-ups due and today's site visits. */
export { NotificationsMenu } from './Notifications';

/** Help, as in Jira's help menu: help centre, keyboard shortcuts, what's new and contact. */
export function HelpMenu() {
  const [shortcuts, setShortcuts] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === '?' && !(el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)))) setShortcuts(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <DropdownMenu<HTMLButtonElement>
        placement="bottom-end"
        shouldRenderToParent
        trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
          <button {...props} ref={triggerRef} type="button" className="top-icon-btn" aria-label={t.help}>
            <QuestionCircleIcon label="" />
          </button>
        )}
      >
        <DropdownItemGroup title={t.help}>
          <DropdownItem elemBefore={<BookOpenIcon label="" />} href="/help" target="_blank">{t.helpCentre}</DropdownItem>
          <DropdownItem elemBefore={<KeyboardIcon label="" />} elemAfter={<kbd className="top-search-key">?</kbd>} onClick={() => setShortcuts(true)}>{t.shortcuts}</DropdownItem>
        </DropdownItemGroup>
        <DropdownItemGroup hasSeparator>
          <DropdownItem elemBefore={<CommentIcon label="" />} href="/contact" target="_blank">{t.helpContact}</DropdownItem>
        </DropdownItemGroup>
      </DropdownMenu>
      {shortcuts && (
        <ModalDialog onClose={() => setShortcuts(false)} width="medium" label={t.shortcuts}>
          <ModalBody>
            <h2 className="shortcuts-title">{t.shortcuts}</h2>
            <div className="shortcuts">
              {t.shortcutGroups.map((g) => (
                <section key={g.title}>
                  <h3>{g.title}</h3>
                  <dl>
                    {g.keys.map(([k, what]) => (
                      <div key={k} className="shortcut-row">
                        <dt>
                          {k.split(' ').map((x) => (
                            <kbd key={x} className="top-search-key">{x}</kbd>
                          ))}
                        </dt>
                        <dd>{what}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          </ModalBody>
        </ModalDialog>
      )}
    </>
  );
}
