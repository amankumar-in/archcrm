import Button, { IconButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { DropdownItem, DropdownItemCheckbox, DropdownItemCheckboxGroup, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import AddIcon from '@atlaskit/icon/core/add';
import CalendarIcon from '@atlaskit/icon/core/calendar';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import ChevronUpIcon from '@atlaskit/icon/core/chevron-up';
import ClockIcon from '@atlaskit/icon/core/clock';
import CopyIcon from '@atlaskit/icon/core/copy';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import CrossIcon from '@atlaskit/icon/core/cross';
import DeleteIcon from '@atlaskit/icon/core/delete';
import EditIcon from '@atlaskit/icon/core/edit';
import LocationIcon from '@atlaskit/icon/core/location';
import PeopleGroupIcon from '@atlaskit/icon/core/people-group';
import PersonIcon from '@atlaskit/icon/core/person';
import PhoneIcon from '@atlaskit/icon/core/phone';
import PageIcon from '@atlaskit/icon/core/page';
import Popup from '@atlaskit/popup';
import Textfield from '@atlaskit/textfield';
import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { createPortal } from 'react-dom';
import { ErrorNotice, useConfirm } from '../../components/common';
import { Initials } from '../../components/Initials';
import { api } from '../../lib/api';
import {
  dayKey,
  formatDay,
  formatMonth,
  formatRange,
  formatShortDay,
  formatTime,
  formatWeekday,
  GRID_ROWS,
  kinds,
  layoutDay,
  monthGrid,
  nowRow,
  onDay,
  parseDay,
  rangeFor,
  sameDay,
  shift,
  timeKey,
  type CalendarItem,
} from '../../lib/calendar';
import { formatPhone, useMembers } from '../../lib/leads';
import { useVisitOptions } from '../../lib/visits';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';
import { FeedModal, NotifyBanner } from './CalendarPage';
import { BottomSheet, Fab } from '../../components/Phone';
import MenuIcon from '@atlaskit/icon/core/menu';
import TaskIcon from '@atlaskit/icon/core/task';
import SearchIcon from '@atlaskit/icon/core/search';
import { EventModal } from './EventModal';
import { repeatWords } from '../../lib/calendar';
import { isOverdueTask } from '../../lib/taskboard';

const t = labels.calendar;
const VIEWS = ['day', '3day', '4day', 'week', 'month', 'year', 'agenda', 'team'] as const;
/** Google Calendar's view letters (CAL-044). */
const VIEW_KEYS: Record<string, string> = { day: 'D', week: 'W', month: 'M', year: 'Y', agenda: 'A', '4day': 'X', team: 'T' };
/** The display time zone in words and as an offset, as Google Calendar's footer and gutter show it (CAL-121, CAL-022). */
const zonePart = (type: 'long' | 'longOffset') => new Intl.DateTimeFormat('en-IN', { timeZoneName: type }).formatToParts(new Date()).find((x) => x.type === 'timeZoneName')?.value ?? '';
const ZONE_CITY = (Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop() ?? '').replace(/_/g, ' ').replace(/^Calcutta$/, 'Kolkata');
const ZONE_WORDS = `${zonePart('long')}${ZONE_CITY ? ` - ${ZONE_CITY}` : ''}`;
const ZONE_OFFSET = zonePart('longOffset');
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const SLOT_MIN = 15;
const MONTH_CHIPS = 3;
const ALLDAY_LANES = 3;
const itemKey = (i: CalendarItem) => `${i.kind}|${i.id}|${i.start}`;
/** What can be dragged to a new time: timed meetings, scheduled visits, tasks and follow-ups. */
const movable = (i: CalendarItem) => !i.allDay && i.kind !== 'stage' && i.kind !== 'delivery' && (i.kind !== 'visit' || i.status === 'scheduled');
const resizable = (i: CalendarItem) => i.kind === 'event' && !i.allDay && i.start !== i.end;
const slotTime = (day: Date, slot: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, slot * SLOT_MIN);
const slotOf = (d: Date) => Math.floor((d.getHours() * 60 + d.getMinutes()) / SLOT_MIN);

type Drag =
  | { mode: 'create'; col: number; from: number; to: number }
  | { mode: 'move'; item: CalendarItem; col: number; slot: number; grab: number; length: number; moved: boolean }
  | { mode: 'resize'; item: CalendarItem; col: number; start: number; to: number };

interface Col {
  key: string;
  day: Date;
  today: boolean;
  items: CalendarItem[];
  head: ReactNode;
}

/**
 * The calendar, modelled on Google Calendar: create from a rail button or by clicking or dragging on the grid, a quick
 * create popover with "More options", drag to move, drag the bottom edge to resize, an event popover with actions,
 * a mini month, calendars and teammates to show or hide, the current-time line and keyboard shortcuts.
 */
/** Event detail on a phone: a full page with close at the top left and the actions pinned at the bottom (CAL-164). */
function PhoneDetail({ onClose, label, children }: { onClose: () => void; label: string; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="ph-full" role="dialog" aria-modal="true">
      <div className="ph-full-bar">
        <IconButton appearance="subtle" icon={CrossIcon} label={label} onClick={onClose} />
      </div>
      <div className="ph-full-body">{children}</div>
    </div>,
    document.body,
  );
}

/** Six weeks starting on the Monday on or before the 1st. */
function monthGridOf(month: Date) {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  start.setDate(1 - ((start.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}
const nowMsRef = () => performance.now() + performance.timeOrigin;

export function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const { can, role, user } = useSession();
  const [askConfirm, confirmDialog] = useConfirm();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const purposes = useVisitOptions().data?.purposes ?? [];
  const seeAll = role?.recordAccess === 'all';
  const allowed = VIEWS.filter((v) => (v !== 'team' || seeAll) && (v !== '3day' || isMobile) && (v !== '4day' || !isMobile));
  const fallback = isMobile ? 'agenda' : 'week';
  const view = (allowed as readonly string[]).includes(params.get('view') ?? '') ? (params.get('view') as (typeof VIEWS)[number]) : fallback;
  const anchor = params.get('date') ? parseDay(params.get('date') as string) : new Date();
  // On a phone, project stages repeat on every day they cover and crowd the day out, so they start hidden.
  const hidden = new Set((params.get('hide') ?? (isMobile ? 'stage' : '')).split(',').filter((k) => k && k !== 'none'));
  const team = seeAll && params.get('team') === '1';
  const people = new Set((params.get('people') ?? '').split(',').filter(Boolean));
  const [error, setError] = useState<Error | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [drag, setDrag] = useState<Drag | null>(null);
  const [quick, setQuick] = useState<{ col: number; from: number; to: number; title: string; type: string } | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [morePopup, setMorePopup] = useState<string | null>(null);
  const [feedOpen, setFeedOpen] = useState(false);
  const [miniMonth, setMiniMonth] = useState(() => new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  const colRefs = useRef<Array<HTMLDivElement | null>>([]);
  const swipeRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const [stripOpen, setStripOpen] = useState(false);
  const [alldayOpen, setAlldayOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(() => localStorage.getItem('archcrm.cal.rail') !== '0');
  const [railSheet, setRailSheet] = useState(false);
  const [createSheet, setCreateSheet] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  // The current-time line moves every minute.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const range0 = rangeFor(view, anchor);
  const { from, to } = range0;
  // Show Saturday and Sunday separately: many Indian studios work Saturdays (research note 8).
  const showSat = params.get('sat') !== '0';
  const showSun = params.get('sun') !== '0';
  const showDone = params.get('done') !== '0';
  const days = view === 'week' || view === 'month' ? range0.days.filter((d) => (showSat || d.getDay() !== 6) && (showSun || d.getDay() !== 0)) : range0.days;
  const shown = kinds.filter((k) => !hidden.has(k));
  const who = view === 'team' || team ? 'all' : 'me';
  const projectFilter = params.get('project') ?? '';
  const projectsList = useQuery({ queryKey: ['projects', 'picker'], queryFn: () => api<{ projects: Array<{ id: string; name: string; clientName: string }> }>('/api/projects?status=active'), enabled: can('projects.view') });
  const queryKey = ['calendar', from.toISOString(), to.toISOString(), who, shown.join(','), projectFilter];
  const query = useQuery({
    queryKey,
    queryFn: () => api<{ items: CalendarItem[] }>(`/api/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&who=${who}&kinds=${shown.join(',') || 'none'}${projectFilter ? `&projectId=${projectFilter}` : ''}`),
    placeholderData: (prev) => prev,
  });
  // Overdue tasks, gathered into one "N pending tasks" chip on today (Google Calendar CAL-124).
  const pendingQ = useQuery({ queryKey: ['task-board', 'pending-chip'], queryFn: () => api<{ tasks: Array<{ id: string; title: string; dueAt: string | null; status: string }> }>('/api/task-board?scope=mine'), enabled: !hidden.has('task') });
  const pending = (pendingQ.data?.tasks ?? []).filter(isOverdueTask).sort((x, y) => (x.dueAt ?? '').localeCompare(y.dueAt ?? ''));
  const [pendingOpen, setPendingOpen] = useState(false);
  const allItems = query.data?.items ?? [];
  // With teammates shown, the ticked people filter whose items appear.
  const needle = search.trim().toLowerCase();
  const items = (team && people.size ? allItems.filter((i) => i.people.some((p) => people.has(p))) : allItems)
    .filter((i) => showDone || !(i.kind === 'task' && (i.status === 'done' || i.status === 'completed')))
    .filter((i) => !needle || [i.title, i.client, i.location].some((v) => v?.toLowerCase().includes(needle)));
  const itemsOn = (day: Date) => items.filter((i) => onDay(i, day));

  // Open the time grid at the working morning (7:30 am), as Google Calendar does.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = (scrollRef.current.scrollHeight / 24) * 7.5;
  }, [view]);

  const go = (step: number) => update({ date: dayKey(shift(view, anchor, step)) });
  const setView = (v: string) => update({ view: v === fallback ? null : v });
  const canCreate = can('calendar.create');
  const canMove = can('calendar.edit') || can('site_visits.edit') || can('tasks.edit');

  // Keyboard shortcuts from Google Calendar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)))) return;
      if (document.querySelector('[role="dialog"]') && e.key !== 'Escape') return;
      const map: Record<string, () => void> = {
        t: () => update({ date: null }),
        d: () => setView('day'),
        x: () => setView('4day'),
        w: () => setView('week'),
        m: () => setView('month'),
        y: () => setView('year'),
        '/': () => setSearchOpen(true),
        a: () => setView('agenda'),
        j: () => go(1),
        n: () => go(1),
        k: () => go(-1),
        p: () => go(-1),
        c: () => canCreate && update({ new: '1', newDay: dayKey(anchor) }),
        Escape: () => {
          setQuick(null);
          setOpenKey(null);
          setMorePopup(null);
        },
      };
      const fn = map[e.key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const openRecord = (item: CalendarItem) => {
    if (item.kind === 'event') update({ event: item.id, occ: item.repeats ? item.start : null });
    else if (item.kind === 'visit') navigate(`/app/site-visits/${item.id}`);
    else if (item.kind === 'follow_up') navigate(`/app/leads/${item.id}`);
    else if (item.kind === 'stage') navigate(`/app/projects/${item.id}`);
    else if (item.kind === 'delivery') navigate(`/app/purchase/${item.id}`);
    else navigate(`/app/tasks?task=${item.id}`);
  };
  /** On a phone an item opens full screen first (CAL-164); on a computer the list opens the record. */
  const tapItem = (item: CalendarItem) => (isMobile ? setOpenKey(itemKey(item)) : openRecord(item));
  const label = (item: CalendarItem) => (item.kind === 'visit' ? (purposes.find((p) => p.key === item.type)?.label ?? t.kindOne.visit) : item.kind === 'event' ? (t.types[item.type] ?? t.kindOne.event) : t.kindOne[item.kind]);
  const subOf = (item: CalendarItem) => [label(item), item.client !== item.title ? item.client : null, item.location].filter(Boolean).join(' · ');
  const when = (item: CalendarItem) => (item.allDay ? t.allDay : item.start === item.end ? formatTime(item.start) : formatRange(item.start, item.end));
  const kindClass = (item: CalendarItem) => [`cal-kind-${item.kind}`, item.type === 'leave' ? 'cal-leave' : '', item.status === 'done' || item.status === 'completed' ? 'cal-done' : ''].filter(Boolean).join(' ');

  /** Save a move or resize, showing it at once and putting it back if the server refuses. */
  const save = async (item: CalendarItem, start: Date, end?: Date) => {
    const length = new Date(item.end).getTime() - new Date(item.start).getTime();
    const newEnd = end ?? new Date(start.getTime() + length);
    if (start.getTime() === new Date(item.start).getTime() && newEnd.getTime() === new Date(item.end).getTime()) return;
    setError(null);
    const previous = queryClient.getQueryData<{ items: CalendarItem[] }>(queryKey);
    queryClient.setQueryData<{ items: CalendarItem[] }>(queryKey, (old) => old && { items: old.items.map((i) => (itemKey(i) === itemKey(item) ? { ...i, start: start.toISOString(), end: newEnd.toISOString() } : i)) });
    try {
      await api('/api/calendar/move', { method: 'POST', json: { kind: item.kind, id: item.id, start: start.toISOString(), end: end ? end.toISOString() : undefined, occurrence: item.repeats ? item.start : undefined } });
    } catch (e) {
      queryClient.setQueryData(queryKey, previous);
      setError(e as Error);
    }
    await queryClient.invalidateQueries({ queryKey: ['calendar'] });
  };

  const removeEvent = async (item: CalendarItem) => {
    if (!(await askConfirm({ title: t.deleteConfirm, action: t.remove }))) return;
    try {
      await api(`/api/calendar/events/${item.id}${item.repeats ? `?scope=one&occurrence=${encodeURIComponent(item.start)}` : ''}`, { method: 'DELETE' });
      setOpenKey(null);
      await queryClient.invalidateQueries({ queryKey: ['calendar'] });
    } catch (e) {
      setError(e as Error);
    }
  };

  const createQuick = async () => {
    if (!quick) return;
    const col = cols[quick.col];
    if (!col) return;
    const start = slotTime(col.day, Math.min(quick.from, quick.to));
    const end = slotTime(col.day, Math.max(quick.from, quick.to) + 1);
    try {
      await api('/api/calendar/events', { method: 'POST', json: { title: quick.title.trim() || t.types[quick.type], type: quick.type, startAt: start.toISOString(), endAt: end.toISOString(), allDay: false, attendees: [] } });
      setQuick(null);
      await queryClient.invalidateQueries({ queryKey: ['calendar'] });
    } catch (e) {
      setError(e as Error);
    }
  };

  const rtf = new Intl.RelativeTimeFormat('en-IN', { numeric: 'auto' });
  const ago = (iso: string) => rtf.format(Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000), 'day');
  const pendingChip = (className: string) =>
    pending.length > 0 ? (
      <Popup
        isOpen={pendingOpen}
        onClose={() => setPendingOpen(false)}
        placement="bottom-start"
        content={() => (
          <div className="gc-pop gc-pending-pop" role="dialog" aria-label={t.pendingTasks(pending.length)}>
            <div className="gc-pop-head">
              <h3 className="gc-pop-title">{t.pendingTasks(pending.length)}</h3>
              <span className="gc-pop-tools">
                <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.close} onClick={() => setPendingOpen(false)} />
              </span>
            </div>
            <ul className="gc-pending-list">
              {pending.map((x) => (
                <li key={x.id}>
                  <IconButton
                    appearance="subtle"
                    spacing="compact"
                    icon={CheckCircleIcon}
                    label={t.markCompleted}
                    onClick={async () => {
                      await api(`/api/tasks/${x.id}`, { method: 'PATCH', json: { status: 'done' } });
                      await queryClient.invalidateQueries({ queryKey: ['task-board'] });
                      await queryClient.invalidateQueries({ queryKey: ['calendar'] });
                    }}
                  />
                  <button type="button" className="gc-pending-title" onClick={() => navigate(`/app/tasks?task=${x.id}`)}>
                    {x.title}
                  </button>
                  {x.dueAt && <span className="gc-pending-due">{ago(x.dueAt)}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        trigger={(props) => (
          <button {...props} type="button" className={`gc-pending ${className}`} onClick={() => setPendingOpen(!pendingOpen)}>
            <CheckCircleIcon label="" size="small" color="currentColor" />
            {t.pendingTasks(pending.length)}
          </button>
        )}
      />
    ) : null;
  // ---------- Columns for the time grid ----------
  const today = now;
  const dayCols: Col[] = days.map((d) => ({
    key: dayKey(d),
    day: d,
    today: sameDay(d, today),
    items: itemsOn(d),
    head: (
      <>
        <span className="gc-head-name">{formatWeekday(d)}</span>
        <span className="gc-head-date">{d.getDate()}</span>
      </>
    ),
  }));
  const teamPeople = members.filter((m) => !people.size || people.has(m.userId));
  const teamCols: Col[] = teamPeople.map((m) => ({
    key: m.userId,
    day: days[0]!,
    today: false,
    items: itemsOn(days[0]!).filter((i) => i.people.includes(m.userId)),
    head: (
      <span className="gc-head-person">
        <Initials name={m.name} small title={false} />
        <span>{m.name}</span>
      </span>
    ),
  }));
  const cols = view === 'team' ? teamCols : dayCols;

  // ---------- Pointer drag on the grid: create, move, resize ----------
  const pointAt = (clientX: number, clientY: number) => {
    const idx = colRefs.current.findIndex((el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return clientX >= r.left && clientX < r.right;
    });
    const el = colRefs.current[idx >= 0 ? idx : 0];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const slot = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(((clientY - r.top) / r.height) * GRID_ROWS)));
    return { col: idx >= 0 ? idx : 0, slot };
  };

  const onGridDown = (e: React.PointerEvent, col: number) => {
    if (e.button !== 0 || !canCreate || view === 'team') return;
    const p = pointAt(e.clientX, e.clientY);
    if (!p) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setOpenKey(null);
    setQuick(null);
    setDrag({ mode: 'create', col, from: p.slot, to: p.slot + 1 });
  };
  const onItemDown = (e: React.PointerEvent, item: CalendarItem, col: number) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const p = pointAt(e.clientX, e.clientY);
    if (!p || !canMove || !movable(item)) return;
    const start = slotOf(new Date(item.start));
    const length = Math.max(1, Math.round((new Date(item.end).getTime() - new Date(item.start).getTime()) / (SLOT_MIN * 60_000)));
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ mode: 'move', item, col, slot: start, grab: p.slot - start, length, moved: false });
  };
  const onResizeDown = (e: React.PointerEvent, item: CalendarItem, col: number) => {
    e.stopPropagation();
    if (!canMove) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const end = new Date(item.end);
    setDrag({ mode: 'resize', item, col, start: slotOf(new Date(item.start)), to: Math.max(slotOf(new Date(item.start)) + 1, slotOf(end)) });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = pointAt(e.clientX, e.clientY);
    if (!p) return;
    if (drag.mode === 'create') setDrag({ ...drag, to: p.slot });
    else if (drag.mode === 'resize') setDrag({ ...drag, to: Math.max(drag.start + 1, p.slot + 1) });
    else {
      const slot = Math.max(0, Math.min(GRID_ROWS - drag.length, p.slot - drag.grab));
      if (slot !== drag.slot || p.col !== drag.col) setDrag({ ...drag, slot, col: view === 'team' ? drag.col : p.col, moved: true });
    }
  };
  const onUp = () => {
    if (!drag) return;
    const d = drag;
    setDrag(null);
    const col = cols[d.col];
    if (!col) return;
    if (d.mode === 'create') {
      const a = Math.min(d.from, d.to);
      const b = Math.max(d.from, d.to);
      // A plain click makes a one-hour meeting, a drag uses the length drawn.
      setQuick({ col: d.col, from: a, to: b === a ? a + 3 : b, title: '', type: 'client_meeting' });
    } else if (d.mode === 'move') {
      if (!d.moved) return setOpenKey(itemKey(d.item));
      void save(d.item, slotTime(col.day, d.slot));
    } else {
      void save(d.item, new Date(d.item.start), slotTime(col.day, d.to));
    }
  };

  // ---------- Pieces ----------
  const popover = (item: CalendarItem) => {
    const lead = item.leadId ? `/app/leads/${item.leadId}` : null;
    const deal = item.dealId ? `/app/pipeline/${item.dealId}` : null;
    const ppl = members.filter((m) => item.people.includes(m.userId));
    const primary =
      item.kind === 'visit'
        ? { text: item.status === 'scheduled' ? t.startVisit : t.openVisit, run: () => navigate(`/app/site-visits/${item.id}`) }
        : item.kind === 'event'
          ? { text: t.edit, run: () => update({ event: item.id, occ: item.repeats ? item.start : null }) }
          : item.kind === 'follow_up'
            ? { text: t.openLead, run: () => navigate(`/app/leads/${item.id}`) }
            : item.kind === 'stage'
              ? { text: t.openProject, run: () => navigate(`/app/projects/${item.id}`) }
              : item.kind === 'delivery'
                ? { text: t.openOrder, run: () => navigate(`/app/purchase/${item.id}`) }
                : { text: t.openTask, run: () => openRecord(item) };
    return (
      <div className="gc-pop" role="dialog" aria-label={item.title} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
        <div className="gc-pop-head">
          <span className={`gc-pop-swatch ${kindClass(item)}`} aria-hidden="true" />
          <h3 className="gc-pop-title">{item.title}</h3>
          <span className="gc-pop-tools">
            {item.kind === 'event' && can('calendar.edit') && <IconButton appearance="subtle" spacing="compact" icon={EditIcon} label={t.edit} onClick={() => update({ event: item.id, occ: item.repeats ? item.start : null })} />}
            {item.kind === 'event' && canCreate && <IconButton appearance="subtle" spacing="compact" icon={CopyIcon} label={t.duplicate} onClick={() => { setOpenKey(null); update({ new: '1', copy: item.id }); }} />}
            {item.kind === 'event' && can('calendar.edit') && <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={t.remove} onClick={() => void removeEvent(item)} />}
            <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.close} onClick={() => setOpenKey(null)} />
          </span>
        </div>
        <ul className="gc-pop-rows">
          <li>
            <ClockIcon label={t.when} color="currentColor" />
            <span>
              {formatDay(new Date(item.start))}
              <span className="gc-pop-sub">{when(item)}</span>
              {item.recurrence && <span className="gc-pop-sub">{t.repeatsRule(repeatWords(item.recurrence, new Date(item.start)).replace(/^./, (c) => c.toLowerCase()))}</span>}
            </span>
          </li>
          <li>
            <CalendarIcon label={t.type} color="currentColor" />
            <span>{label(item)}</span>
          </li>
          {item.client && (
            <li>
              <PersonIcon label={t.client} color="currentColor" />
              <span>{lead || deal ? <a href={deal ?? lead!} onClick={(e) => { e.preventDefault(); navigate(deal ?? lead!); }}>{item.client}</a> : item.client}</span>
            </li>
          )}
          {item.phone && (
            <li>
              <PhoneIcon label={t.callClient} color="currentColor" />
              <a href={`tel:${item.phone}`}>{formatPhone(item.phone)}</a>
            </li>
          )}
          {item.location && (
            <li>
              <LocationIcon label={t.where} color="currentColor" />
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`} target="_blank" rel="noreferrer">
                {item.location}
              </a>
            </li>
          )}
          {item.notes && (
            <li>
              <PageIcon label={t.notes} color="currentColor" />
              <span className="gc-pop-notes">{item.notes}</span>
            </li>
          )}
          {ppl.length > 0 && (
            <li>
              <PeopleGroupIcon label={t.people} color="currentColor" />
              <span className="gc-pop-people">
                {ppl.map((m) => (
                  <span key={m.userId} className="gc-pop-person">
                    <Initials name={m.name} small title={false} />
                    {m.name}
                  </span>
                ))}
              </span>
            </li>
          )}
        </ul>
        <div className="gc-pop-actions">
          <Button appearance="primary" onClick={primary.run}>
            {primary.text}
          </Button>
          {item.kind === 'visit' && item.status === 'scheduled' && <Button onClick={() => navigate(`/app/site-visits/${item.id}`)}>{t.openVisit}</Button>}
          {(lead || deal) && <Button onClick={() => navigate(deal ?? lead!)}>{deal ? t.openDeal : t.openLead}</Button>}
        </div>
      </div>
    );
  };

  const block = (item: CalendarItem, className: string, col: number) => {
    const key = itemKey(item);
    const dragging = drag && drag.mode !== 'create' && itemKey(drag.item) === key;
    return (
      <Popup
        key={key}
        isOpen={openKey === key && !isMobile}
        onClose={() => setOpenKey(null)}
        placement="right-start"
        shouldRenderToParent={false}
        content={() => popover(item)}
        trigger={(props) => (
          <div
            {...props}
            role="button"
            tabIndex={0}
            className={`gc-event ${className} ${kindClass(item)}${dragging ? ' is-dragging' : ''}${openKey === key ? ' is-open' : ''}`}
            onPointerDown={(e) => onItemDown(e, item, col)}
            onClick={(e) => {
              e.stopPropagation();
              if (!canMove || !movable(item)) setOpenKey(openKey === key ? null : key);
            }}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpenKey(key)}
          >
            <span className="gc-event-time">{when(item)}</span>
            <span className="gc-event-title">{item.title}</span>
            {(item.client && item.client !== item.title ? item.client : item.kind === 'visit' ? label(item) : null) && <span className="gc-event-sub">{item.client && item.client !== item.title ? item.client : label(item)}</span>}
            {team && item.people.length > 0 && (
              <span className="gc-event-people">
                {members
                  .filter((m) => item.people.includes(m.userId))
                  .slice(0, 3)
                  .map((m) => (
                    <Initials key={m.userId} name={m.name} small title={false} />
                  ))}
              </span>
            )}
            {resizable(item) && canMove && <span className="gc-resize" aria-hidden="true" onPointerDown={(e) => onResizeDown(e, item, col)} />}
          </div>
        )}
      />
    );
  };

  const ghost = (col: number) => {
    if (drag?.mode === 'create' && drag.col === col) {
      const a = Math.min(drag.from, drag.to);
      const b = Math.max(drag.from, drag.to);
      return <div className={`gc-ghost gc-at-${a + 1} gc-span-${Math.max(1, b - a)} gc-lane-0-of-1`} aria-hidden="true" />;
    }
    if (drag?.mode === 'move' && drag.moved && drag.col === col) {
      return (
        <div className={`gc-ghost is-move gc-at-${drag.slot + 1} gc-span-${drag.length} gc-lane-0-of-1 ${kindClass(drag.item)}`} aria-hidden="true">
          <span className="gc-event-time">{formatTime(slotTime(cols[col]!.day, drag.slot))}</span>
          <span className="gc-event-title">{drag.item.title}</span>
        </div>
      );
    }
    if (drag?.mode === 'resize' && drag.col === col) {
      return <div className={`gc-ghost is-move gc-at-${drag.start + 1} gc-span-${drag.to - drag.start} gc-lane-0-of-1 ${kindClass(drag.item)}`} aria-hidden="true" />;
    }
    if (quick && quick.col === col) {
      const c = cols[col]!;
      const start = slotTime(c.day, quick.from);
      const end = slotTime(c.day, quick.to + 1);
      const quickForm = (
            <form
              className="gc-pop gc-quick"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={t.newEvent}
              onSubmit={(e) => {
                e.preventDefault();
                void createQuick();
              }}
            >
              <div className="gc-pop-head">
                <span className="gc-pop-tools">
                  <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.close} onClick={() => setQuick(null)} />
                </span>
              </div>
              <Textfield autoFocus aria-label={t.eventTitle} placeholder={t.quickPlaceholder} value={quick.title} onChange={(e) => setQuick({ ...quick, title: e.currentTarget.value })} />
              <div className="seg gc-quick-types" role="group" aria-label={t.type}>
                {['client_meeting', 'call', 'showroom_visit', 'internal'].map((ty) => (
                  <button key={ty} type="button" aria-pressed={quick.type === ty} className={quick.type === ty ? 'is-on' : undefined} onClick={() => setQuick({ ...quick, type: ty })}>
                    {t.types[ty]}
                  </button>
                ))}
              </div>
              <p className="gc-quick-when">
                <ClockIcon label="" color="currentColor" />
                {`${formatDay(c.day)} · ${formatRange(start.toISOString(), end.toISOString())}`}
              </p>
              <div className="gc-pop-actions">
                <Button
                  appearance="subtle"
                  onClick={() => {
                    setQuick(null);
                    update({ new: '1', newDay: dayKey(c.day), newTime: timeKey(start), newEnd: timeKey(end), newTitle: quick.title || null, newType: quick.type });
                  }}
                >
                  {t.moreOptions}
                </Button>
                <Button type="submit" appearance="primary">
                  {t.save}
                </Button>
              </div>
            </form>
      );
      const ghostClass = `gc-ghost gc-at-${quick.from + 1} gc-span-${quick.to - quick.from + 1} gc-lane-0-of-1 cal-kind-event`;
      // Phone: the provisional block stays on the grid and the form rises as a bottom sheet (Google Calendar app, CAL-163).
      if (isMobile)
        return (
          <>
            <div className={ghostClass} aria-hidden="true" />
            {/* The sheet is portalled but React events still bubble to the column; stop them so a tap in it does not start a new slot. */}
            <span className="contents" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
              <BottomSheet open title={t.newEvent} footer="none" onClose={() => setQuick(null)}>
                {quickForm}
              </BottomSheet>
            </span>
          </>
        );
      return <Popup isOpen onClose={() => setQuick(null)} placement="right-start" content={() => quickForm} trigger={(props) => <div {...props} className={ghostClass} aria-hidden="true" />} />;
    }
    return null;
  };

  // All-day items laid out in lanes across the visible columns.
  const placed = (() => {
    const seen = new Map<string, { item: CalendarItem; start: number; end: number }>();
    cols.forEach((c, i) => {
      for (const item of c.items.filter((x) => x.allDay)) {
        const k = view === 'team' ? `${itemKey(item)}|${c.key}` : itemKey(item);
        const got = seen.get(k);
        if (got) got.end = i;
        else seen.set(k, { item, start: i, end: i });
      }
    });
    return [...seen.values()].sort((x, y) => x.start - y.start || y.end - y.start - (x.end - x.start));
  })();
  const lanes: Array<typeof placed> = [];
  for (const p of placed) {
    const lane = lanes.find((l) => l.every((q) => q.end < p.start || q.start > p.end));
    if (lane) lane.push(p);
    else lanes.push([p]);
  }
  const collapsed = !alldayOpen && lanes.length > ALLDAY_LANES;
  const todayCol = view === 'team' ? -1 : cols.findIndex((c) => c.today);
  const pendingRow = todayCol >= 0 && pending.length > 0 ? Math.min(collapsed ? ALLDAY_LANES : lanes.length, 11) + 1 : 0;
  const shownLanes = Math.max(1, pendingRow || Math.min(collapsed ? ALLDAY_LANES : lanes.length, 12));
  const hourLabels = Array.from({ length: 24 }, (_, h) => h);
  const nowSlot = nowRow(now);
  const timeGrid = (
    <div className={`gc-grid gc-cols-${Math.min(cols.length, 12)}`} role="grid" aria-label={t.title}>
      <div className="gc-head-row">
        <div className="gc-gutter-head" />
        {cols.map((c) => (
          <button key={c.key} type="button" role="columnheader" className={`gc-head${c.today ? ' is-today' : ''}`} onClick={() => view !== 'team' && update({ view: 'day', date: dayKey(c.day) })}>
            {c.head}
          </button>
        ))}
      </div>
      <div className="gc-allday-row">
        <div className={`gc-gutter-head gc-allday-label gc-arspan-${shownLanes}`}>
          <span className="gc-zone-offset">{ZONE_OFFSET}</span>
          {t.allDayShort}
          {lanes.length > ALLDAY_LANES && (
            <IconButton appearance="subtle" spacing="compact" icon={alldayOpen ? ChevronUpIcon : ChevronDownIcon} label={alldayOpen ? t.collapseAllDay : t.expandAllDay} onClick={() => setAlldayOpen(!alldayOpen)} />
          )}
        </div>
        {cols.map((c, i) => (
          <div key={c.key} className={`gc-allday gc-ac-${i + 1} gc-arspan-${shownLanes}${c.today ? ' is-today' : ''}`} />
        ))}
        {/* Google Calendar: an item that covers several days is one bar across them (CAL-024); extra rows fold into "N more" (CAL-035, 036). */}
        {lanes.slice(0, collapsed ? ALLDAY_LANES - 1 : lanes.length).flatMap((lane, li) =>
          lane.map((p) => (
            <button key={itemKey(p.item)} type="button" className={`gc-chip gc-abar gc-ac-${p.start + 1} gc-as-${p.end - p.start + 1} gc-ar-${li + 1} ${kindClass(p.item)}`} onClick={() => tapItem(p.item)} title={p.item.title}>
              {p.item.title}
            </button>
          )),
        )}
        {pendingRow > 0 && <span className={`gc-ac-${todayCol + 1} gc-ar-${pendingRow} gc-pending-cell`}>{pendingChip('')}</span>}
        {collapsed &&
          cols.map((c, i) => {
            const hiddenHere = lanes.slice(ALLDAY_LANES - 1).reduce((n, lane) => n + lane.filter((p) => p.start <= i && p.end >= i).length, 0);
            return hiddenHere ? (
              <button key={`more-${c.key}`} type="button" className={`gc-allday-more gc-ac-${i + 1} gc-ar-${ALLDAY_LANES}`} onClick={() => setAlldayOpen(true)}>
                {t.more(hiddenHere)}
              </button>
            ) : null;
          })}
      </div>
      <div className="gc-scroll" ref={scrollRef}>
        <div className="gc-body" onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setDrag(null)}>
          <div className="gc-gutter" aria-hidden="true">
            {hourLabels.map((h) => (
              <span key={h} className={`gc-hour gc-at-${h * 4 + 1} gc-span-4`}>
                {h === 0 ? '' : hourLabel(h)}
              </span>
            ))}
            {nowSlot && cols.some((c) => c.today) && <span className={`gc-now-pill gc-at-${nowSlot}`}>{formatTime(now)}</span>}
          </div>
          {cols.map((c, i) => (
            <div
              key={c.key}
              ref={(el) => {
                colRefs.current[i] = el;
              }}
              className={`gc-col${c.today ? ' is-today' : ''}`}
              aria-label={view === 'team' ? undefined : formatDay(c.day)}
              onPointerDown={(e) => onGridDown(e, i)}
            >
              {c.today && nowSlot && <div className={`gc-now gc-at-${nowSlot}`} aria-hidden="true" />}
              {layoutDay(c.items, c.day).map(({ item, className }) => block(item, className, i))}
              {ghost(i)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // ---------- Month ----------
  const month = (
    <div className={`gc-month gc-mcols-${days.length / 6}`} role="grid" aria-label={formatMonth(anchor)}>
      {days.slice(0, 7).map((d) => (
        <div key={`h-${dayKey(d)}`} className="gc-month-weekday" role="columnheader">
          {formatWeekday(d)}
        </div>
      ))}
      {days.map((d) => {
        const list = itemsOn(d);
        const k = dayKey(d);
        return (
          <div
            key={k}
            className={`gc-month-day${d.getMonth() !== anchor.getMonth() ? ' is-outside' : ''}${sameDay(d, today) ? ' is-today' : ''}`}
            onDoubleClick={() => canCreate && update({ new: '1', newDay: k })}
          >
            <button type="button" className="gc-month-num" onClick={() => update({ view: 'day', date: k })}>
              {d.getDate() === 1 ? formatShortDay(d) : d.getDate()}
            </button>
            {list.slice(0, MONTH_CHIPS).map((item) => (
              <Popup
                key={itemKey(item)}
                isOpen={openKey === itemKey(item)}
                onClose={() => setOpenKey(null)}
                placement="right-start"
                content={() => popover(item)}
                trigger={(props) => (
                  <button {...props} type="button" className={`gc-chip ${kindClass(item)}`} onClick={() => setOpenKey(openKey === itemKey(item) ? null : itemKey(item))}>
                    {!item.allDay && <span className="gc-chip-time">{formatTime(item.start)}</span>}
                    {item.title}
                  </button>
                )}
              />
            ))}
            {list.length > MONTH_CHIPS && (
              <Popup
                isOpen={morePopup === k}
                onClose={() => setMorePopup(null)}
                placement="bottom-start"
                content={() => (
                  <div className="gc-pop gc-more" onPointerDown={(e) => e.stopPropagation()}>
                    <div className="gc-pop-head">
                      <h3 className="gc-pop-title">{formatDay(d)}</h3>
                      <span className="gc-pop-tools">
                        <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.close} onClick={() => setMorePopup(null)} />
                      </span>
                    </div>
                    {list.map((item) => (
                      <button key={itemKey(item)} type="button" className={`gc-chip ${kindClass(item)}`} onClick={() => openRecord(item)}>
                        {!item.allDay && <span className="gc-chip-time">{formatTime(item.start)}</span>}
                        {item.title}
                      </button>
                    ))}
                  </div>
                )}
                trigger={(props) => (
                  <button {...props} type="button" className="gc-month-more" onClick={() => setMorePopup(morePopup === k ? null : k)}>
                    {t.more(list.length - MONTH_CHIPS)}
                  </button>
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );

  // ---------- Schedule ----------
  const scheduleDays = days;
  // Google Calendar Schedule view: a multi-day item shows on each of its days with "(Day 2/5)" (CAL-160); today is
  // always listed, even when empty (CAL-058); on today a red line sits between items at the current time (CAL-161).
  const dayOfSpan = (item: CalendarItem, d: Date) => {
    const s0 = new Date(item.start);
    const startDay = new Date(s0.getFullYear(), s0.getMonth(), s0.getDate()).getTime();
    const total = Math.max(1, Math.round((new Date(item.end).getTime() - startDay) / 86_400_000));
    const n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - startDay) / 86_400_000) + 1;
    return total > 1 ? t.dayOfSpan(n, total) : '';
  };
  const scheduleList = scheduleDays.filter((d) => itemsOn(d).length || sameDay(d, today));
  const schedule = (
    <div className="gc-schedule">
      {scheduleList.map((d) => {
        const list = itemsOn(d);
        const isToday = sameDay(d, today);
        const nowAt = isToday ? list.findIndex((i) => !i.allDay && new Date(i.start) > now) : -1;
        const nowLine = (
          <li key="now" className="gc-schedule-now" aria-label={t.nowAt(formatTime(now))}>
            <span />
          </li>
        );
        return (
          <section key={dayKey(d)} className={`gc-schedule-day${isToday ? ' is-today' : ''}`}>
            <div className="gc-schedule-date">
              <span className="gc-schedule-num">{d.getDate()}</span>
              <span className="gc-schedule-meta">
                {formatWeekday(d)}
                <span className="gc-schedule-meta-date">{`, ${formatShortDay(d)}`}</span>
              </span>
            </div>
            <ul className="gc-schedule-items">
              {isToday && pending.length > 0 && <li>{pendingChip('')}</li>}
              {list.length === 0 && <li className="gc-schedule-none">{t.nothingToday}</li>}
              {list.map((item, i) => [
                i === nowAt ? nowLine : null,
                <li key={itemKey(item)}>
                  <button type="button" className={`gc-schedule-item ${kindClass(item)}`} onClick={() => tapItem(item)}>
                    <span className="gc-dot" aria-hidden="true" />
                    <span className="gc-schedule-time">{when(item)}</span>
                    <span className="gc-schedule-title">
                      {item.title}
                      {item.allDay && dayOfSpan(item, d) && <span className="gc-schedule-span">{` ${dayOfSpan(item, d)}`}</span>}
                      <span className="gc-pop-sub">{subOf(item)}</span>
                    </span>
                  </button>
                </li>,
              ])}
              {isToday && list.length > 0 && nowAt === -1 && nowLine}
            </ul>
          </section>
        );
      })}
    </div>
  );

  // ---------- Calendars and people to show (rail on desktop, sheet on phone) ----------
  const calSections = (
    <>
      {(projectsList.data?.projects.length ?? 0) > 0 && (
        <section className="gc-rail-section">
          <h2 className="gc-rail-title">{t.project}</h2>
          <select className="gc-project" aria-label={t.project} value={projectFilter} onChange={(e) => update({ project: e.currentTarget.value || null })}>
            <option value="">{t.allProjects}</option>
            {projectsList.data!.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </section>
      )}
      <section className="gc-rail-section">
        <h2 className="gc-rail-title">{t.myCalendars}</h2>
        {kinds.map((k) => (
          <label key={k} className={`gc-cal cal-kind-${k}`}>
            <Checkbox
              isChecked={!hidden.has(k)}
              onChange={() => {
                const next = new Set(hidden);
                if (next.has(k)) next.delete(k);
                else next.add(k);
                update({ hide: [...next].join(',') || (isMobile ? 'none' : null) });
              }}
              label={t.kinds[k]}
            />
          </label>
        ))}
      </section>
      {seeAll && members.length > 1 && (
        <section className="gc-rail-section">
          <h2 className="gc-rail-title">{t.teamMembers}</h2>
          {members.map((m) => (
            <div key={m.userId} className="gc-person">
              <Checkbox
                isChecked={people.size === 0 ? m.userId === user?.id || team : people.has(m.userId)}
                onChange={() => {
                  const next = new Set(people.size ? people : team ? [] : [user?.id ?? '']);
                  if (next.has(m.userId)) next.delete(m.userId);
                  else next.add(m.userId);
                  next.delete('');
                  update({ people: [...next].join(',') || null, team: next.size && !(next.size === 1 && next.has(user?.id ?? '')) ? '1' : null });
                }}
                label={
                  <span className="gc-person-label">
                    <Initials name={m.name} small title={false} />
                    {m.name}
                  </span>
                }
              />
            </div>
          ))}
        </section>
      )}
    </>
  );

  // ---------- Left rail ----------
  const mini = monthGrid(miniMonth);
  const range = new Set(days.map(dayKey));
  const rail = (
    <aside className="gc-rail">
      {canCreate && (
        <div className="gc-create">
          <Button appearance="primary" iconBefore={AddIcon} shouldFitContainer onClick={() => update({ new: '1', newDay: dayKey(anchor) })}>
            {t.create}
          </Button>
          <DropdownMenu<HTMLButtonElement>
            placement="bottom-end"
            shouldRenderToParent
            trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="primary" icon={ChevronDownIcon} label={t.createWhat} />}
          >
            <DropdownItemGroup>
              <DropdownItem onClick={() => update({ new: '1', newDay: dayKey(anchor) })}>{t.kindOne.event}</DropdownItem>
              {can('site_visits.create') && <DropdownItem onClick={() => navigate('/app/site-visits/new')}>{t.kindOne.visit}</DropdownItem>}
              {can('tasks.create') && <DropdownItem onClick={() => navigate('/app/tasks?task=new')}>{labels.tasks.add}</DropdownItem>}
            </DropdownItemGroup>
          </DropdownMenu>
        </div>
      )}
      <section className="gc-mini" aria-label={formatMonth(miniMonth)}>
        <div className="gc-mini-head">
          <span className="gc-mini-title">{formatMonth(miniMonth)}</span>
          <IconButton appearance="subtle" spacing="compact" icon={ChevronLeftIcon} label={t.previous} onClick={() => setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() - 1, 1))} />
          <IconButton appearance="subtle" spacing="compact" icon={ChevronRightIcon} label={t.next} onClick={() => setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() + 1, 1))} />
        </div>
        <div className="gc-mini-grid">
          {mini.slice(0, 7).map((d) => (
            <span key={`w-${dayKey(d)}`} className="gc-mini-wd">
              {formatWeekday(d).slice(0, 2)}
            </span>
          ))}
          {mini.map((d) => (
            <button
              key={dayKey(d)}
              type="button"
              className={`gc-mini-day${d.getMonth() !== miniMonth.getMonth() ? ' is-outside' : ''}${sameDay(d, today) ? ' is-today' : ''}${range.has(dayKey(d)) && view !== 'month' ? ' is-range' : ''}${itemsOn(d).length ? ' has-dot' : ''}`}
              aria-label={formatDay(d)}
              onClick={() => update({ date: dayKey(d), view: view === 'month' || view === 'agenda' ? 'day' : view === fallback ? null : view })}
            >
              {d.getDate()}
            </button>
          ))}
        </div>
      </section>
      {calSections}
      <NotifyBanner />
      <Button appearance="subtle" onClick={() => setFeedOpen(true)}>
        {t.subscribe}
      </Button>
    </aside>
  );

  const isGrid = view === 'day' || view === '3day' || view === '4day' || view === 'week' || view === 'team';

  // ---------- Phone: Google Calendar app layout ----------
  if (isMobile) {
    const phoneViews = (['agenda', 'day', '3day', 'week', 'month'] as const).filter((v) => (allowed as readonly string[]).includes(v));
    const phoneTitle = view === 'day' ? formatDay(days[0]!) : view === 'month' ? formatMonth(anchor) : formatMonth(days[0]!);
    const monthGrid = monthGridOf(miniMonth);
    const selected = itemsOn(anchor);
    const modals = (
      <>
        {params.get('new') && (
          <EventModal
            copyOf={params.get('copy')}
            defaults={{ day: params.get('newDay') ?? undefined, time: params.get('newTime') ?? undefined, endTime: params.get('newEnd') ?? undefined, title: params.get('newTitle') ?? undefined, type: params.get('newType') ?? undefined, leadId: params.get('leadId'), dealId: params.get('dealId'), leadLabel: params.get('client') ?? undefined }}
            onClose={() => update({ new: null, newDay: null, newTime: null, newEnd: null, newTitle: null, newType: null, copy: null, leadId: null, dealId: null, client: null })}
          />
        )}
        {params.get('event') && <EventModal eventId={params.get('event') as string} occurrence={params.get('occ')} onClose={() => update({ event: null, occ: null })} />}
        {feedOpen && <FeedModal onClose={() => setFeedOpen(false)} />}
        {confirmDialog}
      </>
    );
    return (
      <div
        className="gc gc-phone"
        onTouchStart={(e) => {
          if (e.touches.length === 1) swipeRef.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY, t: Date.now() };
        }}
        onTouchEnd={(e) => {
          // Swipe left or right to move a day, week or month, as in the Google Calendar app.
          const st = swipeRef.current;
          swipeRef.current = null;
          if (!st || (e.target as HTMLElement).closest('.gc-event, .gc-chip, .ph-month, .ph-full, .ph-sheet-wrap')) return;
          const tch = e.changedTouches[0]!;
          const dx = tch.clientX - st.x;
          const dy = tch.clientY - st.y;
          if (nowMsRef() - st.t < 600 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) go(dx < 0 ? 1 : -1);
        }}
      >
        <div className="gc-phone-bar">
          <IconButton appearance="subtle" icon={MenuIcon} label={t.calendars} onClick={() => setRailSheet(true)} />
          {view === 'month' ? (
            <span className="ph-month-toggle">{phoneTitle}</span>
          ) : (
            <button type="button" className="ph-month-toggle" aria-expanded={stripOpen} onClick={() => setStripOpen(!stripOpen)}>
              {phoneTitle}
              <ChevronDownIcon label="" color="currentColor" />
            </button>
          )}
          <span className="spacer" />
          <IconButton appearance="subtle" icon={SearchIcon} label={t.search} isSelected={searchOpen} onClick={() => { setSearchOpen(!searchOpen); setSearch(''); }} />
          <button type="button" className="gc-phone-today" aria-label={t.today} onClick={() => update({ date: null })}>
            {new Date().getDate()}
          </button>
        </div>
        {stripOpen && view !== 'month' && (
          <div className="ph-month">
            <div className="ph-month-head">
              <IconButton appearance="subtle" icon={ChevronLeftIcon} label={t.previous} onClick={() => setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() - 1, 1))} />
              <span className="ph-month-name">{formatMonth(miniMonth)}</span>
              <IconButton appearance="subtle" icon={ChevronRightIcon} label={t.next} onClick={() => setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() + 1, 1))} />
            </div>
            <div className="ph-month-grid">
              {monthGrid.slice(0, 7).map((d) => (
                <span key={`w${dayKey(d)}`} className="ph-month-wd">{formatWeekday(d).slice(0, 1)}</span>
              ))}
              {monthGrid.map((d) => (
                <button
                  key={dayKey(d)}
                  type="button"
                  className={`ph-month-day${d.getMonth() !== miniMonth.getMonth() ? ' is-out' : ''}${sameDay(d, today) ? ' is-today' : ''}${sameDay(d, anchor) ? ' is-picked' : ''}`}
                  aria-label={formatDay(d)}
                  onClick={() => {
                    update({ date: dayKey(d) });
                    setStripOpen(false);
                  }}
                >
                  <span>{d.getDate()}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {searchOpen && (
          <label className="ph-search-field">
            <SearchIcon label="" color="currentColor" />
            <input type="search" inputMode="search" autoFocus value={search} placeholder={t.search} aria-label={t.search} onChange={(e) => setSearch(e.currentTarget.value)} />
          </label>
        )}
        <ErrorNotice error={error ?? query.error} />
        {(view === 'day' || view === '3day' || view === 'week') && timeGrid}
        {view === 'agenda' && schedule}
        {view === 'month' && (
          <>
            {/* Month on a phone: dots for busy days, tap a day to see its list underneath (Google Calendar app). */}
            <div className="ph-month-grid gc-phone-month">
              {days.slice(0, 7).map((d) => (
                <span key={`h${dayKey(d)}`} className="ph-month-wd">{formatWeekday(d).slice(0, 1)}</span>
              ))}
              {days.map((d) => {
                const n = itemsOn(d).length;
                return (
                  <button
                    key={dayKey(d)}
                    type="button"
                    className={`ph-month-day${d.getMonth() !== anchor.getMonth() ? ' is-out' : ''}${sameDay(d, today) ? ' is-today' : ''}${sameDay(d, anchor) ? ' is-picked' : ''}`}
                    aria-label={`${formatDay(d)}${n ? `, ${t.itemsCount(n)}` : ''}`}
                    onClick={() => update({ date: dayKey(d) })}
                  >
                    <span>{d.getDate()}</span>
                    {itemsOn(d).slice(0, 2).map((it) => (
                      <b key={itemKey(it)} className={`ph-month-chip ${kindClass(it)}`}>{it.title}</b>
                    ))}
                    {n > 2 && <small className="ph-month-more">{`+${n - 2}`}</small>}
                  </button>
                );
              })}
            </div>
            <section className="ph-agenda-day">
              <h3 className={sameDay(anchor, today) ? 'ph-agenda-date is-today' : 'ph-agenda-date'}>{formatDay(anchor)}</h3>
              {selected.length === 0 ? (
                <p className="ph-empty">{t.nothingThisDay}</p>
              ) : (
                <ul>
                  {selected.map((item) => (
                    <li key={itemKey(item)}>
                      <button type="button" className="ph-agenda-item" onClick={() => tapItem(item)}>
                        <span className="ph-agenda-time">{item.allDay ? t.allDay : formatTime(item.start)}</span>
                        <span className="ph-agenda-main">
                          <span className="ph-agenda-title">{item.title}</span>
                          <span className="ph-agenda-sub">{subOf(item)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
        <p className="muted gc-tz">{t.zoneNote(ZONE_WORDS)}</p>
        <BottomSheet open={railSheet} title={t.calendars} footer="done" onClose={() => setRailSheet(false)}>
          {/* The Android app's drawer: views first, then calendars (CAL-162). */}
          <nav className="ph-actions" aria-label={t.viewsTitle}>
            {phoneViews.map((v) => (
              <button key={v} type="button" className={v === view ? 'ph-action is-on' : 'ph-action'} aria-current={v === view ? 'true' : undefined} onClick={() => { setView(v); setRailSheet(false); }}>
                {t.views[v]}
              </button>
            ))}
          </nav>
          <div className="gc-phone-cals">{calSections}</div>
        </BottomSheet>
        <BottomSheet open={createSheet} title={t.createWhat} footer="none" onClose={() => setCreateSheet(false)}>
          <div className="ph-actions">
            <button type="button" className="ph-action" onClick={() => { setCreateSheet(false); update({ new: '1', newDay: dayKey(anchor) }); }}>
              <CalendarIcon label="" color="currentColor" />
              {t.kindOne.event}
            </button>
            {can('site_visits.create') && (
              <button type="button" className="ph-action" onClick={() => navigate('/app/site-visits/new')}>
                <LocationIcon label="" color="currentColor" />
                {t.kindOne.visit}
              </button>
            )}
            {can('tasks.create') && (
              <button type="button" className="ph-action" onClick={() => navigate('/app/tasks?task=new')}>
                <TaskIcon label="" color="currentColor" />
                {labels.tasks.add}
              </button>
            )}
          </div>
        </BottomSheet>
        {canCreate && !params.get('new') && !params.get('event') && <Fab label={t.create} onClick={() => setCreateSheet(true)} />}
        {openKey && items.find((i) => itemKey(i) === openKey) && (
          <PhoneDetail onClose={() => setOpenKey(null)} label={t.close}>
            {popover(items.find((i) => itemKey(i) === openKey)!)}
          </PhoneDetail>
        )}
        {modals}
      </div>
    );
  }

  // ---------- Year: twelve small months, busy days marked, a day opens Day view ----------
  const yearView = (
    <div className="gc-year">
      {Array.from({ length: 12 }, (_, m) => new Date(anchor.getFullYear(), m, 1)).map((mDate) => (
        <section key={mDate.getMonth()} className="gc-year-month" aria-label={formatMonth(mDate)}>
          <h3 className="gc-year-title">{formatMonth(mDate)}</h3>
          <div className="gc-mini-grid">
            {monthGrid(mDate).slice(0, 7).map((d) => (
              <span key={`w-${dayKey(d)}`} className="gc-mini-wd">{formatWeekday(d).slice(0, 1)}</span>
            ))}
            {monthGrid(mDate).map((d) => {
              const busy = d.getMonth() === mDate.getMonth() && itemsOn(d).length > 0;
              return (
                <button
                  key={dayKey(d)}
                  type="button"
                  className={`gc-mini-day${d.getMonth() !== mDate.getMonth() ? ' is-outside' : ''}${sameDay(d, today) ? ' is-today' : ''}${busy ? ' is-busy' : ''}`}
                  aria-label={formatDay(d)}
                  onClick={() => update({ view: 'day', date: dayKey(d) })}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  // Google's range title: one month name inside a month, "Nov – Dec 2026" across months (CAL-005).
  const fmtMon = new Intl.DateTimeFormat('en-IN', { month: 'short' });
  const first = days[0]!;
  const last = days[days.length - 1]!;
  const barTitle =
    view === 'year'
      ? String(anchor.getFullYear())
      : view === 'month'
        ? formatMonth(anchor)
        : view === 'day' || view === 'team'
          ? `${formatDay(first)} ${first.getFullYear()}`
          : first.getMonth() === last.getMonth()
            ? formatMonth(first)
            : `${fmtMon.format(first)}${first.getFullYear() !== last.getFullYear() ? ` ${first.getFullYear()}` : ''} – ${fmtMon.format(last)} ${last.getFullYear()}`;
  const jumpGrid = monthGrid(miniMonth);

  return (
    <>
      <div className="gc-top">
        <IconButton
          appearance="subtle"
          icon={MenuIcon}
          label={railOpen ? t.hideRail : t.showRail}
          isSelected={!railOpen}
          onClick={() => {
            localStorage.setItem('archcrm.cal.rail', railOpen ? '0' : '1');
            setRailOpen(!railOpen);
          }}
        />
        <h1 className="gc-top-name">{t.title}</h1>
        <span className="gc-today-btn"><Button onClick={() => update({ date: null })}>{t.today}</Button></span>
        <IconButton appearance="subtle" shape="circle" icon={ChevronLeftIcon} label={t.previous} onClick={() => go(-1)} />
        <IconButton appearance="subtle" shape="circle" icon={ChevronRightIcon} label={t.next} onClick={() => go(1)} />
        <Popup
          isOpen={jumpOpen}
          onClose={() => setJumpOpen(false)}
          placement="bottom-start"
          content={() => (
            <div className="gc-pop gc-jump" role="dialog" aria-label={t.jumpTo}>
              <div className="gc-mini-head">
                <span className="gc-mini-title">{formatMonth(miniMonth)}</span>
                <IconButton appearance="subtle" spacing="compact" icon={ChevronLeftIcon} label={t.previous} onClick={() => setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() - 1, 1))} />
                <IconButton appearance="subtle" spacing="compact" icon={ChevronRightIcon} label={t.next} onClick={() => setMiniMonth(new Date(miniMonth.getFullYear(), miniMonth.getMonth() + 1, 1))} />
              </div>
              <div className="gc-mini-grid">
                {jumpGrid.slice(0, 7).map((d) => (
                  <span key={`jw-${dayKey(d)}`} className="gc-mini-wd">{formatWeekday(d).slice(0, 1)}</span>
                ))}
                {jumpGrid.map((d) => (
                  <button
                    key={`j-${dayKey(d)}`}
                    type="button"
                    className={`gc-mini-day${d.getMonth() !== miniMonth.getMonth() ? ' is-outside' : ''}${sameDay(d, today) ? ' is-today' : ''}${sameDay(d, anchor) ? ' is-picked' : ''}`}
                    aria-label={formatDay(d)}
                    onClick={() => {
                      update({ date: dayKey(d) });
                      setJumpOpen(false);
                    }}
                  >
                    {d.getDate()}
                  </button>
                ))}
              </div>
            </div>
          )}
          trigger={(props) => (
            <button {...props} type="button" className="gc-range gc-range-btn" aria-expanded={jumpOpen} onClick={() => { setMiniMonth(new Date(anchor.getFullYear(), anchor.getMonth(), 1)); setJumpOpen(!jumpOpen); }}>
              {barTitle}
              <ChevronDownIcon label="" color="currentColor" />
            </button>
          )}
        />
        <span className="spacer" />
        {searchOpen ? (
          <span className="gc-search">
            <Textfield
              autoFocus
              isCompact
              aria-label={t.search}
              placeholder={t.search}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
              onKeyDown={(e) => e.key === 'Escape' && (setSearch(''), setSearchOpen(false))}
              elemAfterInput={<IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.close} onClick={() => { setSearch(''); setSearchOpen(false); }} />}
            />
          </span>
        ) : (
          <IconButton appearance="subtle" icon={SearchIcon} label={t.search} onClick={() => setSearchOpen(true)} />
        )}
        {seeAll && view !== 'team' && (
          <label className="gc-toggle">
            <Toggle isChecked={team} onChange={() => update({ team: team ? null : '1', people: null })} label={t.teamAvailability} />
            <span>{t.teamAvailability}</span>
          </label>
        )}
        {/* Google's view pill: views with their letters, then display toggles (CAL-006, 043 to 047). */}
        <DropdownMenu<HTMLButtonElement>
          placement="bottom-end"
          shouldRenderToParent
          trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => (
            <Button {...props} ref={triggerRef} iconAfter={ChevronDownIcon}>
              {t.views[view]}
            </Button>
          )}
        >
          <DropdownItemGroup>
            {allowed.map((v) => (
              <DropdownItem key={v} isSelected={v === view} elemAfter={VIEW_KEYS[v] ? <kbd className="gc-kbd">{VIEW_KEYS[v]}</kbd> : undefined} onClick={() => setView(v)}>
                {t.views[v]}
              </DropdownItem>
            ))}
          </DropdownItemGroup>
          <DropdownItemCheckboxGroup id="gc-display" hasSeparator>
            <DropdownItemCheckbox id="sat" isSelected={showSat} onClick={() => update({ sat: showSat ? '0' : null })}>{t.showSaturday}</DropdownItemCheckbox>
            <DropdownItemCheckbox id="sun" isSelected={showSun} onClick={() => update({ sun: showSun ? '0' : null })}>{t.showSunday}</DropdownItemCheckbox>
            <DropdownItemCheckbox id="done" isSelected={showDone} onClick={() => update({ done: showDone ? '0' : null })}>{t.showCompleted}</DropdownItemCheckbox>
          </DropdownItemCheckboxGroup>
        </DropdownMenu>
      </div>
      <ErrorNotice error={error ?? query.error} />
      {needle && <p className="muted gc-search-note">{t.searchShowing(items.length, search.trim())}</p>}
      <div className={railOpen ? 'gc' : 'gc is-rail-hidden'}>
        {railOpen && rail}
        <div className="gc-main">
          {isGrid && !(isMobile && cols.length > 1) && timeGrid}
          {isGrid && isMobile && cols.length > 1 && schedule}
          {view === 'month' && month}
          {view === 'year' && yearView}
          {view === 'agenda' && schedule}
          <p className="muted gc-tz">{t.zoneNote(ZONE_WORDS)}</p>
          <p className="muted gc-hint">{t.shortcuts}</p>
        </div>
      </div>
      {params.get('new') && (
        <EventModal
          copyOf={params.get('copy')}
          defaults={{
            day: params.get('newDay') ?? undefined,
            time: params.get('newTime') ?? undefined,
            endTime: params.get('newEnd') ?? undefined,
            title: params.get('newTitle') ?? undefined,
            type: params.get('newType') ?? undefined,
            leadId: params.get('leadId'),
            dealId: params.get('dealId'),
            leadLabel: params.get('client') ?? undefined,
          }}
          onClose={() => update({ new: null, newDay: null, newTime: null, newEnd: null, newTitle: null, newType: null, copy: null, leadId: null, dealId: null, client: null })}
        />
      )}
      {params.get('event') && <EventModal eventId={params.get('event') as string} occurrence={params.get('occ')} onClose={() => update({ event: null, occ: null })} />}
      {feedOpen && <FeedModal onClose={() => setFeedOpen(false)} />}
      {confirmDialog}
    </>
  );
}
