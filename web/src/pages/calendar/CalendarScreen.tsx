import { useSession } from '../../session/SessionProvider';
import { BookingLinksPanel } from './BookingLinks';
import { usePeople } from '../../lib/people';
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
import ShowMoreVerticalIcon from '@atlaskit/icon/core/show-more-vertical';
import FlagIcon from '@atlaskit/icon/core/flag';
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
import TextArea from '@atlaskit/textarea';
import { AsyncSelect } from '@atlaskit/select';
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
import { useFoldedSideNav } from '../../shell/useFoldedSideNav';
import { useIsMobile } from '../../shell/use-is-mobile';
import { FeedModal, NotifyBanner } from './CalendarPage';
import { BottomSheet, Fab } from '../../components/Phone';
import MenuIcon from '@atlaskit/icon/core/menu';
import TaskIcon from '@atlaskit/icon/core/task';
import NotificationIcon from '@atlaskit/icon/core/notification';
import SearchIcon from '@atlaskit/icon/core/search';
import { EventModal } from './EventModal';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { toast } from '../../components/Toast';
import { addDays, repeatWords, type CalendarEvent } from '../../lib/calendar';
import { isOverdueTask } from '../../lib/taskboard';

const t = labels.calendar;
const VIEWS = ['day', '3day', '4day', 'week', 'month', 'year', 'agenda', 'team'] as const;
/** Google Calendar's view letters (CAL-044). */
const VIEW_KEYS: Record<string, string> = { day: 'D', week: 'W', month: 'M', year: 'Y', agenda: 'A', '4day': 'X' };
/** The display time zone in words and as an offset, as Google Calendar's footer and gutter show it (CAL-121, CAL-022). */
const zonePart = (type: 'long' | 'longOffset') => new Intl.DateTimeFormat('en-IN', { timeZoneName: type }).formatToParts(new Date()).find((x) => x.type === 'timeZoneName')?.value ?? '';
const ZONE_CITY = (Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop() ?? '').replace(/_/g, ' ').replace(/^Calcutta$/, 'Kolkata');
const ZONE_WORDS = `${zonePart('long')}${ZONE_CITY ? ` - ${ZONE_CITY}` : ''}`;
const ZONE_OFFSET = zonePart('longOffset');
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const SLOT_MIN = 15;
const MONTH_CHIPS = 3;
const ALLDAY_LANES = 3;
/** Each project keeps one colour on the calendar, so its stage bars are told apart (Google colours each calendar). */
const PROJECT_COLOURS = ['peacock', 'sage', 'tangerine', 'blueberry', 'basil', 'banana', 'flamingo', 'tomato'];
const projectColour = (id: string) => `cal-color-${PROJECT_COLOURS[[...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % PROJECT_COLOURS.length]}`;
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
/** The fields that recreate a deleted meeting (Undo). */
function pickEvent(e: Record<string, unknown>) {
  const keys = ['title', 'type', 'startAt', 'endAt', 'allDay', 'location', 'notes', 'leadId', 'dealId', 'ownerId', 'attendees', 'recurrence', 'recurrenceUntil', 'recurrenceInterval', 'recurrenceDays', 'recurrenceCount', 'color', 'showAs', 'visibility', 'timeZone', 'reminders'];
  return Object.fromEntries(keys.filter((k) => e[k] !== undefined && e[k] !== null).map((k) => [k, e[k]]));
}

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
  // Google Calendar has no product menu: fold ours to give the week grid the room (design audit S9).
  useFoldedSideNav(!isMobile);
  const [askConfirm, confirmDialog] = useConfirm();
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const purposes = useVisitOptions().data?.purposes ?? [];
  const { can, user } = useSession();
  // Managers and team leads see their people's calendars, not only owners.
  const { sees } = usePeople();
  const seeAll = !sees || sees.length > 1;
  const seen = members.filter((m) => !sees || sees.includes(m.userId));
  const allowed = VIEWS.filter((v) => (v !== 'team' || seeAll) && (v !== '3day' || isMobile) && (v !== '4day' || !isMobile));
  const fallback = isMobile ? 'agenda' : 'week';
  const view = (allowed as readonly string[]).includes(params.get('view') ?? '') ? (params.get('view') as (typeof VIEWS)[number]) : fallback;
  const anchor = params.get('date') ? parseDay(params.get('date') as string) : new Date();
  // On a phone, project stages repeat on every day they cover and crowd the day out, so they start hidden.
  const hidden = new Set((params.get('hide') ?? '').split(',').filter((k) => k && k !== 'none'));
  const team = seeAll && params.get('team') === '1';
  const people = new Set((params.get('people') ?? '').split(',').filter(Boolean));
  const [error, setError] = useState<Error | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [drag, setDrag] = useState<Drag | null>(null);
  const [quick, setQuick] = useState<{ col: number; from: number; to: number; title: string; type: string; tab?: 'event' | 'visit' | 'task'; guests?: string[]; location?: string; repeat?: string; phone?: string; purpose?: string; notes?: string; notify?: string; contacts?: Array<{ id: string; name: string }> } | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [morePopup, setMorePopup] = useState<string | null>(null);
  // Back from Google's consent screen (?google=connected or failed): reopen the sync panel to say how it went.
  const [feedOpen, setFeedOpen] = useState(() => Boolean(params.get('google')));
  const [bookingOpen, setBookingOpen] = useState(false);
  const [miniMonth, setMiniMonth] = useState(() => new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  const colRefs = useRef<Array<HTMLDivElement | null>>([]);
  const swipeRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const [stripOpen, setStripOpen] = useState(false);
  const [alldayOpen, setAlldayOpen] = useState(false);
  // Project stages folded into one bar or listed, remembered on this device.
  const [stagesOpen, setStagesOpen] = useState(() => localStorage.getItem('archcrm.cal.stagesOpen') === '1');
  const setStages = (open: boolean) => {
    localStorage.setItem('archcrm.cal.stagesOpen', open ? '1' : '0');
    setStagesOpen(open);
  };
  const [deleteAsk, setDeleteAsk] = useState<CalendarItem | null>(null);
  const [notifyAsk, setNotifyAsk] = useState<{ item: CalendarItem; start: Date; end?: Date; scope?: 'one' | 'following' | 'all' } | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  const [scopeAsk, setScopeAsk] = useState<{ item: CalendarItem; start: Date; end?: Date } | null>(null);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  // Collapsed by default below 64rem (tablet), as Google's tablet layout; the choice is remembered.
  const [railOpen, setRailOpen] = useState(() => (localStorage.getItem('archcrm.cal.rail') ?? (window.matchMedia('(min-width: 64rem)').matches ? '1' : '0')) !== '0');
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
  const [pendingSel, setPendingSel] = useState<string | null>(null);
  const allItems = query.data?.items ?? [];
  // With teammates shown, the ticked people filter whose items appear.
  const needle = search.trim().toLowerCase();
  // Google searches every date, not just the days on screen: look six months back and six ahead (CAL search).
  const searchFrom = new Date(now.getTime() - 180 * 86_400_000);
  const searchTo = new Date(now.getTime() + 180 * 86_400_000);
  const searchQ = useQuery({
    queryKey: ['calendar', 'search', who, shown.join(','), projectFilter],
    queryFn: () => api<{ items: CalendarItem[] }>(`/api/calendar?from=${encodeURIComponent(searchFrom.toISOString())}&to=${encodeURIComponent(searchTo.toISOString())}&who=${who}&kinds=${shown.join(',') || 'none'}${projectFilter ? `&projectId=${projectFilter}` : ''}`),
    enabled: needle.length >= 2,
    staleTime: 60_000,
  });
  const found = needle.length >= 2 ? (searchQ.data?.items ?? []).filter((i) => [i.title, i.client, i.location].some((v) => v?.toLowerCase().includes(needle))).sort((x, y) => x.start.localeCompare(y.start)) : [];
  const items = (team && people.size ? allItems.filter((i) => i.people.some((p) => people.has(p))) : allItems)
    .filter((i) => showDone || !(i.kind === 'task' && (i.status === 'done' || i.status === 'completed')))
    ;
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
        '?': () => setKeysOpen(true),
        // g: go to a date, through the title's month picker (Google).
        g: () => {
          setMiniMonth(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
          setJumpOpen(true);
        },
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
          setKeysOpen(false);
          setJumpOpen(false);
          setPendingOpen(false);
        },
      };
      const fn = map[e.key];
      if (fn) {
        e.preventDefault();
        // The calendar's own keys win over the app's global ones (? and /).
        if (e.key !== 'Escape') e.stopImmediatePropagation();
        fn();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  const recordPath = (item: CalendarItem) =>
    item.kind === 'visit' ? `/app/site-visits/${item.id}` : item.kind === 'follow_up' ? `/app/leads/${item.id}` : item.kind === 'stage' ? `/app/projects/${item.id}` : item.kind === 'delivery' ? `/app/purchase/${item.id}` : item.workKind ? `/app/projects/${item.projectId}?tab=${item.workKind === 'snag' ? 'punch' : item.workKind === 'claim' ? 'warranty' : 'rfis'}` : `/app/tasks?task=${item.id}`;
  const openRecord = (item: CalendarItem) => {
    if (item.kind === 'event') update({ event: item.id, occ: item.repeats ? item.start : null });
    else if (item.kind === 'visit') navigate(`/app/site-visits/${item.id}`);
    else if (item.kind === 'follow_up') navigate(`/app/leads/${item.id}`);
    else if (item.kind === 'stage') navigate(`/app/projects/${item.id}`);
    else if (item.kind === 'delivery') navigate(`/app/purchase/${item.id}`);
    // Snags and RFIs open on their project.
    else navigate(recordPath(item));
  };
  /** On a phone an item opens full screen first (CAL-164); on a computer the list opens the record. */
  const tapItem = (item: CalendarItem) => setOpenKey(itemKey(item));
  const label = (item: CalendarItem) => (item.kind === 'visit' ? (purposes.find((p) => p.key === item.type)?.label ?? t.kindOne.visit) : item.kind === 'event' ? (t.types[item.type] ?? t.kindOne.event) : t.kindOne[item.kind]);
  const subOf = (item: CalendarItem) => [label(item), item.client !== item.title ? item.client : null, item.location].filter(Boolean).join(' · ');
  const when = (item: CalendarItem) => (item.allDay ? t.allDay : item.start === item.end ? formatTime(item.start) : formatRange(item.start, item.end));
  const kindClass = (item: CalendarItem) => [`cal-kind-${item.kind}`, item.color ? `cal-color-${item.color}` : '', item.type === 'leave' ? 'cal-leave' : '', item.status === 'done' || item.status === 'completed' ? 'cal-done' : ''].filter(Boolean).join(' ');

  /** Save a move or resize, showing it at once and putting it back if the server refuses. */
  type Undo = { seriesId: string; startAt: string; endAt: string; exceptions: string[]; recurrenceUntil: string | null; createdId: string | null };
  /** Save a move or resize, showing it at once and putting it back if the server refuses. Undo is offered after. */
  const save = async (item: CalendarItem, start: Date, end?: Date, scope?: 'one' | 'following' | 'all', notify?: boolean) => {
    const length = new Date(item.end).getTime() - new Date(item.start).getTime();
    const newEnd = end ?? new Date(start.getTime() + length);
    if (start.getTime() === new Date(item.start).getTime() && newEnd.getTime() === new Date(item.end).getTime()) return;
    // A repeating meeting asks which meetings to move first, as Google Calendar does.
    if (item.kind === 'event' && item.repeats && !scope) return setScopeAsk({ item, start, end });
    // With guests, Google asks whether to tell them (Send / Don't send) before the move is saved.
    const hasGuests = item.kind === 'event' && (item.people.length > 1 || (item.guestContacts?.length ?? 0) > 0);
    if (hasGuests && notify === undefined) return setNotifyAsk({ item, start, end, scope });
    setError(null);
    const previous = queryClient.getQueryData<{ items: CalendarItem[] }>(queryKey);
    queryClient.setQueryData<{ items: CalendarItem[] }>(queryKey, (old) => old && { items: old.items.map((i) => (itemKey(i) === itemKey(item) ? { ...i, start: start.toISOString(), end: newEnd.toISOString() } : i)) });
    try {
      const res = await api<{ undo?: Undo }>(`/api/calendar/move${notify ? '?notify=1' : ''}`, { method: 'POST', json: { kind: item.kind, id: item.id, start: start.toISOString(), end: end ? end.toISOString() : undefined, occurrence: item.repeats ? item.start : undefined, scope } });
      toast(t.rescheduled(`${formatShortDay(start)}, ${formatTime(start.toISOString())}`), {
        actions: [
          {
            label: t.undo,
            run: async () => {
              if (res.undo) await api('/api/calendar/undo-move', { method: 'POST', json: res.undo });
              else await api('/api/calendar/move', { method: 'POST', json: { kind: item.kind, id: item.id, start: item.start, end: end ? item.end : undefined } });
              await queryClient.invalidateQueries({ queryKey: ['calendar'] });
            },
          },
        ],
      });
    } catch (e) {
      queryClient.setQueryData(queryKey, previous);
      setError(e as Error);
    }
    await queryClient.invalidateQueries({ queryKey: ['calendar'] });
    queryClient.removeQueries({ queryKey: ['calendar-event'] });
  };

  /** Delete a meeting. A repeating one asks this / following / all first; every delete offers Undo (Google). */
  const removeEvent = async (item: CalendarItem, scope?: 'one' | 'following' | 'all') => {
    if (item.repeats && !scope) return setDeleteAsk(item);
    if (!item.repeats && !(await askConfirm({ title: t.deleteConfirm, action: t.remove }))) return;
    try {
      const before = (await api<{ event: CalendarEvent }>(`/api/calendar/events/${item.id}`)).event;
      await api(`/api/calendar/events/${item.id}${item.repeats ? `?scope=${scope}&occurrence=${encodeURIComponent(item.start)}` : ''}`, { method: 'DELETE' });
      setOpenKey(null);
      await queryClient.invalidateQueries({ queryKey: ['calendar'] });
      const day = item.start.slice(0, 10);
      toast(t.eventDeleted, {
        actions: [
          {
            label: t.undo,
            run: async () => {
              if (item.repeats && scope === 'one') await api(`/api/calendar/events/${item.id}/restore-day`, { method: 'POST', json: { day: new Date(new Date(item.start).getTime() + 330 * 60_000).toISOString().slice(0, 10) || day } });
              else if (item.repeats && scope === 'following' && before.startAt.slice(0, 10) < day)
                await api('/api/calendar/undo-move', { method: 'POST', json: { seriesId: item.id, startAt: before.startAt, endAt: before.endAt, exceptions: (before as unknown as { exceptions?: string[] }).exceptions ?? [], recurrenceUntil: before.recurrenceUntil, createdId: null } });
              else {
                const { id: _id, ...rest } = before as CalendarEvent & { [k: string]: unknown };
                await api('/api/calendar/events', { method: 'POST', json: { ...pickEvent(rest) } });
              }
              await queryClient.invalidateQueries({ queryKey: ['calendar'] });
            },
          },
        ],
      });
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
      if (quick.tab === 'task') {
        const res = await api<{ task: { id: string } }>('/api/tasks', { method: 'POST', quiet: true, json: { title: quick.title.trim() || t.untitledTask, dueAt: start.toISOString(), priority: 'normal', assignedTo: user?.id, notes: quick.notes?.trim() || null } });
        toast(t.taskSaved, { actions: [{ label: t.undo, run: () => void api(`/api/tasks/${res.task.id}`, { method: 'DELETE', quiet: true }).then(() => queryClient.invalidateQueries({ queryKey: ['calendar'] })) }] });
      } else if (quick.tab === 'visit') {
        await api('/api/site-visits', {
          method: 'POST',
          json: { contactName: quick.title.trim(), contactPhone: quick.phone?.trim() || null, purpose: quick.purpose ?? purposes[0]?.key, scheduledAt: start.toISOString(), durationMinutes: Math.round((end.getTime() - start.getTime()) / 60_000), address: quick.location?.trim() || null },
        });
      } else {
        const res = await api<{ event: { id: string } }>('/api/calendar/events', {
          method: 'POST',
          json: {
            title: quick.title.trim() || t.types[quick.type],
            type: quick.type,
            startAt: start.toISOString(),
            endAt: end.toISOString(),
            allDay: false,
            attendees: quick.guests ?? [],
            guestContacts: (quick.contacts ?? []).map((c) => c.id),
            location: quick.location?.trim() || null,
            notes: quick.notes?.trim() || null,
            recurrence: quick.repeat || null,
            reminders: quick.notify === 'none' ? [] : [Number(quick.notify ?? 30)],
          },
        });
        // Google: "Event saved" with Undo.
        toast(t.eventSaved, { actions: [{ label: t.undo, run: () => void api(`/api/calendar/events/${res.event.id}`, { method: 'DELETE' }).then(() => queryClient.invalidateQueries({ queryKey: ['calendar'] })) }] });
      }
      setQuick(null);
      await queryClient.invalidateQueries({ queryKey: ['calendar'] });
      await queryClient.invalidateQueries({ queryKey: ['task-board'] });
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
                  <button type="button" className="gc-pending-title" aria-expanded={pendingSel === x.id} onClick={() => setPendingSel(pendingSel === x.id ? null : x.id)}>
                    {x.title}
                  </button>
                  {x.dueAt && <span className="gc-pending-due">{ago(x.dueAt)}</span>}
                  {/* The task opens in place, as Google's pending list does; the full task is one more click. */}
                  {pendingSel === x.id && (
                    <div className="gc-pending-card">
                      <span className="gc-pop-sub">{x.dueAt ? t.dueOn(formatDay(new Date(x.dueAt)), formatTime(x.dueAt)) : ''}</span>
                      <span className="quick-actions">
                        <Button spacing="compact" onClick={() => navigate(`/app/tasks?task=${x.id}`)}>{t.openTask}</Button>
                      </span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        trigger={(props) => (
          <button {...props} type="button" className={`gc-pending ${className}`} title={t.pendingTasks(pending.length)} onClick={() => setPendingOpen(!pendingOpen)}>
            <CheckCircleIcon label="" size="small" color="currentColor" />
            <span className="gc-pending-text">{t.pendingTasks(pending.length)}</span>
            <span className="gc-pending-n">{t.overdueShort(pending.length)}</span>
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
  const teamPeople = seen.filter((m) => !people.size || people.has(m.userId));
  const teamCols: Col[] = teamPeople.map((m) => ({
    key: m.userId,
    day: days[0]!,
    // Side-by-side Day view: the now line crosses every person's column (CAL-026).
    today: sameDay(days[0]!, now),
    items: itemsOn(days[0]!).filter((i) => i.people.includes(m.userId) || (i.allDay && i.people.length === 0)),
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
  const onUp = (e?: React.PointerEvent) => {
    if (!drag) return;
    // Use where the pointer was let go, not the last move event, so a quick drag lands where it was dropped.
    let d = drag;
    const p = e ? pointAt(e.clientX, e.clientY) : null;
    if (p) {
      if (d.mode === 'create') d = { ...d, to: p.slot };
      else if (d.mode === 'resize') d = { ...d, to: Math.max(d.start + 1, p.slot + 1) };
      else {
        const slot = Math.max(0, Math.min(GRID_ROWS - d.length, p.slot - d.grab));
        if (slot !== d.slot || p.col !== d.col) d = { ...d, slot, col: view === 'team' ? d.col : p.col, moved: true };
      }
    }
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
            {item.kind === 'event' && can('calendar.edit') && <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={t.remove} onClick={() => void removeEvent(item)} />}
            {/* Google's ⋮ Options (CAL-079): print, duplicate, copy a link. */}
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" spacing="compact" icon={ShowMoreVerticalIcon} label={t.options} />}
            >
              <DropdownItemGroup>
                <DropdownItem onClick={() => window.print()}>{t.print}</DropdownItem>
                {item.kind === 'event' && canCreate && (
                  <DropdownItem onClick={() => { setOpenKey(null); update({ new: '1', copy: item.id }); }}>{t.duplicate}</DropdownItem>
                )}
                <DropdownItem
                  onClick={() => {
                    const url = new URL(window.location.href);
                    if (item.kind === 'event') url.searchParams.set('event', item.id);
                    void navigator.clipboard?.writeText(item.kind === 'event' ? url.toString() : `${window.location.origin}${recordPath(item)}`);
                    toast(t.linkCopied);
                  }}
                >
                  {t.copyLink}
                </DropdownItem>
              </DropdownItemGroup>
            </DropdownMenu>
            <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.close} onClick={() => setOpenKey(null)} />
          </span>
        </div>
        <ul className="gc-pop-rows">
          <li>
            <ClockIcon label={t.when} color="currentColor" />
            <span>
              {/* Google shows the whole span of a multi-day item, such as "21 – 27 December". */}
              {item.allDay && new Date(new Date(item.end).getTime() - 1).toDateString() !== new Date(item.start).toDateString() && new Date(item.end) > new Date(item.start)
                ? `${formatDay(new Date(item.start))} – ${formatDay(new Date(new Date(item.end).getTime() - 1))}`
                : formatDay(new Date(item.start))}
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
          {(ppl.length > 0 || (item.guestContacts?.length ?? 0) > 0) && item.kind === 'event' && (
            <li>
              <PeopleGroupIcon label={t.guests} color="currentColor" />
              <span className="gc-pop-people">
                {/* Google: "3 guests · 2 yes, 1 awaiting", each guest with an answer badge, the organiser labelled. */}
                <span className="gc-pop-sub">{t.guestTally(ppl.length + (item.guestContacts?.length ?? 0), ppl.filter((m) => item.responses?.[m.userId] === 'yes' || m.userId === item.ownerId).length, ppl.filter((m) => item.responses?.[m.userId] === 'no').length, ppl.filter((m) => item.responses?.[m.userId] === 'maybe').length)}</span>
                {[...ppl].sort((x, y) => Number(y.userId === item.ownerId) - Number(x.userId === item.ownerId)).map((m) => {
                  const ans = m.userId === item.ownerId ? 'yes' : item.responses?.[m.userId];
                  return (
                    <span key={m.userId} className="gc-pop-person">
                      <span className={`gc-rsvp-badge${ans ? ` is-${ans}` : ''}`}>
                        <Initials name={m.name} small title={false} />
                      </span>
                      <span>
                        {m.name}
                        {m.userId === item.ownerId && <span className="gc-pop-sub">{t.organiser}</span>}
                      </span>
                    </span>
                  );
                })}
                {(item.guestContacts ?? []).map((g) => (
                  <span key={g.id} className="gc-pop-person">
                    <Initials name={g.name} small title={false} />
                    <span>
                      <a href={`/app/contacts/${g.id}`} onClick={(e) => { e.preventDefault(); navigate(`/app/contacts/${g.id}`); }}>{g.name}</a>
                      <span className="gc-pop-sub">{t.contactWord}</span>
                    </span>
                  </span>
                ))}
              </span>
            </li>
          )}
          {/* The meeting's notifications, as Google's card shows "10 minutes before". */}
          {item.kind === 'event' && (item.reminders?.length ?? 0) > 0 && (
            <li>
              <NotificationIcon label={t.notifications} color="currentColor" />
              <span>{item.reminders!.map((m) => t.notifyBefore(m)).join(', ')}</span>
            </li>
          )}
          {ppl.length > 0 && item.kind !== 'event' && (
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
        {item.kind === 'event' && user && (item.people.includes(user.id) && item.ownerId !== user.id) && (
          <div className="gc-going" role="group" aria-label={t.going}>
            <span>{t.going}</span>
            {(['yes', 'no', 'maybe'] as const).map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={item.responses?.[user.id] === a}
                className={item.responses?.[user.id] === a ? 'is-on' : undefined}
                onClick={async () => {
                  await api(`/api/calendar/events/${item.id}/rsvp`, { method: 'POST', json: { answer: a } });
                  await queryClient.invalidateQueries({ queryKey: ['calendar'] });
                }}
              >
                {t.answers[a]}
              </button>
            ))}
          </div>
        )}
        <div className="gc-pop-actions">
          {item.kind === 'task' && !item.workKind && item.status !== 'done' && can('tasks.edit') && (
            <Button
              iconBefore={CheckCircleIcon}
              onClick={async () => {
                await api(`/api/tasks/${item.id}`, { method: 'PATCH', json: { status: 'done' } });
                setOpenKey(null);
                toast(t.taskDone);
                await queryClient.invalidateQueries({ queryKey: ['calendar'] });
                await queryClient.invalidateQueries({ queryKey: ['task-board'] });
              }}
            >
              {t.markCompleted}
            </Button>
          )}
          <Button appearance={item.kind === 'task' ? 'default' : 'primary'} onClick={primary.run}>
            {primary.text}
          </Button>
          {item.kind === 'visit' && item.status === 'scheduled' && <Button onClick={() => navigate(`/app/site-visits/${item.id}`)}>{t.openVisit}</Button>}
          {(lead || deal) && <Button onClick={() => navigate(deal ?? lead!)}>{deal ? t.openDeal : t.openLead}</Button>}
        </div>
      </div>
    );
  };

  /** Any item that opens its card in place on a computer (Google's event popover); on a phone the card is full screen. */
  const anchored = (item: CalendarItem, trigger: (props: Record<string, unknown>) => ReactNode, placement: 'right-start' | 'bottom-start' = 'right-start') => (
    <Popup key={itemKey(item)} isOpen={openKey === itemKey(item) && !isMobile} onClose={() => setOpenKey(null)} placement={placement} content={() => popover(item)} trigger={(props) => trigger(props as unknown as Record<string, unknown>)} />
  );

  const block = (item: CalendarItem, className: string, col: number) => {
    const key = itemKey(item);
    const dragging = drag && drag.mode !== 'create' && itemKey(drag.item) === key;
    return (
      <Popup
        key={key}
        isOpen={openKey === key && !isMobile}
        onClose={() => setOpenKey(null)}
        placement="auto-start"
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
            onContextMenu={(e) => {
              e.preventDefault();
              setOpenKey(key);
            }}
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
              {/* Google's type tabs (CAL-087), made for a studio: a meeting, a site visit or a task. */}
              <div className="gc-quick-tabs" role="tablist" aria-label={t.type}>
                {(['event', 'visit', 'task'] as const)
                  .filter((k) => k === 'event' || (k === 'visit' ? can('site_visits.create') : can('tasks.create')))
                  .map((k) => (
                    <button key={k} type="button" role="tab" aria-selected={(quick.tab ?? 'event') === k} className={(quick.tab ?? 'event') === k ? 'is-on' : undefined} onClick={() => setQuick({ ...quick, tab: k })}>
                      {t.quickTabs[k]}
                    </button>
                  ))}
              </div>
              <Textfield
                autoFocus
                aria-label={quick.tab === 'visit' ? t.visitWho : t.eventTitle}
                placeholder={quick.tab === 'visit' ? t.visitWho : t.quickPlaceholder}
                value={quick.title}
                onChange={(e) => setQuick({ ...quick, title: e.currentTarget.value })}
              />
              <p className="gc-quick-when">
                <ClockIcon label="" color="currentColor" />
                <span>
                  {quick.tab === 'task' ? `${formatDay(c.day)} · ${formatTime(start)}` : `${formatDay(c.day)} · ${formatRange(start.toISOString(), end.toISOString())}`}
                  {(quick.tab ?? 'event') === 'event' && <span className="gc-pop-sub">{`${ZONE_WORDS} · ${repeatWords(quick.repeat || null, c.day)}`}</span>}
                </span>
              </p>
              {(quick.tab ?? 'event') === 'event' && (
                <>
                  <label className="gc-quick-row">
                    <span className="gc-quick-label">{t.type}</span>
                    <select className="gc-quick-select" value={quick.type} onChange={(e) => setQuick({ ...quick, type: e.currentTarget.value })}>
                      {['client_meeting', 'call', 'showroom_visit', 'vendor_meeting', 'internal', 'other'].map((ty) => (
                        <option key={ty} value={ty}>{t.types[ty]}</option>
                      ))}
                    </select>
                  </label>
                  <label className="gc-quick-row">
                    <span className="gc-quick-label">{t.repeatLabel}</span>
                    <select className="gc-quick-select" value={quick.repeat ?? ''} onChange={(e) => setQuick({ ...quick, repeat: e.currentTarget.value })}>
                      {['', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly'].map((r) => (
                        <option key={r} value={r}>{repeatWords(r || null, c.day)}</option>
                      ))}
                    </select>
                  </label>
                  {members.length > 1 && (
                    <div className="gc-quick-row">
                      <PeopleGroupIcon label={t.guests} color="currentColor" />
                      <span className="gc-quick-guests">
                        <span className="gc-guest is-organiser">
                          <Initials name={user?.name ?? ''} small title={false} />
                          {t.organiser}
                        </span>
                        {members
                          .filter((m) => m.userId !== user?.id)
                          .map((m) => {
                            const on = (quick.guests ?? []).includes(m.userId);
                            return (
                              <button key={m.userId} type="button" aria-pressed={on} className={on ? 'gc-guest is-on' : 'gc-guest'} onClick={() => setQuick({ ...quick, guests: on ? (quick.guests ?? []).filter((x) => x !== m.userId) : [...(quick.guests ?? []), m.userId] })}>
                                <Initials name={m.name} small title={false} />
                                {m.name}
                              </button>
                            );
                          })}
                      </span>
                    </div>
                  )}
                </>
              )}
              {quick.tab === 'visit' && (
                <>
                  <Textfield aria-label={t.visitPhone} placeholder={t.visitPhone} type="tel" value={quick.phone ?? ''} onChange={(e) => setQuick({ ...quick, phone: e.currentTarget.value })} />
                  <select className="gc-quick-select" aria-label={t.visitPurpose} value={quick.purpose ?? purposes[0]?.key ?? ''} onChange={(e) => setQuick({ ...quick, purpose: e.currentTarget.value })}>
                    {purposes.map((p) => (
                      <option key={p.key} value={p.key}>{p.label}</option>
                    ))}
                  </select>
                </>
              )}
              {(quick.tab ?? 'event') === 'event' && (
                <>
                  <div className="gc-quick-row">
                    <span className="gc-quick-label">{t.addGuests}</span>
                    <span className="gc-quick-grow">
                      <AsyncSelect
                        aria-label={t.addGuests}
                        cacheOptions
                        defaultOptions={false}
                        placeholder={t.guestSearchContacts}
                        value={null}
                        loadOptions={async (input: string) => {
                          const res = await api<{ contacts: Array<{ id: string; name: string; phone: string | null }> }>(`/api/contacts?pageSize=8&q=${encodeURIComponent(input)}`).catch(() => ({ contacts: [] }));
                          return res.contacts.map((x) => ({ value: x.id, label: [x.name, x.phone ? formatPhone(x.phone) : null].filter(Boolean).join(' · '), name: x.name }));
                        }}
                        onChange={(o) => {
                          const v = o as { value: string; name: string } | null;
                          if (v && !(quick.contacts ?? []).some((c) => c.id === v.value)) setQuick({ ...quick, contacts: [...(quick.contacts ?? []), { id: v.value, name: v.name }] });
                        }}
                        menuPosition="fixed"
                        menuPortalTarget={document.body}
                        classNamePrefix="modal-select"
                      />
                    </span>
                  </div>
                  {(quick.contacts ?? []).length > 0 && (
                    <span className="gc-quick-guests">
                      {(quick.contacts ?? []).map((c) => (
                        <button key={c.id} type="button" className="gc-guest is-on" onClick={() => setQuick({ ...quick, contacts: (quick.contacts ?? []).filter((x) => x.id !== c.id) })} aria-label={t.removeGuest(c.name)}>
                          {c.name}
                          <CrossIcon label="" size="small" color="currentColor" />
                        </button>
                      ))}
                    </span>
                  )}
                  <label className="gc-quick-row">
                    <span className="gc-quick-label">{t.notifications}</span>
                    <select className="gc-quick-select" value={quick.notify ?? '30'} onChange={(e) => setQuick({ ...quick, notify: e.currentTarget.value })}>
                      {['none', '10', '30', '60', '1440'].map((m) => (
                        <option key={m} value={m}>{m === 'none' ? t.noNotification : t.notifyBefore(Number(m))}</option>
                      ))}
                    </select>
                  </label>
                  <p className="gc-quick-cal">
                    <Initials name={user?.name ?? ''} small title={false} />
                    {t.quickCalendarLine(user?.name ?? '', quick.notify === 'none' ? t.noNotification : t.notifyBefore(Number(quick.notify ?? 30)))}
                  </p>
                </>
              )}
              <TextArea aria-label={t.description} placeholder={t.addDescription} minimumRows={1} resize="smart" value={quick.notes ?? ''} onChange={(e) => setQuick({ ...quick, notes: e.currentTarget.value })} />
              {quick.tab !== 'task' && (
                <Textfield
                  aria-label={t.addLocation}
                  placeholder={t.addLocation}
                  value={quick.location ?? ''}
                  onChange={(e) => setQuick({ ...quick, location: e.currentTarget.value })}
                  elemBeforeInput={<span className="input-suffix"><LocationIcon label="" size="small" color="currentColor" /></span>}
                />
              )}
              <div className="gc-pop-actions">
                <Button
                  appearance="subtle"
                  onClick={() => {
                    setQuick(null);
                    if (quick.tab === 'visit') navigate('/app/site-visits/new');
                    else if (quick.tab === 'task') navigate('/app/tasks?task=new');
                    else update({ new: '1', newDay: dayKey(c.day), newTime: timeKey(start), newEnd: timeKey(end), newTitle: quick.title || null, newType: quick.type });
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
      return <Popup isOpen onClose={() => setQuick(null)} placement="auto-start" content={() => quickForm} trigger={(props) => <div {...props} className={ghostClass} aria-hidden="true" />} />;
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
  // Real all-day items take the top rows; project stages go below them so they never push meetings into "N more".
  const pack = (list: typeof placed) => {
    const out: Array<typeof placed> = [];
    for (const p of list) {
      const lane = out.find((l) => l.every((q) => q.end < p.start || q.start > p.end));
      if (lane) lane.push(p);
      else out.push([p]);
    }
    return out;
  };
  const lanes = pack(placed.filter((p) => p.item.kind !== 'stage'));
  const stagePlaced = placed.filter((p) => p.item.kind === 'stage');
  const collapsed = !alldayOpen && lanes.length > ALLDAY_LANES;
  const realRows = collapsed ? ALLDAY_LANES : lanes.length;
  // Several stages fold into one "N project stages" bar until opened.
  const stagesGrouped = stagePlaced.length > 1 && !stagesOpen;
  const stageLanes = stagesGrouped ? [] : pack(stagePlaced).slice(0, Math.max(0, 11 - realRows));
  const stageRows = stagePlaced.length === 0 ? 0 : stagesGrouped ? 1 : stageLanes.length + (stagePlaced.length > 1 ? 1 : 0);
  const todayCol = view === 'team' ? -1 : cols.findIndex((c) => c.today);
  const pendingRow = todayCol >= 0 && pending.length > 0 ? Math.min(realRows + stageRows, 11) + 1 : 0;
  const shownLanes = Math.max(1, pendingRow || Math.min(realRows + stageRows, 12));
  const firstDay = cols[0]?.day;
  const lastDay = cols[cols.length - 1]?.day;
  const stageBar = (p: (typeof placed)[number], row: number) => {
    const before = firstDay && new Date(p.item.start) < firstDay;
    const after = lastDay && new Date(p.item.end) > addDays(lastDay, 1);
    return (
      <span key={itemKey(p.item)} className={`gc-abar-cell gc-ac-${p.start + 1} gc-as-${p.end - p.start + 1} gc-ar-${row}`}>
        {anchored(p.item, (props) => (
          <button {...props} type="button" className={`gc-chip gc-abar gc-stage-bar cal-kind-stage ${projectColour(p.item.id)}`} onClick={() => tapItem(p.item)} title={`${t.kindOne.stage}: ${p.item.title}`}>
            {before && <ChevronLeftIcon label={t.stageContinues} size="small" color="currentColor" />}
            <FlagIcon label="" size="small" color="currentColor" />
            <span className="gc-stage-text">{p.item.title}</span>
            {after && <ChevronRightIcon label={t.stageContinues} size="small" color="currentColor" />}
          </button>
        ))}
      </span>
    );
  };
  const hourLabels = Array.from({ length: 24 }, (_, h) => h);
  const nowSlot = nowRow(now);
  const timeGrid = (
    <div className={`gc-grid gc-cols-${Math.min(cols.length, 12)}`} role="grid" aria-label={t.title}>
      <div className="gc-head-row">
        <div className="gc-gutter-head" />
        {cols.map((c) => (
          <button key={c.key} type="button" role="columnheader" className={`gc-head${c.today ? ' is-today' : ''}${view !== 'team' && view !== 'day' && params.get('date') === dayKey(c.day) && !c.today ? ' is-selected' : ''}`} onClick={() => view !== 'team' && update({ view: 'day', date: dayKey(c.day) })}>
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
            <span key={itemKey(p.item)} className={`gc-abar-cell gc-ac-${p.start + 1} gc-as-${p.end - p.start + 1} gc-ar-${li + 1}`}>
              {anchored(p.item, (props) => (
                <button {...props} type="button" className={`gc-chip gc-abar ${kindClass(p.item)}`} onClick={() => tapItem(p.item)} onContextMenu={(e) => { e.preventDefault(); tapItem(p.item); }} title={p.item.title}>
                  {p.item.title}
                </button>
              ))}
            </span>
          )),
        )}
        {stagesGrouped && (
          <span className={`gc-abar-cell gc-ac-${Math.min(...stagePlaced.map((p) => p.start)) + 1} gc-as-${Math.max(...stagePlaced.map((p) => p.end)) - Math.min(...stagePlaced.map((p) => p.start)) + 1} gc-ar-${realRows + 1}`}>
            <button type="button" className="gc-chip gc-abar gc-stage-bar gc-stage-sum cal-kind-stage" aria-expanded={false} onClick={() => setStages(true)} title={t.showStages}>
              <FlagIcon label="" size="small" color="currentColor" />
              <span className="gc-stage-text">{t.stagesSummary(stagePlaced.length)}</span>
              <ChevronDownIcon label="" size="small" color="currentColor" />
            </button>
          </span>
        )}
        {!stagesGrouped && stageLanes.flatMap((lane, li) => lane.map((p) => stageBar(p, realRows + li + 1)))}
        {!stagesGrouped && stagePlaced.length > 1 && (
          <button type="button" className={`gc-allday-more gc-ac-1 gc-ar-${realRows + stageLanes.length + 1}`} aria-expanded onClick={() => setStages(false)}>
            {t.hideStages}
          </button>
        )}
        {pendingRow > 0 && <span className={`gc-ac-${todayCol + 1} gc-ar-${pendingRow} gc-pending-cell`}>{pendingChip('')}</span>}
        {collapsed &&
          cols.map((c, i) => {
            const hiddenHere = lanes.slice(ALLDAY_LANES - 1).reduce((n, lane) => n + lane.filter((p) => p.start <= i && p.end >= i).length, 0);
            return hiddenHere ? (
              <button key={`more-${c.key}`} type="button" className={`gc-allday-more gc-ac-${i + 1} gc-ar-${ALLDAY_LANES}`} onClick={() => setAlldayOpen(true)} title={t.moreAllDay(hiddenHere)}>
                {t.more(hiddenHere)}
              </button>
            ) : null;
          })}
      </div>
      <div className="gc-scroll" ref={scrollRef}>
        <div className="gc-body" onPointerMove={onMove} onPointerUp={(e) => onUp(e)} onPointerCancel={() => setDrag(null)}>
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
  // Month in week rows: an item that covers several days is one bar across them, as in Google Calendar; timed
  // items are chips in their day; anything past the third row folds into "+N more" for that day.
  const perRow = view === 'month' ? days.length / 6 : 7;
  const weeks = view === 'month' ? Array.from({ length: 6 }, (_, w) => days.slice(w * perRow, w * perRow + perRow)) : [];
  const moreCard = (d: Date, list: CalendarItem[], hiddenN: number, col: number, row: number) => {
    const k = dayKey(d);
    return (
      <Popup
        key={`more-${k}`}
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
              <button key={itemKey(item)} type="button" className={`gc-chip ${kindClass(item)}`} onClick={() => { setMorePopup(null); setOpenKey(itemKey(item)); }}>
                {!item.allDay && <span className="gc-chip-time">{formatTime(item.start)}</span>}
                {item.title}
              </button>
            ))}
          </div>
        )}
        trigger={(props) => (
          <button {...props} type="button" className={`gc-month-more gc-mc-${col} gc-mr-${row}`} onClick={() => setMorePopup(morePopup === k ? null : k)}>
            {t.more(hiddenN)}
          </button>
        )}
      />
    );
  };
  const month = (
    <div className={`gc-month gc-mcols-${perRow}`} role="grid" aria-label={formatMonth(anchor)}>
      <div className="gc-month-head">
        {(weeks[0] ?? []).map((d) => (
          <div key={`h-${dayKey(d)}`} className="gc-month-weekday" role="columnheader">
            {formatWeekday(d)}
          </div>
        ))}
      </div>
      {weeks.map((week) => {
        const seen = new Map<string, { item: CalendarItem; start: number; end: number }>();
        week.forEach((d, i) => {
          for (const item of itemsOn(d)) {
            const key = itemKey(item);
            const got = seen.get(key);
            if (got && item.allDay) got.end = i;
            else if (!got) seen.set(key, { item, start: i, end: i });
          }
        });
        const rank = (i: CalendarItem) => (i.kind === 'stage' || i.kind === 'delivery' ? 1 : 0);
        // As in week view, several project stages in a week fold into one "N project stages" bar (Google draws a
        // multi-day item once and lighter), so stages no longer push every day's meetings behind "+N more".
        const stagesW = [...seen.values()].filter((p) => p.item.kind === 'stage');
        const groupW = stagesW.length > 1 ? { start: Math.min(...stagesW.map((p) => p.start)), end: Math.max(...stagesW.map((p) => p.end)), n: stagesW.length } : null;
        // Meetings, visits and tasks first; project stages after them, so a busy month still shows what you have to attend.
        const placedW = [...seen.values()].filter((p) => !groupW || p.item.kind !== 'stage').sort((x, y) => rank(x.item) - rank(y.item) || x.start - y.start || Number(y.item.allDay) - Number(x.item.allDay) || y.end - y.start - (x.end - x.start) || x.item.start.localeCompare(y.item.start));
        const lanesW: Array<typeof placedW> = [];
        for (const p of placedW) {
          const lane = lanesW.find((l) => l.every((q) => q.end < p.start || q.start > p.end));
          if (lane) lane.push(p);
          else lanesW.push([p]);
        }
        // The stage group takes one row of its own after the day's items.
        const groupRow = groupW ? Math.min(lanesW.length, MONTH_CHIPS - 1) : -1;
        const room = groupW ? MONTH_CHIPS - 1 : MONTH_CHIPS;
        const shown = lanesW.length > room ? room - 1 : room;
        return (
          <div key={dayKey(week[0]!)} className="gc-mweek">
            {week.map((d, i) => (
              <div
                key={dayKey(d)}
                className={`gc-month-day gc-mc-${i + 1}${d.getMonth() !== anchor.getMonth() ? ' is-outside' : ''}${sameDay(d, today) ? ' is-today' : ''}`}
                onDoubleClick={() => canCreate && update({ new: '1', newDay: dayKey(d) })}
              >
                <button type="button" className={`gc-month-num${isMobile && sameDay(d, anchor) ? ' is-picked' : ''}`} onClick={() => update(isMobile ? { date: dayKey(d) } : { view: 'day', date: dayKey(d) })}>
                  {d.getDate() === 1 ? formatShortDay(d) : d.getDate()}
                </button>
              </div>
            ))}
            {lanesW.slice(0, shown).flatMap((lane, li) =>
              lane.map((p) => (
                <Popup
                  key={itemKey(p.item)}
                  isOpen={openKey === itemKey(p.item) && !isMobile}
                  onClose={() => setOpenKey(null)}
                  placement="right-start"
                  content={() => popover(p.item)}
                  trigger={(props) => (
                    <button
                      {...props}
                      type="button"
                      className={`gc-chip gc-mbar gc-mc-${p.start + 1} gc-as-${p.end - p.start + 1} gc-mr-${li + 2} ${kindClass(p.item)}${p.item.allDay ? ' is-allday' : ''}`}
                      title={p.item.title}
                      onClick={() => setOpenKey(openKey === itemKey(p.item) ? null : itemKey(p.item))}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setOpenKey(itemKey(p.item));
                      }}
                    >
                      {!p.item.allDay && <span className="gc-chip-time">{formatTime(p.item.start)}</span>}
                      {p.item.title}
                    </button>
                  )}
                />
              )),
            )}
            {groupW && (
              <button
                type="button"
                className={`gc-chip gc-mbar gc-mc-${groupW.start + 1} gc-as-${groupW.end - groupW.start + 1} gc-mr-${Math.min(groupRow, shown) + 2} gc-stage-bar gc-stage-sum cal-kind-stage is-allday`}
                title={t.showStages}
                onClick={() => {
                  setStages(true);
                  update({ view: 'week', date: dayKey(week[groupW.start]!) });
                }}
              >
                <FlagIcon label="" size="small" color="currentColor" />
                <span className="gc-stage-text">{t.stagesSummary(groupW.n)}</span>
              </button>
            )}
            {lanesW.length > shown &&
              week.map((d, i) => {
                const hiddenN = lanesW.slice(shown).reduce((n, lane) => n + lane.filter((p) => p.start <= i && p.end >= i).length, 0);
                return hiddenN ? moreCard(d, itemsOn(d), hiddenN, i + 1, shown + 2 + (groupW ? 1 : 0)) : null;
              })}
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
                  {anchored(
                    item,
                    (props) => (
                      <button {...props} type="button" className={`gc-schedule-item ${kindClass(item)}${item.allDay ? ' is-allday' : ''}`} onClick={() => tapItem(item)}>
                        <span className="gc-dot" aria-hidden="true" />
                        <span className="gc-schedule-time">{when(item)}</span>
                        <span className="gc-schedule-title">
                          {item.title}
                          {item.allDay && dayOfSpan(item, d) && <span className="gc-schedule-span">{` ${dayOfSpan(item, d)}`}</span>}
                          <span className="gc-pop-sub">{subOf(item)}</span>
                        </span>
                      </button>
                    ),
                    'bottom-start',
                  )}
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
                update({ hide: [...next].join(',') || null });
              }}
              label={t.kinds[k]}
            />
          </label>
        ))}
      </section>
      {seeAll && seen.length > 1 && (
        <section className="gc-rail-section">
          <h2 className="gc-rail-title">{t.teamMembers}</h2>
          {seen.map((m) => (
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
              <DropdownItem elemBefore={<CalendarIcon label="" color="currentColor" />} description={t.createDesc.event} onClick={() => update({ new: '1', newDay: dayKey(anchor) })}>{t.createItems.event}</DropdownItem>
              {can('site_visits.create') && <DropdownItem elemBefore={<LocationIcon label="" color="currentColor" />} description={t.createDesc.visit} onClick={() => navigate('/app/site-visits/new')}>{t.createItems.visit}</DropdownItem>}
              {can('tasks.create') && <DropdownItem elemBefore={<TaskIcon label="" color="currentColor" />} description={t.createDesc.task} onClick={() => navigate('/app/tasks?task=new')}>{t.createItems.task}</DropdownItem>}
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
              className={`gc-mini-day${d.getMonth() !== miniMonth.getMonth() ? ' is-outside' : ''}${sameDay(d, today) ? ' is-today' : ''}${params.get('date') === dayKey(d) && !sameDay(d, today) ? ' is-selected' : ''}`}
              aria-label={formatDay(d)}
              aria-current={params.get('date') === dayKey(d) ? 'date' : undefined}
              onClick={() => update({ date: dayKey(d), view: view === 'month' || view === 'agenda' ? 'day' : view === fallback ? null : view })}
            >
              {d.getDate()}
            </button>
          ))}
        </div>
      </section>
      {calSections}
      <NotifyBanner />
      {can('calendar.create') && (
        <Button appearance="subtle" onClick={() => setBookingOpen(true)}>
          {labels.booking.manage}
        </Button>
      )}
      <Button appearance="subtle" onClick={() => setFeedOpen(true)}>
        {t.subscribe}
      </Button>
    </aside>
  );

  const isGrid = view === 'day' || view === '3day' || view === '4day' || view === 'week' || view === 'team';

  // ---------- Search results across all dates ----------
  const results = (
    <div className="gc-results" aria-live="polite">
      <p className="muted gc-search-note">{searchQ.isFetching ? t.searching : t.searchShowing(found.length, search.trim())}</p>
      <ul className="gc-results-list">
        {found.map((item) => (
          <li key={itemKey(item)}>
            {anchored(
              item,
              (props) => (
                <button {...props} type="button" className={`gc-schedule-item ${kindClass(item)}`} onClick={() => tapItem(item)}>
                  <span className="gc-dot" aria-hidden="true" />
                  <span className="gc-schedule-time">{`${formatShortDay(new Date(item.start))} ${new Date(item.start).getFullYear()} · ${when(item)}`}</span>
                  <span className="gc-schedule-title">
                    {item.title}
                    <span className="gc-pop-sub">{subOf(item)}</span>
                  </span>
                </button>
              ),
              'bottom-start',
            )}
          </li>
        ))}
      </ul>
    </div>
  );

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
        {bookingOpen && <BookingLinksPanel onClose={() => setBookingOpen(false)} />}
        {feedOpen && <FeedModal result={params.get('google')} onClose={() => {
            setFeedOpen(false);
            if (params.get('google')) {
              const next = new URLSearchParams(params);
              next.delete('google');
              setParams(next, { replace: true });
            }
          }} />}
        {notifyAsk && (
          <ModalDialog onClose={() => setNotifyAsk(null)} width="small">
            <ModalHeader>
              <ModalTitle>{t.notifyMoveTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <p>{t.notifyMoveBody}</p>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setNotifyAsk(null)}>{labels.common.cancel}</Button>
              <Button onClick={() => { const a = notifyAsk; setNotifyAsk(null); void save(a.item, a.start, a.end, a.scope, false); }}>{t.dontSend}</Button>
              <Button appearance="primary" onClick={() => { const a = notifyAsk; setNotifyAsk(null); void save(a.item, a.start, a.end, a.scope, true); }}>{t.send}</Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {deleteAsk && (
          <ModalDialog onClose={() => setDeleteAsk(null)} width="small">
            <ModalHeader>
              <ModalTitle>{t.scopeDeleteTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <div className="stack-sm">
                {(['one', 'following', 'all'] as const).map((k) => (
                  <Button key={k} shouldFitContainer appearance={k === 'one' ? 'default' : 'danger'} onClick={() => { const it = deleteAsk; setDeleteAsk(null); void removeEvent(it, k); }}>
                    {t.scopeEvent[k]}
                  </Button>
                ))}
              </div>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setDeleteAsk(null)}>{labels.common.cancel}</Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {scopeAsk && (
          <ModalDialog onClose={() => setScopeAsk(null)} width="small">
            <ModalHeader>
              <ModalTitle>{t.scopeMoveTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <div className="stack-sm" role="radiogroup" aria-label={t.scopeMoveTitle}>
                {(['one', 'following', 'all'] as const).map((k) => (
                  <Button
                    key={k}
                    shouldFitContainer
                    onClick={() => {
                      const a = scopeAsk;
                      setScopeAsk(null);
                      void save(a.item, a.start, a.end, k, undefined);
                    }}
                  >
                    {t.scopeEvent[k]}
                  </Button>
                ))}
              </div>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setScopeAsk(null)}>{labels.common.cancel}</Button>
            </ModalFooter>
          </ModalDialog>
        )}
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
          <button type="button" className="ph-month-toggle" aria-expanded={stripOpen} onClick={() => setStripOpen(!stripOpen)}>
            {phoneTitle}
            <ChevronDownIcon label="" color="currentColor" />
          </button>
          <span className="spacer" />
          <IconButton appearance="subtle" icon={SearchIcon} label={t.search} isSelected={searchOpen} onClick={() => { setSearchOpen(!searchOpen); setSearch(''); }} />
          <button type="button" className="gc-phone-today" aria-label={t.today} onClick={() => update({ date: null })}>
            {new Date().getDate()}
          </button>
        </div>
        {stripOpen && (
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
        {needle.length >= 2 && results}
        {needle.length < 2 && (view === 'day' || view === '3day' || view === 'week') && timeGrid}
        {needle.length < 2 && view === 'agenda' && schedule}
        {needle.length < 2 && view === 'month' && (
          <>
            {/* Month on a phone: the same week rows as on a computer, so a stage is one bar; tap a day for its list. */}
            <div className="gc-phone-monthwrap">{month}</div>
            <section className="ph-agenda-day">
              <h3 className={sameDay(anchor, today) ? 'ph-agenda-date is-today' : 'ph-agenda-date'}>{formatDay(anchor)}</h3>
              {selected.length === 0 ? (
                <p className="ph-empty">{t.nothingThisDay}</p>
              ) : (
                <ul>
                  {selected.map((item) => (
                    <li key={itemKey(item)}>
                      <button type="button" className={`ph-agenda-item ${kindClass(item)}`} onClick={() => tapItem(item)}>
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
      <div className={railOpen ? 'gc' : 'gc is-rail-hidden'}>
        {railOpen && rail}
        <div className="gc-main">
          {needle.length < 2 && isGrid && !(isMobile && cols.length > 1) && timeGrid}
          {needle.length < 2 && isGrid && isMobile && cols.length > 1 && schedule}
          {needle.length >= 2 ? (
            results
          ) : (
            <>
              {view === 'month' && month}
              {view === 'year' && yearView}
              {view === 'agenda' && schedule}
            </>
          )}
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
      {bookingOpen && <BookingLinksPanel onClose={() => setBookingOpen(false)} />}
      {feedOpen && <FeedModal result={params.get('google')} onClose={() => {
            setFeedOpen(false);
            if (params.get('google')) {
              const next = new URLSearchParams(params);
              next.delete('google');
              setParams(next, { replace: true });
            }
          }} />}
      {notifyAsk && (
          <ModalDialog onClose={() => setNotifyAsk(null)} width="small">
            <ModalHeader>
              <ModalTitle>{t.notifyMoveTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <p>{t.notifyMoveBody}</p>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setNotifyAsk(null)}>{labels.common.cancel}</Button>
              <Button onClick={() => { const a = notifyAsk; setNotifyAsk(null); void save(a.item, a.start, a.end, a.scope, false); }}>{t.dontSend}</Button>
              <Button appearance="primary" onClick={() => { const a = notifyAsk; setNotifyAsk(null); void save(a.item, a.start, a.end, a.scope, true); }}>{t.send}</Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {deleteAsk && (
          <ModalDialog onClose={() => setDeleteAsk(null)} width="small">
            <ModalHeader>
              <ModalTitle>{t.scopeDeleteTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <div className="stack-sm">
                {(['one', 'following', 'all'] as const).map((k) => (
                  <Button key={k} shouldFitContainer appearance={k === 'one' ? 'default' : 'danger'} onClick={() => { const it = deleteAsk; setDeleteAsk(null); void removeEvent(it, k); }}>
                    {t.scopeEvent[k]}
                  </Button>
                ))}
              </div>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setDeleteAsk(null)}>{labels.common.cancel}</Button>
            </ModalFooter>
          </ModalDialog>
        )}
        {scopeAsk && (
        <ModalDialog onClose={() => setScopeAsk(null)} width="small">
          <ModalHeader>
            <ModalTitle>{t.scopeMoveTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <div className="stack-sm" role="radiogroup" aria-label={t.scopeMoveTitle}>
              {(['one', 'following', 'all'] as const).map((k) => (
                <Button
                  key={k}
                  shouldFitContainer
                  onClick={() => {
                    const a = scopeAsk;
                    setScopeAsk(null);
                    void save(a.item, a.start, a.end, k);
                  }}
                >
                  {t.scopeEvent[k]}
                </Button>
              ))}
            </div>
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setScopeAsk(null)}>{labels.common.cancel}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {keysOpen && (
        <ModalDialog onClose={() => setKeysOpen(false)} width="medium">
          <ModalHeader>
            <ModalTitle>{t.keysTitle}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <dl className="gc-keys">
              {t.keyList.map(([k, what]) => (
                <div key={k} className="gc-keys-row">
                  <dt><kbd className="gc-kbd">{k}</kbd></dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </ModalBody>
          <ModalFooter>
            <Button appearance="primary" onClick={() => setKeysOpen(false)}>{labels.common.close}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
      {confirmDialog}
    </>
  );
}
