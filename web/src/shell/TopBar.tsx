import Button from '@atlaskit/button/new';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import AddIcon from '@atlaskit/icon/core/add';
import NotificationIcon from '@atlaskit/icon/core/notification';
import QuestionCircleIcon from '@atlaskit/icon/core/question-circle';
import SearchIcon from '@atlaskit/icon/core/search';
import ModalDialog, { ModalBody } from '@atlaskit/modal-dialog';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../lib/api';
import { formatPhone } from '../lib/leads';
import { labels } from '../labels';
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
  title: string;
  sub: string;
  to: string;
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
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
      const [leads, contacts, deals, projects, quotes, orders] = await Promise.all([
        can('leads.view') ? safe(api<{ leads: Array<{ id: string; name: string; phone: string; locality: string | null; city: string | null }> }>(`/api/leads?pageSize=6&q=${e}`)) : null,
        can('contacts.view') ? safe(api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null }> }>(`/api/contacts?pageSize=6&q=${e}`)) : null,
        can('deals.view') ? safe(api<{ deals: Array<{ id: string; name: string; value: number | null }> }>(`/api/deals?q=${e}`)) : null,
        can('projects.view') ? safe(api<{ projects: Array<{ id: string; name: string; clientName: string }> }>(`/api/projects?q=${e}`)) : null,
        can('quotations.view') ? safe(api<{ quotations: Array<{ id: string; number: number; version: number; title: string; clientName: string }> }>(`/api/quotations?q=${e}`)) : null,
        can('purchase.view') ? safe(api<{ orders: Array<{ id: string; number: number; vendorName: string }> }>(`/api/purchase-orders?q=${e}`)) : null,
      ]);
      const hits: Hit[] = [
        ...(leads?.leads ?? []).map((l) => ({ key: `l${l.id}`, group: labels.nav.leads, title: l.name, sub: [formatPhone(l.phone), l.locality, l.city].filter(Boolean).join(' · '), to: `/app/leads/${l.id}` })),
        ...(deals?.deals ?? []).slice(0, 6).map((d) => ({ key: `d${d.id}`, group: labels.nav.pipeline, title: d.name, sub: d.value ? `₹${d.value.toLocaleString('en-IN')}` : '', to: `/app/pipeline/${d.id}` })),
        ...(projects?.projects ?? []).slice(0, 6).map((p) => ({ key: `p${p.id}`, group: labels.nav.projects, title: p.name, sub: p.clientName, to: `/app/projects/${p.id}` })),
        ...(contacts?.contacts ?? []).map((c) => ({ key: `c${c.id}`, group: labels.nav.contacts, title: c.name, sub: [c.company, c.phone ? formatPhone(c.phone) : null].filter(Boolean).join(' · '), to: `/app/contacts/${c.id}` })),
        ...(quotes?.quotations ?? []).slice(0, 6).map((x) => ({ key: `q${x.id}`, group: labels.nav.quotations, title: `Q-${String(x.number).padStart(4, '0')}${x.version > 1 ? ` v${x.version}` : ''} · ${x.title}`, sub: x.clientName, to: `/app/quotations/${x.id}` })),
        ...(orders?.orders ?? []).slice(0, 6).map((o) => ({ key: `o${o.id}`, group: labels.nav.purchase, title: `PO-${String(o.number).padStart(4, '0')}`, sub: o.vendorName, to: `/app/purchase/${o.id}` })),
      ];
      return hits;
    },
  });
  const hits = query.data ?? [];
  const groups = [...new Set(hits.map((h) => h.group))];
  return (
    <ModalDialog onClose={onClose} width="medium" label={t.search}>
      <ModalBody>
        <div className="search-dialog">
          <Textfield
            autoFocus
            aria-label={t.search}
            placeholder={t.searchPlaceholder}
            value={q}
            onChange={(e) => setQ(e.currentTarget.value)}
            elemBeforeInput={<span className="search-dialog-icon"><SearchIcon label="" /></span>}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hits[0]) {
                navigate(hits[0].to);
                onClose();
              }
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
                <ul>
                  {hits
                    .filter((h) => h.group === g)
                    .map((h) => (
                      <li key={h.key}>
                        <Link to={h.to} className="search-hit" onClick={onClose}>
                          <span className="cell-main">{h.title}</span>
                          {h.sub && <span className="cell-sub">{h.sub}</span>}
                        </Link>
                      </li>
                    ))}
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
export function CreateMenu() {
  const { can } = useSession();
  const navigate = useNavigate();
  const items: Array<[string, string, boolean]> = [
    [t.createLead, '/app/leads/new', can('leads.create')],
    [t.createDeal, '/app/pipeline/new', can('deals.create')],
    [t.createTask, '/app/tasks?new=1', can('tasks.create')],
    [t.createMeeting, '/app/calendar?new=1', can('calendar.create')],
    [t.createVisit, '/app/site-visits/new', can('site_visits.create')],
    [t.createProject, '/app/projects/new', can('projects.create')],
    [t.createContact, '/app/contacts/new', can('contacts.create')],
  ];
  const allowed = items.filter(([, , ok]) => ok);
  if (!allowed.length) return null;
  return (
    <DropdownMenu<HTMLButtonElement>
      placement="bottom-start"
      shouldRenderToParent
      trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
        <Button {...props} ref={triggerRef} appearance="primary" iconBefore={AddIcon}>
          {t.create}
        </Button>
      )}
    >
      <DropdownItemGroup>
        {allowed.map(([label, to]) => (
          <DropdownItem key={to} onClick={() => navigate(to)}>
            {label}
          </DropdownItem>
        ))}
      </DropdownItemGroup>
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
