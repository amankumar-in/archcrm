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
import NotificationIcon from '@atlaskit/icon/core/notification';
import QuestionCircleIcon from '@atlaskit/icon/core/question-circle';
import SearchIcon from '@atlaskit/icon/core/search';
import ModalDialog, { ModalBody } from '@atlaskit/modal-dialog';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../lib/api';
import { formatPhone } from '../lib/leads';
import { labels } from '../labels';
import { allNavItems } from './nav';
import { useSession } from '../session/SessionProvider';

const t = labels.top;

/** Initials for the avatar: "Aman Kumar" → "AK". */
export const initials = (name: string | null | undefined) =>
  (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

/** The search box in the top bar: opens a search across leads, contacts, deals, projects, quotations and orders. */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  // Ctrl/Cmd+K or "/" opens search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <button type="button" className="top-search" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <SearchIcon label="" size="small" />
        <span className="top-search-text">{t.searchPlaceholder}</span>
        <kbd className="top-search-key">/</kbd>
      </button>
      {open && <SearchDialog onClose={() => setOpen(false)} />}
    </>
  );
}

interface Hit {
  key: string;
  group: string;
  path: string;
  title: string;
  sub: string;
  to: string;
}

/** The module icon beside each result, so the kind of record shows at a glance (Jira, HubSpot search). */
function HitIcon({ path }: { path: string }) {
  const Icon = allNavItems.find((i) => i.path === path)?.icon ?? SearchIcon;
  return (
    <span className="search-hit-icon">
      <Icon label="" color="currentColor" />
    </span>
  );
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [active, setActive] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setTerm(q.trim()), 200);
    return () => clearTimeout(id);
  }, [q]);
  const query = useQuery({
    queryKey: ['global-search', term],
    enabled: term.length >= 2,
    queryFn: async () => {
      const e = encodeURIComponent(term);
      const safe = <T,>(p: Promise<T>) => p.catch(() => null);
      const [leads, contacts, deals, projects, quotes, orders, invoices] = await Promise.all([
        can('leads.view') ? safe(api<{ leads: Array<{ id: string; name: string; phone: string; locality: string | null; city: string | null }> }>(`/api/leads?pageSize=6&q=${e}`)) : null,
        can('contacts.view') ? safe(api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null }> }>(`/api/contacts?pageSize=6&q=${e}`)) : null,
        can('deals.view') ? safe(api<{ deals: Array<{ id: string; name: string; value: number | null }> }>(`/api/deals?q=${e}`)) : null,
        can('projects.view') ? safe(api<{ projects: Array<{ id: string; name: string; clientName: string }> }>(`/api/projects?q=${e}`)) : null,
        can('quotations.view') ? safe(api<{ quotations: Array<{ id: string; number: number; version: number; title: string; clientName: string }> }>(`/api/quotations?q=${e}`)) : null,
        can('purchase.view') ? safe(api<{ orders: Array<{ id: string; number: number; vendorName: string }> }>(`/api/purchase-orders?q=${e}`)) : null,
        can('invoices.view') ? safe(api<{ invoices: Array<{ id: string; number: string | null; kind: string; clientName: string; total: number | string }> }>(`/api/invoices?q=${e}`)) : null,
      ]);
      const hits: Hit[] = [
        ...(leads?.leads ?? []).map((l) => ({ key: `l${l.id}`, group: labels.nav.leads, path: '/app/leads', title: l.name, sub: [formatPhone(l.phone), l.locality, l.city].filter(Boolean).join(' · '), to: `/app/leads/${l.id}` })),
        ...(deals?.deals ?? []).slice(0, 6).map((d) => ({ key: `d${d.id}`, group: labels.nav.pipeline, path: '/app/pipeline', title: d.name, sub: d.value ? `₹${d.value.toLocaleString('en-IN')}` : '', to: `/app/pipeline/${d.id}` })),
        ...(projects?.projects ?? []).slice(0, 6).map((p) => ({ key: `p${p.id}`, group: labels.nav.projects, path: '/app/projects', title: p.name, sub: p.clientName, to: `/app/projects/${p.id}` })),
        ...(contacts?.contacts ?? []).map((c) => ({ key: `c${c.id}`, group: labels.nav.contacts, path: '/app/contacts', title: c.name, sub: [c.company, c.phone ? formatPhone(c.phone) : null].filter(Boolean).join(' · '), to: `/app/contacts/${c.id}` })),
        ...(quotes?.quotations ?? []).slice(0, 6).map((x) => ({ key: `q${x.id}`, group: labels.nav.quotations, path: '/app/quotations', title: `Q-${String(x.number).padStart(4, '0')}${x.version > 1 ? ` v${x.version}` : ''} · ${x.title}`, sub: x.clientName, to: `/app/quotations/${x.id}` })),
        ...(invoices?.invoices ?? []).slice(0, 6).map((x) => ({ key: `i${x.id}`, group: labels.nav.invoices, path: '/app/invoices', title: x.number ?? labels.invoices.status.draft ?? '', sub: `${x.clientName} · ₹${Number(x.total).toLocaleString('en-IN')}`, to: `/app/invoices/${x.id}` })),
        ...(orders?.orders ?? []).slice(0, 6).map((o) => ({ key: `o${o.id}`, group: labels.nav.purchase, path: '/app/purchase', title: `PO-${String(o.number).padStart(4, '0')}`, sub: o.vendorName, to: `/app/purchase/${o.id}` })),
      ];
      return hits;
    },
  });
  const hits = query.data ?? [];
  const groups = [...new Set(hits.map((h) => h.group))];
  // Results in the order they are drawn, so the arrow keys walk down the list as seen.
  const ordered = groups.flatMap((g) => hits.filter((h) => h.group === g));
  const go = (h: Hit | undefined) => {
    if (!h) return;
    navigate(h.to);
    onClose();
  };
  return (
    <ModalDialog onClose={onClose} width="medium" label={t.search} autoFocus={inputRef}>
      <ModalBody>
        <div className="search-dialog">
          <Textfield
            ref={inputRef}
            aria-label={t.search}
            aria-activedescendant={ordered[active] ? `hit-${ordered[active].key}` : undefined}
            placeholder={t.searchPlaceholder}
            value={q}
            onChange={(e) => {
              setQ(e.currentTarget.value);
              setActive(0);
            }}
            elemBeforeInput={<span className="input-icon"><SearchIcon label="" color="currentColor" /></span>}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((i) => Math.min(i + 1, ordered.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter') go(ordered[active]);
            }}
          />
          {term.length < 2 ? (
            <p className="muted">{t.searchHint}</p>
          ) : query.isPending ? null : hits.length === 0 ? (
            <p className="muted">{t.searchEmpty}</p>
          ) : (
            groups.map((g) => (
              <section key={g} className="search-group">
                <h3 className="search-group-title">{g}</h3>
                <ul role="listbox" aria-label={g}>
                  {ordered
                    .filter((h) => h.group === g)
                    .map((h) => {
                      const i = ordered.indexOf(h);
                      return (
                        <li key={h.key} id={`hit-${h.key}`} role="option" aria-selected={i === active}>
                          <Link to={h.to} className={i === active ? 'search-hit is-active' : 'search-hit'} onClick={onClose} onMouseEnter={() => setActive(i)}>
                            <HitIcon path={h.path} />
                            <span className="search-hit-text">
                              <span className="cell-main">{h.title}</span>
                              {h.sub && <span className="cell-sub">{h.sub}</span>}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              </section>
            ))
          )}
        </div>
      </ModalBody>
    </ModalDialog>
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
        { label: t.createLead, about: t.createLeadAbout, to: '/app/leads/new', ok: can('leads.create'), Icon: PersonAddIcon },
        { label: t.createDeal, about: t.createDealAbout, to: '/app/pipeline/new', ok: can('deals.create'), Icon: BoardIcon },
        { label: t.createContact, about: t.createContactAbout, to: '/app/contacts/new', ok: can('contacts.create'), Icon: PeopleGroupIcon },
      ],
    },
    {
      title: t.createGroupWork,
      items: [
        { label: t.createTask, about: t.createTaskAbout, to: '/app/tasks?new=1', ok: can('tasks.create'), Icon: TaskIcon },
        { label: t.createMeeting, about: t.createMeetingAbout, to: '/app/calendar?new=1', ok: can('calendar.create'), Icon: CalendarIcon },
        { label: t.createVisit, about: t.createVisitAbout, to: '/app/site-visits/new', ok: can('site_visits.create'), Icon: LocationIcon },
        { label: t.createProject, about: t.createProjectAbout, to: '/app/projects/new', ok: can('projects.create'), Icon: OfficeBuildingIcon },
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
              <DropdownItem key={to} description={about} elemBefore={<Icon label="" color="currentColor" />} onClick={() => navigate(to)}>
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
export function NotificationsMenu() {
  const navigate = useNavigate();
  const { can } = useSession();
  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<{ tasks: { overdue: number; today: number }; followUps: { overdue: number; today: number }; visitsToday: number }>('/api/dashboard/attention'),
    refetchInterval: 120_000,
  });
  const d = query.data;
  const rows: Array<[string, string, number]> = d
    ? ([
        [t.overdue(d.tasks.overdue), '/app/tasks?view=overdue', d.tasks.overdue],
        [t.dueToday(d.tasks.today), '/app/tasks?view=today', d.tasks.today],
        [t.followUps(d.followUps.overdue + d.followUps.today), '/app/leads?followUp=overdue', can('leads.view') ? d.followUps.overdue + d.followUps.today : 0],
        [t.visitsToday(d.visitsToday), '/app/site-visits', can('site_visits.view') ? d.visitsToday : 0],
      ] as Array<[string, string, number]>).filter(([, , n]) => n > 0)
    : [];
  const count = rows.reduce((s, [, , n]) => s + n, 0);
  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        <button {...props} ref={triggerRef} type="button" className="top-icon-btn" aria-label={count ? `${t.notifications}: ${count}` : t.notifications}>
          <NotificationIcon label="" />
          {count > 0 && <span className="top-badge">{count > 99 ? '99+' : count}</span>}
        </button>
      )}
    >
      <DropdownItemGroup title={t.notifications}>
        {rows.length === 0 ? (
          <div className="notify-empty">{t.noNotifications}</div>
        ) : (
          rows.map(([label, to]) => (
            <DropdownItem key={to} onClick={() => navigate(to)}>
              {label}
            </DropdownItem>
          ))
        )}
      </DropdownItemGroup>
    </DropdownMenu>
  );
}

export function HelpMenu() {
  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-end"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        <button {...props} ref={triggerRef} type="button" className="top-icon-btn" aria-label={t.help}>
          <QuestionCircleIcon label="" />
        </button>
      )}
    >
      <DropdownItemGroup>
        <DropdownItem href="/contact" target="_blank">{t.helpContact}</DropdownItem>
      </DropdownItemGroup>
    </DropdownMenu>
  );
}
