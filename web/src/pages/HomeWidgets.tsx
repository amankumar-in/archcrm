import { Checkbox } from '@atlaskit/checkbox';
import { AddIcon, ChevronLeftIcon, ChevronRightIcon, RupeeIcon } from '../ui/icons';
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
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Loading } from '../components/common';
import { toast } from '../components/Toast';
import { labels } from '../labels';
import { api, openUnsaved } from '../lib/api';
import { dayKey as dayParam } from '../lib/calendar';
import { formatDateTime, labelOf, timeAgo, useLeadOptions } from '../lib/leads';
import { inr } from '../lib/money';
import { useIsMobile } from '../shell/use-is-mobile';
import { CallModal, isCall } from './tasks/CallModal';
import { workHref, type BoardData, type BoardTask } from '../lib/taskboard';
import { useSession } from '../session/SessionProvider';
import type { VisitSummary } from '../lib/visits';
import Button, { IconButton, LinkButton, LinkIconButton } from '../ui/Button';
import { formatDue, hasTime } from './tasks/due';
import { TaskPanel } from './tasks/TaskPanel';

const h = labels.home;
const t = h.t;

export type WidgetKey = 'meetings' | 'tasks' | 'attention' | 'metrics' | 'charts' | 'pipeline' | 'team';
type Layout = Array<{ key: WidgetKey; on: boolean }>;
/** The cards of Home in their three places. A card can be hidden or moved within its place. */
export const HOME_GROUPS: Array<{ title: string; note?: string; keys: WidgetKey[] }> = [
  { title: h.groups.today, keys: ['attention', 'meetings', 'tasks'] },
  { title: h.groups.side, keys: ['metrics', 'pipeline'] },
  { title: h.biz, note: h.groups.owners, keys: ['charts', 'team'] },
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
  status?: string | null;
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
export interface ClientUpdate {
  kind: 'accepted' | 'declined' | 'question' | 'drawing_ok' | 'drawing_changes' | 'news';
  id: string;
  at: string;
  name: string;
  ref: string | null;
  amount: number | null;
  detail: string | null;
  href: string;
  leadId: string | null;
  phone: string | null;
  owner: string | null;
  quotationId: string | null;
  taskId: string | null;
  notificationId: string | null;
  sentence: string | null;
}
interface HomeLists {
  attention: Attention[];
  updates: ClientUpdate[];
  toQuote: Array<{ id: string; leadId: string; client: string; visitor: string | null; at: string }>;
  uncalled: Array<{ id: string; name: string; phone: string | null; source: string; at: string }>;
  stock: { count: number; first: { material: string; place: string; locationId: string; unit: string; left: number; minimum: number } } | null;
}
export const useHomeLists = () => useQuery({ queryKey: ['dashboard', 'home'], queryFn: () => api<HomeLists>('/api/dashboard/home'), refetchInterval: 120_000 });
const DISMISS_KEY = 'archcrm.home.dismissed';

/** The first of each kind, then the second of each, so a long run of one kind never hides the others. */
function mixed(list: Row[]) {
  const kinds = new Map<string, Row[]>();
  for (const r of list) {
    const kind = r.key.split(':')[0]!;
    kinds.set(kind, [...(kinds.get(kind) ?? []), r]);
  }
  const out: Row[] = [];
  for (let i = 0; out.length < list.length; i++) for (const k of kinds.values()) if (k[i]) out.push(k[i]!);
  return out;
}

type Tone = 'late' | 'due' | 'plain';
interface Row {
  key: string;
  group: 'late' | 'today' | 'week' | 'noDue';
  tone: Tone;
  Icon: ComponentType<NewCoreIconProps>;
  title: string;
  detail: string;
  href?: string;
  pill?: { text: string; tone: Tone };
  actions?: ReactNode;
  /** One action only: it stays at the right of the row on a phone instead of taking a line of its own. */
  one?: boolean;
  sort: number;
}
/** How overdue, counted in calendar days (due 19 Dec, today 22 Dec = 3 days), or hours when it fell due today. */
const lateBy = (at: string | null, now: number) => {
  if (!at) return '';
  const days = Math.round((startOf(new Date(now)).getTime() - startOf(new Date(at)).getTime()) / DAY);
  return days < 1 ? t.hoursLate(Math.max(1, Math.round((now - new Date(at).getTime()) / 3_600_000))) : t.daysLate(days);
};

/**
 * One list for "what must I do": what is overdue (red), then the day in time order: meetings, site visits,
 * follow-ups and tasks. Each row carries the action that finishes it; its title opens the record.
 */
/** `waits`: on a first day an empty schedule stays away until something is in it. */
export function TodayCard({ show, waits }: { show: { attention: boolean; meetings: boolean; tasks: boolean }; waits?: boolean }) {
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
  const visits = useQuery({ queryKey: ['visits', 'upcoming', 'me'], queryFn: () => api<{ visits: VisitSummary[] }>('/api/site-visits?range=upcoming&assigned=me'), enabled: show.meetings && can('site_visits.view') });
  // The numbers of the leads to ring later today (the same request the page makes).
  const dash = useQuery({ queryKey: ['dashboard'], queryFn: () => api<{ leads: { today: Array<{ id: string; phone: string | null }> } | null }>('/api/dashboard') });
  const board = useQuery({ queryKey: ['task-board', 'home'], queryFn: () => api<BoardData>('/api/task-board?scope=mine&doneDays=0'), enabled: can('tasks.view') });
  const refreshTasks = async () => {
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
    await queryClient.invalidateQueries({ queryKey: ['menu-counts'] });
  };
  const complete = async (id: string) => {
    const set = async (status: string) => {
      await api(`/api/tasks/${id}`, { method: 'PATCH', quiet: true, json: { status } });
      await refreshTasks();
    };
    await set('done');
    toast(h.taskDone, { actions: [{ label: t.undo, run: () => void set('open') }] });
  };

  const [calling, setCalling] = useState<Parameters<typeof CallModal>[0]['task'] | null>(null);
  const leadOptions = useLeadOptions().data;
  const quoteFor = async (leadId: string) => {
    navigate(`/app/quotations/${await openUnsaved('quotations', '/api/quotations', { leadId })}`);
  };
  const logCall = (id: string, name: string) => setCalling({ id, kind: 'followup', title: t.followToday(name), leadId: id, dealId: null });

  const rows: Row[] = [];
  // One action leads: only the first overdue invoice's Record payment is the solid blue button.
  let ledPayment = false;
  const quiet = (k: string) => <Button appearance="subtle" spacing="compact" onClick={() => dismiss(k)}>{t.dismiss}</Button>;

  // Ring, then say how it went. WhatsApp is on the record, one press on the name.
  const ring = (id: string, name: string, phone?: string | null) => (
    <>
      {phone && <LinkIconButton spacing="compact" appearance="subtle" href={`tel:${phone}`} icon={PhoneIcon} label={`${labels.leads.call} ${name}`} />}
      <Button spacing="compact" onClick={() => logCall(id, name)}>{t.call}</Button>
    </>
  );

  /* Things waiting on you. Late ones only show while looking at today. */
  if (show.attention && isToday) {
    for (const x of lists.data?.attention ?? []) {
      const k = `${x.kind}:${x.id}`;
      if (x.kind === 'task') continue;
      if ((x.kind === 'quote' || x.kind === 'reply') && dismissed.includes(k)) continue;
      if (x.kind === 'invoice') {
        const lead = !ledPayment;
        ledPayment = true;
        rows.push({ key: k, group: 'late', tone: 'late', Icon: RupeeIcon, title: t.invoiceTitle(x.who ?? '', inr(x.amount ?? 0)), detail: t.invoiceDetail(x.ref ?? ''), href: x.href, pill: { text: lateBy(x.at, now), tone: 'late' }, sort: 0, one: true,
          actions: can('invoices.edit') && <LinkButton appearance={lead ? 'primary' : 'default'} spacing="compact" href={`${x.href}?pay=1`}>{t.recordPayment}</LinkButton> });
      } else if (x.kind === 'follow_up') {
        const href = `/app/leads/${x.id}`;
        rows.push({ key: k, group: 'late', tone: 'late', Icon: PhoneIcon, title: t.followToday(x.title), detail: '', href, pill: { text: lateBy(x.at, now), tone: 'late' }, sort: 2, one: true,
          actions: ring(x.id, x.title, x.phone) });
      } else if (x.kind === 'approval') {
        rows.push({ key: k, group: 'today', tone: 'due', Icon: CheckMarkIcon, title: x.title, detail: x.sub ?? t.approvalDetail, href: x.href, sort: -3, one: true, actions: <LinkButton spacing="compact" href={x.href}>{t.review}</LinkButton> });
      } else if (x.kind === 'reply') {
        rows.push({ key: k, group: 'today', tone: 'due', Icon: CommentIcon, title: t.replyTitle(x.title), detail: x.sub ?? '', href: x.href, sort: -2, actions: <><LinkButton spacing="compact" href={x.href}>{t.reply}</LinkButton>{quiet(k)}</> });
      } else {
        rows.push({ key: k, group: 'today', tone: 'due', Icon: FileIcon, title: x.title, detail: t.quoteDetail(x.sub, x.at ? timeAgo(x.at) : ''), href: x.href, sort: -1, one: true, actions: quiet(k) });
      }
    }
  }

  /* A finished visit waiting for its quotation, a new lead nobody has rung, material under its minimum. */
  if (show.attention && isToday) {
    for (const x of lists.data?.toQuote ?? []) {
      rows.push({ key: `toQuote:${x.id}`, group: 'today', tone: 'due', Icon: FileIcon, title: t.visitDone(x.client), detail: [x.visitor, formatDateTime(x.at)].filter(Boolean).join(' · '), href: `/app/leads/${x.leadId}`, sort: -5, one: true,
        actions: can('quotations.create') && <Button iconBefore={AddIcon} spacing="compact" onClick={() => void quoteFor(x.leadId)}>{t.newQuotation}</Button> });
    }
    for (const x of lists.data?.uncalled ?? []) {
      rows.push({ key: `lead:${x.id}`, group: 'today', tone: 'due', Icon: PhoneIcon, title: t.newLead(x.name), detail: [labelOf(leadOptions?.sources, x.source), formatDateTime(x.at)].filter(Boolean).join(' · '), href: `/app/leads/${x.id}`, sort: -4, one: true, actions: ring(x.id, x.name, x.phone) });
    }
    const low = lists.data?.stock;
    if (low) {
      const f = low.first;
      rows.push({ key: 'stock:low', group: 'today', tone: 'due', Icon: TaskIcon, title: low.count === 1 ? t.lowOne(f.material) : t.lowMany(low.count), detail: low.count === 1 ? t.lowDetail(`${f.left} ${f.unit}`, f.place, `${f.minimum} ${f.unit}`) : '', href: `/app/purchase/stock?place=${f.locationId}`, sort: -0.5, one: true,
        actions: <LinkButton spacing="compact" href={`/app/purchase/stock?place=${f.locationId}`}>{t.viewStock}</LinkButton> });
    }
  }

  /* Meetings, site visits and follow-ups of the day, in time order. */
  if (show.meetings) {
    for (const x of cal.data?.items ?? []) {
      const start = new Date(x.start).getTime();
      // What is over has left: a visit that was finished or missed its client, a meeting whose time has passed.
      if (x.kind === 'visit' && x.status !== 'scheduled' && x.status !== 'checked_in') continue;
      if (x.kind === 'event' && !x.allDay && isToday && new Date(x.end).getTime() < now) continue;
      const mins = (start - now) / 60_000;
      const soon = isToday && mins > 0 && mins <= 30;
      const pill = soon ? ({ text: h.startingSoon, tone: 'due' } as const) : undefined;
      const when = x.allDay ? h.allDay : timeFmt.format(new Date(x.start));
      const where = [x.client && !x.title.includes(x.client) ? x.client : null, x.location].filter(Boolean).join(' · ');
      if (x.kind === 'visit') {
        rows.push({ key: `visit:${x.id}`, group: 'today', tone: soon ? 'due' : 'plain', Icon: LocationIcon, title: `${when}  ${t.visitTitle(x.title)}`, detail: where, href: `/app/site-visits/${x.id}`, pill, one: true, sort: start,
          actions: x.location && <LinkButton spacing="compact" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.location)}`} target="_blank">{t.directions}</LinkButton> });
      } else if (x.kind === 'follow_up') {
        // An overdue follow-up is already in the Overdue group.
        if (isToday && start < now) continue;
        const href = `/app/leads/${x.leadId ?? x.id}`;
        const name = x.title.replace(/^Follow-up:\s*/i, '');
        const phone = dash.data?.leads?.today.find((l) => l.id === (x.leadId ?? x.id))?.phone;
        rows.push({ key: `follow:${x.id}`, group: 'today', tone: 'plain', Icon: PhoneIcon, title: `${when}  ${t.followToday(name)}`, detail: where, href, sort: start, one: true, actions: ring(x.leadId ?? x.id, name, phone) });
      } else {
        rows.push({ key: `event:${x.id}:${x.start}`, group: 'today', tone: soon ? 'due' : 'plain', Icon: CalendarIcon, title: `${when}  ${x.title}`, detail: [x.title.startsWith(t.meeting) ? null : t.meeting, where].filter(Boolean).join(', '), href: `/app/calendar?event=${x.id}`, pill, sort: start });
      }
    }
  }

  const dayEnd = day.getTime() + DAY;
  // Work given to me for the coming week shows today, so nothing new waits unseen.
  const weekEnd = dayEnd + 7 * DAY;
  if (show.meetings && isToday) {
    for (const x of visits.data?.visits ?? []) {
      const start = new Date(x.scheduledAt).getTime();
      if (start < dayEnd || start >= weekEnd) continue;
      rows.push({ key: `visit:${x.id}`, group: 'week', tone: 'plain', Icon: LocationIcon, title: t.visitTitle(x.contactName), detail: [formatDateTime(x.scheduledAt), x.address].filter(Boolean).join(' · '), href: `/app/site-visits/${x.id}`, sort: start });
    }
  }

  /* My tasks: overdue ones (while looking at today), the ones due on this day, the coming week's and those with no date. */
  const tasks = (board.data?.tasks ?? []) as BoardTask[];
  if (show.tasks) {
    const answered = new Set((lists.data?.updates ?? []).map((u) => u.taskId));
    for (const x of tasks.filter((y) => y.status !== 'done' && !answered.has(y.id))) {
      // Late follow-ups and today's are rows above; here only the coming week's.
      if (x.kind === 'followup') {
        const at = new Date(x.dueAt!).getTime();
        if (isToday && at >= dayEnd && at < weekEnd) rows.push({ key: `follow:${x.id}`, group: 'week', tone: 'plain', Icon: PhoneIcon, title: x.title, detail: formatDateTime(x.dueAt!), href: workHref(x)!, sort: at, one: true, actions: ring(x.id, x.leadName!, x.phone) });
        continue;
      }
      const k = `task:${x.id}`;
      const due = x.dueAt ? new Date(x.dueAt).getTime() : null;
      const href = workHref(x) ?? `?task=${x.id}`;
      const record = x.projectName ?? x.dealName ?? x.leadName;
      // A name that already says the record is not followed by it again.
      const on = record && !x.title.includes(record) ? record : '';
      // A task about a drawing or document shows the page; other tasks the tick box.
      const Icon = x.documentId ? FileIcon : TaskIcon;
      // Snags and RFIs are closed on their project.
      const actions = (x.kind ?? 'task') === 'task' && can('tasks.edit') && <Button spacing="compact" iconBefore={CheckMarkIcon} onClick={() => (isCall(x) ? setCalling(x) : void complete(x.id))}>{t.done}</Button>;
      if (due !== null && due < now && isToday) {
        rows.push({ key: k, group: 'late', tone: 'late', Icon, title: x.title, detail: t.taskDetail(on, formatDue(x.dueAt!)), href, pill: { text: lateBy(x.dueAt, now), tone: 'late' }, sort: 1, one: true, actions });
      } else if (due !== null && due >= day.getTime() && due < dayEnd) {
        rows.push({ key: k, group: 'today', tone: 'plain', Icon, title: x.title, detail: t.taskDetail(on, hasTime(x.dueAt!) ? timeFmt.format(new Date(due)) : ''), href, one: true, sort: Number.MAX_SAFE_INTEGER - 1, actions });
      } else if (isToday && due !== null && due >= dayEnd && due < weekEnd) {
        rows.push({ key: k, group: 'week', tone: 'plain', Icon, title: x.title, detail: t.taskDetail(on, formatDue(x.dueAt!)), href, one: true, sort: due, actions });
      } else if (isToday && due === null) {
        rows.push({ key: k, group: 'noDue', tone: 'plain', Icon, title: x.title, detail: on, href, one: true, sort: 0, actions });
      }
    }
  }
  rows.sort((a, b) => a.sort - b.sort);

  // A bad Monday still fits the screen: what is late, then today, each to a handful; the rest is one line.
  const isPhone = useIsMobile();
  const [all, setAll] = useState(false);
  const [lateMax, todayMax] = isPhone ? [3, 4] : [5, 7];
  const late = mixed(rows.filter((r) => r.group === 'late'));
  const today = rows.filter((r) => r.group === 'today');
  // Of a long day, some of each kind stay in view, still in time order.
  const todayShown = new Set(mixed(today).slice(0, todayMax).map((r) => r.key));
  const coming = rows.filter((r) => r.group === 'week');
  const undated = rows.filter((r) => r.group === 'noDue');
  const groups = [
    { key: 'late', name: t.late, list: late, max: lateMax },
    { key: 'today', name: t.today, list: today, max: todayMax },
    { key: 'week', name: t.week, list: coming, max: late.length || today.length ? 0 : todayMax },
    { key: 'noDue', name: t.noDue, list: undated, max: 0 },
  ];
  const hidden = groups.some((g) => g.list.length > g.max);
  const pending = (show.attention && lists.isPending) || (show.meetings && cal.isPending) || (show.tasks && can('tasks.view') && board.isPending) || (show.meetings && can('site_visits.view') && visits.isPending);
  const heading = isToday ? t.title : weekdayFmt.format(day);

  if (waits && isToday && !rows.length && !openTask) return null;

  const line = (r: Row) => (
    <li key={r.key} className={r.one ? 'item item-one' : 'item'}>
      <span className={r.tone === 'late' ? 'ic ic-late' : r.tone === 'due' ? 'ic ic-due' : 'ic'} aria-hidden="true">
        <r.Icon label="" color="currentColor" />
      </span>
      <span className="item-main">
        {r.href ? <Link to={r.href} className="item-title">{r.title}</Link> : <span className="item-title">{r.title}</span>}
        {(r.detail || r.pill) && (
          <span className={r.detail ? 'item-detail' : 'item-detail narrow-only'}>
            {r.detail}
            {/* On a phone the state follows the detail in words, so the row stays two lines. */}
            {r.pill && <span className={r.pill.tone === 'late' ? 'item-state t-late' : 'item-state t-due'}>{`${r.detail ? ' · ' : ''}${r.pill.text}`}</span>}
          </span>
        )}
      </span>
      {r.pill && <span className={r.pill.tone === 'late' ? 'pill pill-late item-pill' : 'pill pill-due item-pill'}>{r.pill.text}</span>}
      {r.actions && <span className="item-acts">{r.actions}</span>}
    </li>
  );

  return (
    <section className="card today" aria-labelledby="home-today">
      <div className="today-head">
        <h2 className="card-title" id="home-today">{heading}</h2>
        <span className="today-days">
          <IconButton appearance="subtle" spacing="compact" icon={ChevronLeftIcon} label={t.prevDay} onClick={() => setDay(new Date(day.getTime() - DAY))} />
          <IconButton appearance="subtle" spacing="compact" icon={ChevronRightIcon} label={t.nextDay} onClick={() => setDay(new Date(day.getTime() + DAY))} />
          {!isToday && <Button appearance="subtle" spacing="compact" onClick={() => setDay(startOf(new Date()))}>{t.backToday}</Button>}
        </span>
        <span className="today-add">
          {can('tasks.create') && <Button spacing="compact" iconBefore={AddIcon} onClick={() => setTask('new')}>{t.addTask}</Button>}
          {can('calendar.create') && <Button spacing="compact" iconBefore={AddIcon} onClick={() => navigate(`/app/calendar?new=1&newDay=${dayParam(day)}`)}>{t.addMeeting}</Button>}
        </span>
      </div>

      {pending ? (
        <Loading />
      ) : rows.length === 0 ? (
        <p className="t-detail today-empty">{isToday ? t.nothing : t.nothingDay}</p>
      ) : (
        <>
          {!all && !late.length && !today.length && !coming.length && <p className="t-detail today-empty">{isToday ? t.nothing : t.nothingDay}</p>}
          {groups.map((g) => {
            const list = all ? g.list : g.key === 'today' ? g.list.filter((r) => todayShown.has(r.key)) : g.list.slice(0, g.max);
            return list.length > 0 && (
              <Fragment key={g.key}>
                <h3 className={g.key === 'late' ? 'today-group t-late' : 'today-group'}>
                  {g.name} <span className="today-count">{g.list.length}</span>
                </h3>
                <ul className="home-list">{list.map(line)}</ul>
              </Fragment>
            );
          })}
          {hidden && (
            <button type="button" className="lk today-more" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? t.less : t.showAll(rows.length)}
            </button>
          )}
        </>
      )}

      {/* A task opens over Home, so closing it brings you back here. */}
      {calling && <CallModal task={calling} onClose={() => setCalling(null)} />}
      {openTask && board.data && (
        <TaskPanel
          taskId={openTask === 'new' ? null : openTask}
          board={board.data}
          defaults={{ assignedTo: user?.id ?? null, projectId: null }}
          onClose={() => {
            setTask(null);
            void refreshTasks();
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
