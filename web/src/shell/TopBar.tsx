import BoardIcon from '@atlaskit/icon/core/board';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import LocationIcon from '@atlaskit/icon/core/location';
import OfficeBuildingIcon from '@atlaskit/icon/core/office-building';
import PeopleGroupIcon from '@atlaskit/icon/core/people-group';
import PersonAddIcon from '@atlaskit/icon/core/person-add';
import TaskIcon from '@atlaskit/icon/core/task';
import Button, { IconButton } from '@atlaskit/button/new';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import AddIcon from '@atlaskit/icon/core/add';
import { openCreate, type CreateKind } from './GlobalCreate';
import { openSearch } from './Search';
import FileIcon from '@atlaskit/icon/core/file';
import QuestionCircleIcon from '@atlaskit/icon/core/question-circle';
import BookOpenIcon from '@atlaskit/icon/core/book-with-bookmark';
import KeyboardIcon from '@atlaskit/icon/core/lightbulb';
import CommentIcon from '@atlaskit/icon/core/comment';
import SearchIcon from '@atlaskit/icon/core/search';
import ModalDialog, { ModalBody } from '@atlaskit/modal-dialog';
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
  const { can } = useSession();
  const navigate = useNavigate();
  // Grouped like Atlassian's Create menu: an icon, a name and one line on what it is for.
  const groups: Array<{ title: string; items: Array<{ label: string; about: string; to: string; ok: boolean; Icon: typeof TaskIcon }> }> = [
    {
      title: t.createGroupSales,
      items: [
        { label: t.createLead, about: t.createLeadAbout, to: 'create:lead', ok: can('leads.create'), Icon: PersonAddIcon },
        { label: t.createDeal, about: t.createDealAbout, to: '/app/pipeline/new', ok: can('deals.create'), Icon: BoardIcon },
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
          <IconButton {...props} ref={triggerRef} appearance="primary" icon={AddIcon} label={t.create} />
        ) : (
          <Button {...props} ref={triggerRef} appearance="primary" iconBefore={AddIcon}>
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
                  navigate(to);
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
