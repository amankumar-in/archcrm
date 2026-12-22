import { Checkbox } from '@atlaskit/checkbox';
import { AddIcon, ChevronRightIcon, RupeeIcon } from '../ui/icons';
import { ArrowDownIcon } from '../ui/icons';
import { ArrowUpIcon } from '../ui/icons';
import { CalendarIcon } from '../ui/icons';
import { CheckMarkIcon } from '../ui/icons';
import { CommentIcon } from '../ui/icons';
import { FileIcon } from '../ui/icons';
import { LocationIcon } from '../ui/icons';
import { PhoneIcon } from '../ui/icons';
import { TaskIcon } from '../ui/icons';
import type { NewCoreIconProps } from '../ui/icons';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Loading } from '../components/common';
import { toast } from '../components/Toast';
import { labels } from '../labels';
import { api } from '../lib/api';
import { dayKey as dayParam } from '../lib/calendar';
import { formatDate, timeAgo } from '../lib/leads';
import { inr } from '../lib/money';
import { workHref, workKey, type BoardData, type BoardTask } from '../lib/taskboard';
import { useSession } from '../session/SessionProvider';
import Button, { IconButton, LinkButton } from '../ui/Button';
import { TaskPanel } from './tasks/TaskPanel';

const h = labels.home;
const t = h.t;

export type WidgetKey = 'meetings' | 'tasks' | 'attention' | 'recent' | 'metrics' | 'charts' | 'pipeline' | 'team' | 'newLeads';
type Layout = Array<{ key: WidgetKey; on: boolean }>;
/** The cards of Home in their three places. A card can be hidden or moved within its place. */
export const HOME_GROUPS: Array<{ title: string; note?: string; keys: WidgetKey[] }> = [
  { title: h.groups.today, keys: ['attention', 'meetings', 'tasks'] },
  { title: h.groups.side, keys: ['metrics', 'pipeline'] },
  { title: h.biz, note: h.groups.owners, keys: ['charts', 'team', 'newLeads', 'recent'] },
];
export const DEFAULT_LAYOUT: Layout = HOME_GROUPS.flatMap((g) => g.keys.map((key) => ({ key, on: true })));
const LAYOUT_KEY = 'archcrm.home.layout';
export function loadLayout(): Layout {
  try {
    const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? 'null') as Layout | null;
    if (!saved) return DEFAULT_LAYOUT;
    // Cards added after the layout was saved go at the end, switched on.
    return [...saved.filter((w) => DEFAULT_LAYOUT.some((d) => d.key === w.key)), ...DEFAULT_LAYOUT.filter((d) => !saved.some((w) => w.key === d.key))];
  } catch {
    return DEFAULT_LAYOUT;
  }
}
export const saveLayoutTo = (l: Layout) => localStorage.setItem(LAYOUT_KEY, JSON.stringify(l));

const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const weekdayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const DAY = 86_400_000;

interface CalItem {
  kind: string;
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  client?: string | null;
  location: string | null;
  leadId?: string | null;
}
interface Attention {
  kind: 'follow_up' | 'task' | 'quote' | 'invoice' | 'reply' | 'approval';
  id: string;
  title: string;
  sub: string | null;
  href: string;
  at: string | null;
  amount?: number;
  who?: string | null;
  ref?: string | null;
  phone?: string | null;
}
interface HomeLists {
  attention: Attention[];
  recent: Array<{ kind: 'lead' | 'deal' | 'contact' | 'task'; id: string; title: string; status: string | null; at: string; href: string }>;
}
export const useHomeLists = () => useQuery({ queryKey: ['dashboard', 'home'], queryFn: () => api<HomeLists>('/api/dashboard/home'), refetchInterval: 120_000 });
const DISMISS_KEY = 'archcrm.home.dismissed';

type Tone = 'late' | 'due' | 'plain';
type Tab = 'all' | 'attention' | 'meetings' | 'tasks' | 'done';
interface Row {
  key: string;
  group: 'late' | 'today';
  tab: Exclude<Tab, 'all' | 'done'>;
  tone: Tone;
  Icon: ComponentType<NewCoreIconProps>;
  title: string;
  detail: string;
  href?: string;
  pill?: { text: string; tone: Tone };
  actions: ReactNode;
  /** One action only: it stays at the right of the row on a phone instead of taking a line of its own. */
  one?: boolean;
  /** On a phone the whole row opens the record, shown by an arrow. */
  nav?: boolean;
  sort: number;
}

/** How overdue, counted in calendar days (due 19 Dec, today 22 Dec = 3 days), or hours when it fell due today. */
const lateBy = (at: string | null, now: number) => {
  if (!at) return '';
  const days = Math.round((startOf(new Date(now)).getTime() - startOf(new Date(at)).getTime()) / DAY);
  return days < 1 ? t.hoursLate(Math.max(1, Math.round((now - new Date(at).getTime()) / 3_600_000))) : t.daysLate(days);
};

/**
 * One list for "what must I do": what is late (red), then today in time order. Meetings, site visits, follow-ups,
 * tasks and things waiting on you used to sit in three cards with three counts; here each appears once, and the
 * tabs are the counts.
 */
export function TodayCard({ show }: { show: { attention: boolean; meetings: boolean; tasks: boolean } }) {
  const { user, can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const openTask = params.get('task');
  const setTask = (id: string | null) =>
    setParams((p) => {
      if (id) p.set('task', id);
      else p.delete('task');
      return p;
    });
  const [tab, setTab] = useState<Tab>('all');
  const [day, setDay] = useState(() => startOf(new Date()));
  const isToday = startOf(new Date()).getTime() === day.getTime();
  // The clock moves once a minute so "Starting soon" and "late" turn on time.
  const [now, setNow] = useState(() => new Date().getTime());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date().getTime()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const [dismissed, setDismissed] = useState<string[]>(() => JSON.parse(sessionStorage.getItem(DISMISS_KEY) ?? '[]') as string[]);
  const dismiss = (k: string) => {
    const next = [...dismissed, k];
    setDismissed(next);
    sessionStorage.setItem(DISMISS_KEY, JSON.stringify(next));
  };

  const lists = useHomeLists();
  const cal = useQuery({
    queryKey: ['calendar', 'home', day.toDateString()],
    queryFn: () => api<{ items: CalItem[] }>(`/api/calendar?from=${encodeURIComponent(day.toISOString())}&to=${encodeURIComponent(new Date(day.getTime() + DAY).toISOString())}&kinds=event,visit,follow_up`),
    enabled: show.meetings,
  });
  const board = useQuery({ queryKey: ['task-board', 'home'], queryFn: () => api<BoardData>('/api/task-board?scope=mine&doneDays=7'), enabled: can('tasks.view') });

  const complete = async (id: string) => {
    await api(`/api/tasks/${id}`, { method: 'PATCH', quiet: true, json: { status: 'done' } });
    toast(h.taskDone, { actions: [{ label: t.undo, run: async () => { await api(`/api/tasks/${id}`, { method: 'PATCH', quiet: true, json: { status: 'open' } }); await queryClient.invalidateQueries({ queryKey: ['task-board'] }); await queryClient.invalidateQueries({ queryKey: ['menu-counts'] }); } }] });
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
    await queryClient.invalidateQueries({ queryKey: ['menu-counts'] });
  };

  const rows: Row[] = [];
  // One action leads: only the first overdue invoice's Record payment is the solid blue button.
  let ledPayment = false;
  const quiet = (k: string) => <Button appearance="subtle" spacing="compact" onClick={() => dismiss(k)}>{t.dismiss}</Button>;
  const openBtn = (href: string, label: string = t.open) => <LinkButton spacing="compact" href={href}>{label}</LinkButton>;
  /** "Open" on a row whose title already opens it: shown on desktop, dropped on a phone where the whole row is the link. */
  const openWide = (href: string) => <span className="wide-only"><LinkButton spacing="compact" href={href}>{t.open}</LinkButton></span>;

  /* Things waiting on you. Late ones only show while looking at today. */
  if (show.attention && isToday) {
    for (const x of lists.data?.attention ?? []) {
      const k = `${x.kind}:${x.id}`;
      if (dismissed.includes(k) || x.kind === 'task') continue;
      if (x.kind === 'invoice') {
        const lead = !ledPayment;
        ledPayment = true;
        rows.push({ key: k, group: 'late', tab: 'attention', tone: 'late', Icon: RupeeIcon, title: t.invoiceTitle(x.ref ?? x.title, x.who ?? '', inr(x.amount ?? 0)), detail: t.invoiceDetail, href: x.href, pill: { text: lateBy(x.at, now), tone: 'late' }, sort: 0,
          actions: <>{can('invoices.edit') && <LinkButton appearance={lead ? 'primary' : 'default'} spacing="compact" href={`${x.href}?pay=1`}>{t.recordPayment}</LinkButton>}{openBtn(x.href)}{quiet(k)}</> });
      } else if (x.kind === 'follow_up') {
        rows.push({ key: k, group: 'late', tab: 'attention', tone: 'late', Icon: PhoneIcon, title: t.followTitle(x.title), detail: t.followDetail(x.phone ?? null, x.at ? formatDate(x.at) : ''), href: `/app/leads/${x.id}`, pill: { text: lateBy(x.at, now), tone: 'late' }, sort: 2,
          actions: <>{openBtn(x.href, t.call)}{quiet(k)}</> });
      } else if (x.kind === 'approval') {
        rows.push({ key: k, group: 'today', tab: 'attention', tone: 'due', Icon: CheckMarkIcon, title: x.title, detail: x.sub ?? t.approvalDetail, href: x.href, sort: -3, one: true, actions: openBtn(x.href, t.review) });
      } else if (x.kind === 'reply') {
        rows.push({ key: k, group: 'today', tab: 'attention', tone: 'due', Icon: CommentIcon, title: t.replyTitle(x.title), detail: x.sub ?? '', href: x.href, sort: -2, actions: <>{openBtn(x.href, t.reply)}{quiet(k)}</> });
      } else {
        rows.push({ key: k, group: 'today', tab: 'attention', tone: 'due', Icon: FileIcon, title: t.quoteTitle(x.title), detail: t.quoteDetail(x.sub, x.at ? timeAgo(x.at) : ''), href: x.href, sort: -1, actions: <>{openBtn(x.href)}{quiet(k)}</> });
      }
    }
  }

  /* Meetings, site visits and follow-ups of the day, in time order. */
  if (show.meetings) {
    for (const x of cal.data?.items ?? []) {
      const start = new Date(x.start).getTime();
      const mins = (start - now) / 60_000;
      const soon = isToday && mins > 0 && mins <= 30;
      const when = x.allDay ? h.allDay : timeFmt.format(new Date(x.start));
      const where = [x.client && !x.title.includes(x.client) ? x.client : null, x.location].filter(Boolean).join(' · ');
      if (x.kind === 'visit') {
        const href = `/app/site-visits/${x.id}`;
        rows.push({ key: `visit:${x.id}`, group: 'today', tab: 'meetings', tone: soon ? 'due' : 'plain', Icon: LocationIcon, title: `${when}  ${t.visitTitle(x.title)}`, detail: where || t.visit, href, pill: soon ? { text: h.startingSoon, tone: 'due' } : undefined, one: true, sort: start,
          actions: <>{x.location && <LinkButton spacing="compact" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.location)}`} target="_blank">{t.directions}</LinkButton>}{openWide(href)}</> });
      } else if (x.kind === 'follow_up') {
        // An overdue follow-up is already in the Late group.
        if (isToday && start < now) continue;
        const href = `/app/leads/${x.leadId ?? x.id}`;
        rows.push({ key: `follow:${x.id}`, group: 'today', tab: 'meetings', tone: 'plain', Icon: PhoneIcon, title: `${when}  ${t.followToday(x.title.replace(/^Follow-up:\s*/i, ''))}`, detail: where || labels.home.attentionKinds.follow_up!, href, sort: start, one: true, actions: openBtn(`${href}?log=call`, t.call) });
      } else {
        const href = `/app/calendar?event=${x.id}`;
        rows.push({ key: `event:${x.id}:${x.start}`, group: 'today', tab: 'meetings', tone: soon ? 'due' : 'plain', Icon: CalendarIcon, title: `${when}  ${x.title}`, detail: [t.meeting, where].filter(Boolean).join(', '), href, pill: soon ? { text: h.startingSoon, tone: 'due' } : undefined, sort: start, one: true, nav: true, actions: openWide(href) });
      }
    }
  }

  /* My tasks: late ones (while looking at today), then the ones due on this day. */
  const tasks = (board.data?.tasks ?? []) as BoardTask[];
  const openTasks = tasks.filter((x) => x.status !== 'done');
  const dayEnd = day.getTime() + DAY;
  let later = 0;
  if (show.tasks) {
    for (const x of openTasks) {
      const k = `task:${x.id}`;
      if (dismissed.includes(k)) continue;
      const due = x.dueAt ? new Date(x.dueAt).getTime() : null;
      const href = workHref(x) ?? `?task=${x.id}`;
      const isTask = (x.kind ?? 'task') === 'task';
      const on = x.projectName ?? x.dealName ?? x.leadName ?? null;
      // A task about a drawing or document shows the page; other tasks the tick box.
      const Icon = x.documentId ? FileIcon : TaskIcon;
      const doneBtn = isTask && <Button spacing="compact" iconBefore={CheckMarkIcon} onClick={() => void complete(x.id)}>{t.done}</Button>;
      if (due !== null && due < now && isToday) {
        rows.push({ key: k, group: 'late', tab: 'tasks', tone: 'late', Icon, title: x.title, detail: t.taskDetail(workKey(x), on, t.dueOn(formatDate(x.dueAt!))), href, pill: { text: lateBy(x.dueAt, now), tone: 'late' }, sort: 1, actions: <>{doneBtn}{openBtn(href)}<span className="narrow-only">{quiet(k)}</span></> });
      } else if (due !== null && due >= day.getTime() && due < dayEnd) {
        rows.push({ key: k, group: 'today', tab: 'tasks', tone: 'plain', Icon, title: x.title, detail: t.taskDetail(workKey(x), on, isToday ? t.dueToday : ''), href, one: true, sort: Number.MAX_SAFE_INTEGER - 1, actions: <>{doneBtn}{openWide(href)}</> });
      } else if (due === null || due >= dayEnd) later += 1;
    }
  }
  rows.sort((a, b) => (a.group === b.group ? a.sort - b.sort : a.group === 'late' ? -1 : 1));

  const done = tasks.filter((x) => x.status === 'done');
  const count = (k: Tab) => (k === 'all' ? rows.length : k === 'done' ? done.length : rows.filter((r) => r.tab === k).length);
  const tabs: Tab[] = ['all', ...(show.attention ? (['attention'] as Tab[]) : []), ...(show.meetings ? (['meetings'] as Tab[]) : []), ...(show.tasks ? (['tasks', 'done'] as Tab[]) : [])];
  const shown = tab === 'all' ? rows : rows.filter((r) => r.tab === tab);
  const pending = (show.attention && lists.isPending) || (show.meetings && cal.isPending) || (show.tasks && can('tasks.view') && board.isPending);

  const line = (r: Row) => (
    <li key={r.key} className={r.one ? 'item item-one' : 'item'}>
      {r.nav && r.href && <Link to={r.href} className="item-cover" aria-hidden="true" tabIndex={-1} />}
      <span className={r.tone === 'late' ? 'ic ic-late' : r.tone === 'due' ? 'ic ic-due' : 'ic'} aria-hidden="true">
        <r.Icon label="" color="currentColor" />
      </span>
      <span className="item-main">
        {r.href ? <Link to={r.href} className="item-title">{r.title}</Link> : <span className="item-title">{r.title}</span>}
        <span className="item-detail">
          {r.detail}
          {/* On a phone the state follows the detail in words, so the row stays two lines. */}
          {r.pill && <span className={r.pill.tone === 'late' ? 'item-state t-late' : 'item-state t-due'}>{` · ${r.pill.text}`}</span>}
        </span>
      </span>
      {r.pill && <span className={r.pill.tone === 'late' ? 'pill pill-late item-pill' : 'pill pill-due item-pill'}>{r.pill.text}</span>}
      <span className="item-acts">{r.actions}</span>
      {r.nav && <span className="item-go" aria-hidden="true"><ChevronRightIcon label="" size="small" /></span>}
    </li>
  );
  const group = (g: 'late' | 'today') => {
    const list = shown.filter((r) => r.group === g);
    if (!list.length) return null;
    return (
      <>
        <h3 className={g === 'late' ? 'today-group t-late' : 'today-group'}>{g === 'late' ? t.late : isToday ? t.today : weekdayFmt.format(day)}</h3>
        <ul className="home-list">{list.map(line)}</ul>
      </>
    );
  };

  return (
    <section className="card today" aria-labelledby="home-today">
      <div className="today-head">
        <h2 className="card-title" id="home-today">{isToday ? t.title : weekdayFmt.format(day)}</h2>
        <div className="tabs today-tabs" role="tablist" aria-label={t.title}>
          {tabs.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className="tab tab-chip" onClick={() => setTab(k)}>
              {t.tabs[k]}
              {k !== 'done' && <span className={count(k) ? 'tab-n' : 'tab-n is-zero'}>{count(k)}</span>}
            </button>
          ))}
        </div>
        <span className="today-add">
          {can('tasks.create') && <Button spacing="compact" iconBefore={AddIcon} onClick={() => setTask('new')}>{t.addTask}</Button>}
          {can('calendar.create') && <Button spacing="compact" iconBefore={AddIcon} onClick={() => navigate(`/app/calendar?new=1&newDay=${dayParam(day)}`)}>{t.addMeeting}</Button>}
        </span>
      </div>

      {pending ? (
        <Loading />
      ) : tab === 'done' ? (
        done.length === 0 ? (
          <p className="t-detail today-empty">{t.nothingTab.done}</p>
        ) : (
          <ul className="home-list">
            {done.slice(0, 12).map((x) => (
              <li key={x.id} className="item">
                <span className="ic ic-done" aria-hidden="true"><CheckMarkIcon label="" color="currentColor" /></span>
                <span className="item-main">
                  <Link to={workHref(x) ?? `?task=${x.id}`} className="item-title">{x.title}</Link>
                  <span className="item-detail">{x.projectName ?? x.dealName ?? x.leadName ?? workKey(x)}</span>
                </span>
                <span className="pill pill-done">{t.done}</span>
              </li>
            ))}
          </ul>
        )
      ) : shown.length === 0 ? (
        <p className="t-detail today-empty">{!isToday ? t.nothingDay : tab === 'all' ? t.nothing : t.nothingTab[tab]}</p>
      ) : (
        <>
          {group('late')}
          {group('today')}
        </>
      )}

      <div className="today-foot">
        {show.tasks && can('tasks.view') && <span className="t-detail fill">{later > 0 ? t.moreLater(later) : ''}</span>}
        {show.tasks && can('tasks.view') && <Link className="lk" to="/app/tasks">{t.openWork}</Link>}
        <span className="today-days">
          {!isToday && <Button appearance="subtle" spacing="compact" onClick={() => setDay(startOf(new Date()))}>{t.backToday}</Button>}
          <Button appearance="subtle" spacing="compact" onClick={() => setDay(new Date(day.getTime() - DAY))}>{t.prevDay}</Button>
          <Button appearance="subtle" spacing="compact" onClick={() => setDay(new Date(day.getTime() + DAY))}>{t.nextDay}</Button>
        </span>
      </div>

      {/* A task opens over Home, so closing it brings you back here. */}
      {openTask && board.data && (
        <TaskPanel
          taskId={openTask === 'new' ? null : openTask}
          board={board.data}
          defaults={{ assignedTo: user?.id ?? null, projectId: null }}
          onClose={() => {
            setTask(null);
            void queryClient.invalidateQueries({ queryKey: ['task-board'] });
            void queryClient.invalidateQueries({ queryKey: ['menu-counts'] });
          }}
          onCreated={(id) => setTask(id)}
        />
      )}
    </section>
  );
}

/** Customise Home: which cards show and in what order within their place on the page. Only you see this layout. */
export function CustomiseHome({ layout, onSave, onClose }: { layout: Layout; onSave: (l: Layout) => void; onClose: () => void }) {
  const [list, setList] = useState(layout);
  const inGroup = (keys: WidgetKey[]) => list.filter((w) => keys.includes(w.key));
  const move = (key: WidgetKey, keys: WidgetKey[], by: number) =>
    setList((l) => {
      const g = l.filter((w) => keys.includes(w.key));
      const i = g.findIndex((w) => w.key === key);
      const other = g[i + by];
      if (!other) return l;
      const n = [...l];
      const a = n.findIndex((w) => w.key === key);
      const b = n.findIndex((w) => w.key === other.key);
      [n[a], n[b]] = [n[b]!, n[a]!];
      return n;
    });
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader hasCloseButton>
        <ModalTitle>{h.customise}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <p className="t-detail">{h.customiseIntro}</p>
        {HOME_GROUPS.map((g) => (
          <section key={g.title} className="home-layout-group">
            <h3 className="today-group">
              {g.title}
              {g.note && <span className="t-detail"> {g.note}</span>}
            </h3>
            <ol className="home-layout">
              {inGroup(g.keys).map((w, i, all) => (
                <li key={w.key} className="item item-sm">
                  <Checkbox label={<span><span className="t-title">{h.w[w.key]}</span> <span className="t-detail">{h.wAbout[w.key]}</span></span>} isChecked={w.on} onChange={(e) => setList((l) => l.map((x) => (x.key === w.key ? { ...x, on: e.currentTarget.checked } : x)))} />
                  <span className="fill" />
                  <IconButton appearance="subtle" spacing="compact" icon={ArrowUpIcon} label={h.moveUp(h.w[w.key])} isDisabled={i === 0} onClick={() => move(w.key, g.keys, -1)} />
                  <IconButton appearance="subtle" spacing="compact" icon={ArrowDownIcon} label={h.moveDown(h.w[w.key])} isDisabled={i === all.length - 1} onClick={() => move(w.key, g.keys, 1)} />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </ModalBody>
      <ModalFooter>
        <button type="button" className="lk" onClick={() => setList(DEFAULT_LAYOUT)}>{h.resetLayout}</button>
        <span className="fill" />
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" onClick={() => onSave(list)}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
