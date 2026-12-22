import Button, { IconButton } from '../ui/Button';
import Checkbox from '@atlaskit/checkbox';
import { ChevronRightIcon } from '../ui/icons';
import { WhatsappIcon } from '../ui/icons';
import { CrossIcon } from '../ui/icons';
import { EmailIcon } from '../ui/icons';
import { PhoneIcon } from '../ui/icons';
import { SearchIcon } from '../ui/icons';
import { SettingsIcon } from '../ui/icons';
import Spinner from '@atlaskit/spinner';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { api } from '../lib/api';
import { formatPhone, timeAgo, whatsappUrl } from '../lib/leads';
import { pushRecent, recentItems } from '../lib/recent';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';
import { allNavItems, settingsItem, seesItem } from './nav';
import { useSettingsPages } from './SettingsLayout';

const f = labels.find;
const typeName = (k: string) => f.types[k] ?? k;

/** The record types search covers, with the list each "See all" opens and the module whose icon marks the rows. */
const TYPES = [
  { key: 'leads', path: '/app/leads' },
  { key: 'contacts', path: '/app/contacts' },
  { key: 'deals', path: '/app/pipeline' },
  { key: 'projects', path: '/app/projects' },
  { key: 'quotations', path: '/app/quotations' },
  { key: 'invoices', path: '/app/invoices' },
  { key: 'orders', path: '/app/purchase' },
  { key: 'expenses', path: '/app/purchase/expenses' },
  { key: 'tasks', path: '/app/tasks' },
  { key: 'work', path: '/app/tasks' },
  { key: 'visits', path: '/app/site-visits' },
  { key: 'documents', path: '/app/documents' },
  { key: 'campaigns', path: '/app/campaigns' },
  { key: 'notes', path: '/app/leads' },
] as const;
type TypeKey = (typeof TYPES)[number]['key'];
const pathOf = (k: TypeKey) => TYPES.find((x) => x.key === k)!.path;

interface Hit {
  id: string;
  title: string;
  sub: string;
  to: string;
  updatedAt: string | null;
  owner: string | null;
  phone?: string | null;
  email?: string | null;
}
interface Group {
  type: TypeKey;
  total: number;
  hits: Hit[];
}
/** One row in the panel, whatever it came from, so the arrow keys walk every row in the order drawn. */
interface Row {
  key: string;
  group: string;
  to: string;
  title: string;
  sub: string;
  path: string;
  hit?: Hit;
  type?: TypeKey;
}

// ---------- One store for the shell's two overlays: search and the command menu ----------
type Overlay = { kind: 'search'; q: string } | { kind: 'commands'; q: string } | null;
let overlay: Overlay = null;
const listeners = new Set<() => void>();
const setOverlay = (o: Overlay) => {
  overlay = o;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const openSearch = (q = '') => setOverlay({ kind: 'search', q });
export const openCommands = (q = '') => setOverlay({ kind: 'commands', q });

const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

function Icon({ path }: { path: string }) {
  const I = allNavItems.find((i) => i.path === path)?.icon ?? (path.startsWith('/app/settings') ? SettingsIcon : SearchIcon);
  return (
    <span className="search-hit-icon">
      <I label="" color="currentColor" />
    </span>
  );
}

/**
 * The shell's keyboard and overlays (Jira, HubSpot): "/" opens search, Ctrl/Cmd+K the command menu, "g" then a letter
 * goes to a module. Mounted once in the app shell.
 */
export function ShellOverlays() {
  const o = useSyncExternalStore(subscribe, () => overlay);
  const navigate = useNavigate();
  const { can } = useSession();
  useEffect(() => {
    let g = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (overlay?.kind === 'commands') setOverlay(null);
        else openCommands();
        return;
      }
      // Shortcuts belong to the page: with a window open over it, a letter is only a letter.
      if (overlay || isTyping(e.target) || document.querySelector('[role=dialog]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        openSearch();
        return;
      }
      // "g" then a letter: go to a module, as Jira's "g" shortcuts.
      if (e.key === 'g') {
        g = Date.now();
        return;
      }
      if (g && Date.now() - g < 1200) {
        const target = goKeys.find((x) => x.key === e.key);
        g = 0;
        if (target && (!target.permission || can(target.permission))) {
          e.preventDefault();
          navigate(target.path);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, can]);
  if (!o) return null;
  return o.kind === 'search' ? <SearchPanel initial={o.q} onClose={() => setOverlay(null)} /> : <CommandMenu initial={o.q} onClose={() => setOverlay(null)} />;
}

/** "g" + letter targets, also shown in the command menu and the shortcuts list. */
export const goKeys: Array<{ key: string; path: string; label: string; permission?: Parameters<ReturnType<typeof useSession>['can']>[0] }> = [
  { key: 'h', path: '/app', label: labels.nav.dashboard },
  { key: 'w', path: '/app/tasks', label: labels.nav.tasks, permission: 'tasks.view' },
  { key: 'c', path: '/app/calendar', label: labels.nav.calendar, permission: 'calendar.view' },
  { key: 'l', path: '/app/leads', label: labels.nav.leads, permission: 'leads.view' },
  { key: 'd', path: '/app/pipeline', label: labels.nav.pipeline, permission: 'deals.view' },
  { key: 'q', path: '/app/quotations', label: labels.nav.quotations, permission: 'quotations.view' },
  { key: 'n', path: '/app/contacts', label: labels.nav.contacts, permission: 'contacts.view' },
  { key: 'p', path: '/app/projects', label: labels.nav.projects, permission: 'projects.view' },
  { key: 'v', path: '/app/site-visits', label: labels.nav.siteVisits, permission: 'site_visits.view' },
  { key: 'm', path: '/app/map', label: labels.nav.map },
  { key: 'o', path: '/app/purchase', label: labels.nav.purchase, permission: 'purchase.view' },
  { key: 'f', path: '/app/documents', label: labels.nav.documents, permission: 'documents.view' },
  { key: 'i', path: '/app/invoices', label: labels.nav.invoices, permission: 'invoices.view' },
  { key: 'r', path: '/app/reports', label: labels.nav.reports, permission: 'reports.view' },
  { key: 's', path: '/app/settings', label: labels.nav.settings },
];

/** Pages and settings whose name matches, as HubSpot lists Settings as its own result group. */
function usePageRows(term: string): Row[] {
  const { can } = useSession();
  const settings = useSettingsPages();
  return useMemo(() => {
    const t = term.trim().toLowerCase();
    if (t.length < 2) return [];
    const pages = [...allNavItems.filter((i) => seesItem(i, can)), settingsItem].map((i) => ({ key: `page${i.path}`, group: f.pages, to: i.path, title: i.label, sub: '', path: i.path }));
    const set = settings.flatMap((g) => g.items.filter((i) => i.show).map((i) => ({ key: `set${i.to}`, group: f.pages, to: i.to, title: i.label, sub: `${labels.nav.settings} · ${g.title}`, path: '/app/settings' })));
    return [...pages, ...set].filter((r) => r.title.toLowerCase().includes(t)).slice(0, 6);
  }, [term, can, settings]);
}

// ---------- Search panel ----------
function SearchPanel({ initial, onClose }: { initial: string; onClose: () => void }) {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(initial);
  const [term, setTerm] = useState(initial.trim());
  const [types, setTypes] = useState<TypeKey[]>([]);
  const [updated, setUpdated] = useState<'any' | 'today' | '7d' | '30d' | 'year'>('any');
  const [mine, setMine] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    const id = setTimeout(() => setTerm(q.trim()), 200);
    return () => clearTimeout(id);
  }, [q]);
  const query = useQuery({
    queryKey: ['search', term, types.join(','), updated, mine],
    enabled: term.length >= 2,
    queryFn: () => api<{ groups: Group[] }>(`/api/search?q=${encodeURIComponent(term)}&updated=${updated}&mine=${mine ? 1 : 0}${types.length ? `&types=${types.join(',')}` : ''}&limit=${types.length === 1 ? 20 : 5}`),
    placeholderData: (prev) => prev,
  });
  const pageRows = usePageRows(types.length ? '' : term);
  const recent = recentItems();
  const groups = term.length >= 2 ? (query.data?.groups ?? []) : [];
  const rows: Row[] =
    term.length < 2
      ? recent.map((r) => ({ key: `r${r.to}`, group: f.recent, to: r.to, title: r.title, sub: r.sub ?? '', path: r.path }))
      : [
          ...groups.flatMap((g) => g.hits.map((h) => ({ key: `${g.type}${h.id}`, group: typeName(g.type), to: h.to, title: h.title, sub: h.sub, path: pathOf(g.type), hit: h, type: g.type }))),
          ...pageRows,
        ];
  const current = rows[Math.min(active, rows.length - 1)];
  const go = (r: Row | undefined, newTab = false) => {
    if (!r) return;
    pushRecent({ to: r.to, title: r.title, sub: r.sub, path: r.path });
    if (newTab) window.open(r.to, '_blank', 'noopener');
    else navigate(r.to);
    onClose();
  };
  const seeAll = (type: TypeKey) => {
    navigate(`${pathOf(type)}?q=${encodeURIComponent(term)}`);
    onClose();
  };
  const groupStarts = rows.map((r, i) => (i === 0 || rows[i - 1]!.group !== r.group ? i : -1)).filter((i) => i >= 0);
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const down = e.key === 'ArrowDown';
      // Shift jumps between groups (HubSpot).
      if (e.shiftKey) {
        const at = groupStarts.findIndex((s, i) => active >= s && (groupStarts[i + 1] ?? Infinity) > active);
        setActive(groupStarts[Math.max(0, Math.min(groupStarts.length - 1, at + (down ? 1 : -1)))] ?? 0);
      } else setActive((i) => Math.max(0, Math.min(rows.length - 1, i + (down ? 1 : -1))));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(current, e.metaKey || e.ctrlKey);
    }
  };
  const toggle = (k: TypeKey) => {
    setTypes((t) => (t.includes(k) ? t.filter((x) => x !== k) : [...t, k]));
    setActive(0);
  };
  const shownGroups = [...new Set(rows.map((r) => r.group))];
  const loading = term.length >= 2 && (q.trim() !== term || (query.isFetching && !query.data));
  return createPortal(
    <div className="find-wrap" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="find" role="dialog" aria-modal="true" aria-label={f.title} onKeyDown={onKey}>
        <header className="find-head">
          <SearchIcon label="" color="currentColor" />
          <input
            ref={input}
            className="find-input"
            value={q}
            placeholder={f.placeholder}
            aria-label={f.title}
            aria-activedescendant={current ? `find-${current.key}` : undefined}
            onChange={(e) => {
              setQ(e.currentTarget.value);
              setActive(0);
            }}
          />
          {q && <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={f.clear} onClick={() => { setQ(''); input.current?.focus(); }} />}
          <kbd className="top-search-key find-esc">Esc</kbd>
          <button type="button" className="lk find-close" onClick={onClose}>{labels.common.cancel}</button>
        </header>
        {/* Type chips (HubSpot): several can be on at once; none means everything. */}
        <div className="find-chips" role="group" aria-label={f.typesLabel}>
          <button type="button" className={types.length === 0 ? 'find-chip is-on' : 'find-chip'} aria-pressed={types.length === 0} onClick={() => setTypes([])}>
            {f.all}
          </button>
          {TYPES.map((x) => (
            <button key={x.key} type="button" className={types.includes(x.key) ? 'find-chip is-on' : 'find-chip'} aria-pressed={types.includes(x.key)} onClick={() => toggle(x.key)}>
              {typeName(x.key)}
            </button>
          ))}
        </div>
        <div className="find-body">
          <div className="find-results" role="listbox" aria-label={f.title}>
            {loading && (
              <p className="muted search-loading">
                <Spinner size="small" label={labels.top.searching} />
                {labels.top.searching}
              </p>
            )}
            {!loading && term.length < 2 && rows.length === 0 && <p className="muted find-empty">{f.hint}</p>}
            {!loading && term.length >= 2 && rows.length === 0 && <p className="muted find-empty">{f.none(term)}</p>}
            {!loading &&
              shownGroups.map((name) => {
                const g = groups.find((x) => typeName(x.type) === name);
                return (
                  <section key={name} className="search-group">
                    <h3 className="search-group-title">
                      {name}
                      {g && <span className="find-count">{g.total > 99 ? '99+' : g.total}</span>}
                    </h3>
                    <ul>
                      {rows
                        .filter((r) => r.group === name)
                        .map((r) => {
                          const i = rows.indexOf(r);
                          return (
                            <li key={r.key} id={`find-${r.key}`} role="option" aria-selected={i === active}>
                              <button type="button" className={i === active ? 'search-hit is-active' : 'search-hit'} onMouseEnter={() => setActive(i)} onClick={(e) => go(r, e.metaKey || e.ctrlKey)}>
                                <Icon path={r.path} />
                                <span className="search-hit-text">
                                  <span className="cell-main">{r.title}</span>
                                  {r.sub && <span className="cell-sub">{r.sub}</span>}
                                </span>
                                {r.hit?.updatedAt && <span className="find-when">{timeAgo(r.hit.updatedAt)}</span>}
                              </button>
                            </li>
                          );
                        })}
                    </ul>
                    {g && g.total > g.hits.length && g.type !== 'notes' && (
                      <button type="button" className="find-more" onClick={() => seeAll(g.type)}>
                        {f.seeAll(g.total, name)}
                      </button>
                    )}
                  </section>
                );
              })}
          </div>
          <aside className="find-side">
            {/* Filters (Jira's right column): last updated and only mine. */}
            <section className="find-filter">
              <h3 className="search-group-title">{f.updated}</h3>
              <div className="find-chips is-wrap" role="radiogroup" aria-label={f.updated}>
                {(['any', 'today', '7d', '30d', 'year'] as const).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={updated === k} className={updated === k ? 'find-chip is-on' : 'find-chip'} onClick={() => setUpdated(k)}>
                    {f.updatedOpts[k]}
                  </button>
                ))}
              </div>
              <Checkbox isChecked={mine} onChange={() => setMine(!mine)} label={f.mine} />
            </section>
            {/* The highlighted record's key facts and quick actions (HubSpot's preview). */}
            {current?.hit && (
              <section className="find-preview" aria-label={current.title}>
                <Icon path={current.path} />
                <h3 className="find-preview-title">{current.title}</h3>
                {current.sub && <p className="cell-sub">{current.sub}</p>}
                <dl className="find-facts">
                  {current.hit.phone && (
                    <>
                      <dt>{f.phone}</dt>
                      <dd>{formatPhone(current.hit.phone)}</dd>
                    </>
                  )}
                  {current.hit.email && (
                    <>
                      <dt>{f.email}</dt>
                      <dd>{current.hit.email}</dd>
                    </>
                  )}
                  {current.hit.owner && (
                    <>
                      <dt>{f.owner}</dt>
                      <dd>{current.hit.owner}</dd>
                    </>
                  )}
                  {current.hit.updatedAt && (
                    <>
                      <dt>{f.lastUpdated}</dt>
                      <dd>{timeAgo(current.hit.updatedAt)}</dd>
                    </>
                  )}
                </dl>
                <div className="quick-actions">
                  {current.hit.phone && <IconButton icon={PhoneIcon} label={labels.leads.call} onClick={() => window.open(`tel:${current.hit!.phone}`, '_self')} />}
                  {current.hit.phone && <IconButton icon={WhatsappIcon} label={labels.leads.whatsapp} onClick={() => window.open(whatsappUrl(current.hit!.phone!), '_blank', 'noopener')} />}
                  {current.hit.email && <IconButton icon={EmailIcon} label={labels.leadRecord.email} onClick={() => window.open(`mailto:${current.hit!.email}`, '_self')} />}
                  <Button onClick={() => go(current)}>{f.open}</Button>
                </div>
              </section>
            )}
          </aside>
        </div>
        <footer className="find-foot">
          <span>
            <kbd className="top-search-key">↑</kbd>
            <kbd className="top-search-key">↓</kbd> {f.keyMove}
          </span>
          <span>
            <kbd className="top-search-key">Enter</kbd> {f.keyOpen}
          </span>
          <span>
            <kbd className="top-search-key">Shift</kbd>
            <kbd className="top-search-key">↓</kbd> {f.keyGroup}
          </span>
          <button type="button" className="find-more" onClick={() => openCommands()}>
            {f.commandsHint}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

// ---------- Command menu ----------
interface Command {
  key: string;
  group: string;
  label: string;
  hint?: string;
  more?: boolean;
  run: () => void;
  path?: string;
}

function CommandMenu({ initial, onClose }: { initial: string; onClose: () => void }) {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(initial);
  const [active, setActive] = useState(0);
  useEffect(() => input.current?.focus(), []);
  const commands = useCommands(onClose);
  const t = q.trim().toLowerCase();
  // "/" moves into record search (Jira).
  useEffect(() => {
    if (q.startsWith('/')) openSearch(q.slice(1));
  }, [q]);
  const records = useQuery({
    queryKey: ['search', 'commands', t],
    enabled: t.length >= 2,
    queryFn: () => api<{ groups: Group[] }>(`/api/search?q=${encodeURIComponent(t)}&limit=3`),
  });
  const matches: Command[] = [
    { key: 'search', group: '', label: t ? f.searchFor(q.trim()) : f.searchRecords, hint: '/', more: true, run: () => openSearch(q.trim()) },
    ...commands.filter((c) => !t || c.label.toLowerCase().includes(t) || c.group.toLowerCase().includes(t)),
    ...(t.length >= 2 ? (records.data?.groups ?? []).flatMap((g) => g.hits.slice(0, 2).map((h) => ({ key: `rec${h.id}`, group: f.records, label: h.title, hint: typeName(g.type), path: pathOf(g.type), run: () => { pushRecent({ to: h.to, title: h.title, sub: h.sub, path: pathOf(g.type) }); navigate(h.to); onClose(); } }))) : []),
  ];
  const groups = [...new Set(matches.map((m) => m.group))];
  const ordered = groups.flatMap((g) => matches.filter((m) => m.group === g));
  const current = ordered[Math.min(active, ordered.length - 1)];
  return createPortal(
    <div className="find-wrap is-centred" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section
        className="find cmd"
        role="dialog"
        aria-modal="true"
        aria-label={f.commands}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(0, Math.min(ordered.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            current?.run();
          }
        }}
      >
        <header className="find-head">
          <ChevronRightIcon label="" color="currentColor" />
          <input
            ref={input}
            className="find-input"
            value={q}
            placeholder={f.commandsPlaceholder}
            aria-label={f.commands}
            aria-activedescendant={current ? `cmd-${current.key}` : undefined}
            onChange={(e) => {
              setQ(e.currentTarget.value);
              setActive(0);
            }}
          />
          <kbd className="top-search-key">Esc</kbd>
        </header>
        <div className="cmd-list" role="listbox" aria-label={f.commands}>
          {groups.map((g) => (
            <section key={g || 'first'} className="search-group">
              {g && <h3 className="search-group-title">{g}</h3>}
              <ul>
                {ordered
                  .filter((m) => m.group === g)
                  .map((m) => {
                    const i = ordered.indexOf(m);
                    return (
                      <li key={m.key} id={`cmd-${m.key}`} role="option" aria-selected={i === active}>
                        <button type="button" className={i === active ? 'search-hit is-active' : 'search-hit'} onMouseEnter={() => setActive(i)} onClick={() => m.run()}>
                          {m.path ? <Icon path={m.path} /> : <span className="search-hit-icon"><SearchIcon label="" color="currentColor" /></span>}
                          <span className="search-hit-text">
                            <span className="cell-main">{m.label}</span>
                          </span>
                          {m.hint && <span className="find-when">{m.hint.length <= 3 ? m.hint.split(' ').map((k) => <kbd key={k} className="top-search-key">{k}</kbd>) : m.hint}</span>}
                          {m.more && <ChevronRightIcon label="" size="small" color="currentColor" />}
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
          {ordered.length === 1 && t && <p className="muted find-empty">{f.noCommand}</p>}
        </div>
      </section>
    </div>,
    document.body,
  );
}

/** What the command menu offers: create anything, go anywhere, open a settings page. */
function useCommands(onClose: () => void): Command[] {
  const navigate = useNavigate();
  const { can } = useSession();
  const settings = useSettingsPages();
  const to = (path: string) => () => {
    navigate(path);
    onClose();
  };
  const create = (kind: string, path: string) => () => {
    onClose();
    void import('./GlobalCreate').then((m) => m.openCreate(kind as Parameters<typeof m.openCreate>[0]));
    void path;
  };
  const top = labels.top;
  return [
    ...(can('leads.create') ? [{ key: 'c-lead', group: f.create, label: f.createLabel(top.createLead), path: '/app/leads', run: create('lead', '/app/leads') }] : []),
    ...(can('contacts.create') ? [{ key: 'c-contact', group: f.create, label: f.createLabel(top.createContact), path: '/app/contacts', run: create('contact', '/app/contacts') }] : []),
    ...(can('deals.create') ? [{ key: 'c-deal', group: f.create, label: f.createLabel(top.createDeal), path: '/app/pipeline', run: to('/app/pipeline?add=1') }] : []),
    ...(can('tasks.create') ? [{ key: 'c-task', group: f.create, label: f.createLabel(top.createTask), path: '/app/tasks', run: create('task', '/app/tasks') }] : []),
    ...(can('calendar.create') ? [{ key: 'c-meet', group: f.create, label: f.createLabel(top.createMeeting), path: '/app/calendar', run: to('/app/calendar?new=1') }] : []),
    ...(can('site_visits.create') ? [{ key: 'c-visit', group: f.create, label: f.createLabel(top.createVisit), path: '/app/site-visits', run: create('visit', '/app/site-visits') }] : []),
    ...(can('projects.create') ? [{ key: 'c-project', group: f.create, label: f.createLabel(top.createProject), path: '/app/projects', run: to('/app/projects/new') }] : []),
    ...(can('quotations.create') ? [{ key: 'c-quote', group: f.create, label: f.createLabel(top.createQuote), path: '/app/quotations', run: to('/app/quotations/new') }] : []),
    ...(can('invoices.create') ? [{ key: 'c-inv', group: f.create, label: f.createLabel(top.createInvoice), path: '/app/invoices', run: create('invoice', '/app/invoices') }] : []),
    ...(can('purchase.create') ? [{ key: 'c-po', group: f.create, label: f.createLabel(top.createPo), path: '/app/purchase', run: create('po', '/app/purchase') }] : []),
    ...(can('documents.create') ? [{ key: 'c-doc', group: f.create, label: f.createLabel(top.createDoc), path: '/app/documents', run: create('document', '/app/documents') }] : []),
    ...goKeys.filter((g) => !g.permission || can(g.permission)).map((g) => ({ key: `go${g.path}`, group: f.goTo, label: f.goLabel(g.label), hint: `g ${g.key}`, path: g.path, run: to(g.path) })),
    ...settings.flatMap((g) => g.items.filter((i) => i.show).map((i) => ({ key: `set${i.to}`, group: labels.nav.settings, label: i.label, path: '/app/settings', run: to(i.to) }))),
    { key: 'keys', group: f.help, label: top.shortcuts, hint: '?', run: () => { onClose(); window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' })); } },
  ];
}
