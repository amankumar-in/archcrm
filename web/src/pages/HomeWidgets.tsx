import Button, { IconButton } from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import AddIcon from '@atlaskit/icon/core/add';
import ArrowDownIcon from '@atlaskit/icon/core/arrow-down';
import ArrowUpIcon from '@atlaskit/icon/core/arrow-up';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import ChevronLeftIcon from '@atlaskit/icon/core/chevron-left';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import CrossIcon from '@atlaskit/icon/core/cross';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { TaskPanel } from './tasks/TaskPanel';
import { useSession } from '../session/SessionProvider';
import { Loading } from '../components/common';
import { PriorityIcon } from '../components/PriorityIcon';
import { toast } from '../components/Toast';
import { labels } from '../labels';
import { api } from '../lib/api';
import { formatDate, timeAgo } from '../lib/leads';
import { dayKey as dayParam } from '../lib/calendar';
import { workHref, workKey, type BoardData } from '../lib/taskboard';

const h = labels.home;

export type WidgetKey = 'meetings' | 'tasks' | 'attention' | 'recent' | 'metrics' | 'charts' | 'pipeline' | 'team' | 'newLeads';
export const DEFAULT_LAYOUT: Array<{ key: WidgetKey; on: boolean }> = [
  { key: 'attention', on: true },
  { key: 'meetings', on: true },
  { key: 'tasks', on: true },
  { key: 'metrics', on: true },
  { key: 'recent', on: true },
  { key: 'charts', on: true },
  { key: 'pipeline', on: true },
  { key: 'team', on: true },
  { key: 'newLeads', on: true },
];
const LAYOUT_KEY = 'archcrm.home.layout';
export function loadLayout() {
  try {
    const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? 'null') as Array<{ key: WidgetKey; on: boolean }> | null;
    if (!saved) return DEFAULT_LAYOUT;
    // New widgets added after the layout was saved go at the end, switched on.
    return [...saved.filter((w) => DEFAULT_LAYOUT.some((d) => d.key === w.key)), ...DEFAULT_LAYOUT.filter((d) => !saved.some((w) => w.key === d.key))];
  } catch {
    return DEFAULT_LAYOUT;
  }
}
export const saveLayoutTo = (l: Array<{ key: WidgetKey; on: boolean }>) => localStorage.setItem(LAYOUT_KEY, JSON.stringify(l));

const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });
const weekdayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const dayKey = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** One card shape for every homepage widget: "Title • count", actions at the right (HubSpot). */
export function HomeWidget({ title, count, actions, children }: { title: string; count?: number; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel hw">
      <div className="panel-head">
        <h2 className="panel-title">
          {title}
          {count !== undefined && <span className="hw-count">{` • ${count}`}</span>}
        </h2>
        {actions && <span className="hw-actions">{actions}</span>}
      </div>
      {children}
    </section>
  );
}

interface CalItem {
  kind: string;
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  client?: string | null;
  location: string | null;
  workKind?: 'snag' | 'rfi' | 'claim';
  projectId?: string;
}
const useDay = (day: Date, kinds: string) =>
  useQuery({
    queryKey: ['calendar', 'home', kinds, day.toDateString()],
    queryFn: () => {
      const from = dayKey(day);
      const to = new Date(from.getTime() + 86_400_000);
      return api<{ items: CalItem[] }>(`/api/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&kinds=${kinds}`);
    },
  });

/** Meetings and site visits for a day, with ‹ › to move between days and + to book one (same data as the calendar). */
export function MeetingsWidget() {
  const navigate = useNavigate();
  const [day, setDay] = useState(() => dayKey(new Date()));
  const q = useDay(day, 'event,visit');
  const items = (q.data?.items ?? []).sort((a, b) => a.start.localeCompare(b.start));
  // The clock moves once a minute so "Starting soon" appears and goes on time.
  const [now, setNow] = useState(() => new Date().getTime());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date().getTime()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const soon = (x: CalItem) => {
    const mins = (new Date(x.start).getTime() - now) / 60_000;
    return mins > 0 && mins <= 30;
  };
  const shift = (n: number) => setDay(new Date(day.getTime() + n * 86_400_000));
  return (
    <HomeWidget
      title={h.w.meetings}
      count={items.length}
      actions={
        <>
          {dayKey(new Date()).getTime() !== day.getTime() && (
            <Button appearance="subtle" spacing="compact" onClick={() => setDay(dayKey(new Date()))}>{h.today}</Button>
          )}
          <IconButton appearance="subtle" spacing="compact" icon={ChevronLeftIcon} label={h.prevDay} onClick={() => shift(-1)} />
          <span className="hw-day">{dayKey(new Date()).getTime() === day.getTime() ? h.todayDate(formatDate(day)) : weekdayFmt.format(day)}</span>
          <IconButton appearance="subtle" spacing="compact" icon={ChevronRightIcon} label={h.nextDay} onClick={() => shift(1)} />
          <IconButton appearance="subtle" spacing="compact" icon={AddIcon} label={h.newMeeting} onClick={() => navigate(`/app/calendar?new=1&newDay=${dayParam(day)}`)} />
        </>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : items.length === 0 ? (
        <p className="muted">{h.noMeetings}</p>
      ) : (
        <ul className="hw-list">
          {items.map((x) => (
            <li key={`${x.kind}-${x.id}-${x.start}`}>
              <Link to={x.kind === 'visit' ? `/app/site-visits/${x.id}` : `/app/calendar?event=${x.id}`} className="hw-row">
                <span className="hw-time">{x.allDay ? h.allDay : timeFmt.format(new Date(x.start))}</span>
                <span className="hw-main">
                  <span className="cell-main">{x.title}</span>
                  {(x.client || x.location) && <span className="cell-sub">{[x.client && !x.title.includes(x.client) ? x.client : null, x.location].filter(Boolean).join(' · ')}</span>}
                </span>
                {soon(x) && <span className="loz loz-inprogress">{h.startingSoon}</span>}
                {x.kind === 'visit' && <span className="loz loz-success">{h.kind.visit}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </HomeWidget>
  );
}

/** My open (or completed) work: tasks, snags and RFIs, completed in place, + to add (the same list as My work). */
export function TasksWidget() {
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const openTask = params.get('task');
  const setTask = (id: string | null) =>
    setParams((p) => {
      if (id) p.set('task', id);
      else p.delete('task');
      return p;
    });
  const queryClient = useQueryClient();
  const [show, setShow] = useState<'open' | 'done'>('open');
  const q = useQuery({ queryKey: ['task-board', 'home'], queryFn: () => api<BoardData>('/api/task-board?scope=mine&doneDays=7') });
  const all = q.data?.tasks ?? [];
  const list = all
    .filter((x) => (show === 'open' ? x.status !== 'done' : x.status === 'done'))
    .sort((a, b) => (a.dueAt ?? '9999').localeCompare(b.dueAt ?? '9999'))
    .slice(0, 8);
  const complete = async (id: string) => {
    await api(`/api/tasks/${id}`, { method: 'PATCH', quiet: true, json: { status: 'done' } });
    toast(h.taskDone);
    await queryClient.invalidateQueries({ queryKey: ['task-board'] });
  };
  return (
    <HomeWidget
      title={h.w.tasks}
      count={all.filter((x) => x.status !== 'done').length}
      actions={
        <>
          <span className="seg" role="group" aria-label={h.w.tasks}>
            {(['open', 'done'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={show === k} className={show === k ? 'is-on' : undefined} onClick={() => setShow(k)}>
                {h.taskTabs[k]}
              </button>
            ))}
          </span>
          <IconButton appearance="subtle" spacing="compact" icon={AddIcon} label={h.newTask} onClick={() => setTask('new')} />
        </>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : list.length === 0 ? (
        <p className="muted">{show === 'open' ? h.noTasks : h.noDone}</p>
      ) : (
        <ul className="hw-list">
          {list.map((x) => {
            const late = x.dueAt && x.status !== 'done' && new Date(x.dueAt) < new Date();
            const href = workHref(x) ?? `?task=${x.id}`;
            return (
              <li key={x.id} className="hw-row">
                {(x.kind ?? 'task') === 'task' && x.status !== 'done' ? (
                  <IconButton appearance="subtle" spacing="compact" icon={CheckCircleIcon} label={h.complete(x.title)} onClick={() => void complete(x.id)} />
                ) : (
                  <span className="hw-key">{workKey(x)}</span>
                )}
                <Link to={href} className="hw-main">
                  <span className={x.status === 'done' ? 'cell-main is-done' : 'cell-main'}>{x.title}</span>
                  <span className="cell-sub">{x.projectName ?? x.dealName ?? x.leadName ?? workKey(x)}</span>
                </Link>
                <PriorityIcon priority={x.priority} label={labels.tasks.priorities[x.priority] ?? x.priority} />
                {x.dueAt && <span className={late ? 'hw-due is-late' : 'hw-due'}>{formatDate(x.dueAt)}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {/* HubSpot and Jira open a task over the page you are on, so closing it brings you back to Home. */}
      {openTask && q.data && (
        <TaskPanel
          taskId={openTask === 'new' ? null : openTask}
          board={q.data}
          defaults={{ assignedTo: user?.id ?? null, projectId: null }}
          onClose={() => {
            setTask(null);
            void queryClient.invalidateQueries({ queryKey: ['task-board'] });
          }}
          onCreated={(id) => setTask(id)}
        />
      )}
    </HomeWidget>
  );
}

interface HomeLists {
  attention: Array<{ kind: 'follow_up' | 'task' | 'quote' | 'invoice' | 'reply'; id: string; title: string; sub: string | null; href: string; at: string | null }>;
  recent: Array<{ kind: 'lead' | 'deal' | 'contact' | 'task'; id: string; title: string; status: string | null; at: string; href: string }>;
}
const useHomeLists = () => useQuery({ queryKey: ['dashboard', 'home'], queryFn: () => api<HomeLists>('/api/dashboard/home'), refetchInterval: 120_000 });
const DISMISS_KEY = 'archcrm.home.dismissed';

/** "Needs your attention": each item with its action (Call, Open, Follow up, Record payment) and × to dismiss it for now. */
export function AttentionWidget() {
  const q = useHomeLists();
  const [dismissed, setDismissed] = useState<string[]>(() => JSON.parse(sessionStorage.getItem(DISMISS_KEY) ?? '[]') as string[]);
  const list = (q.data?.attention ?? []).filter((x) => !dismissed.includes(`${x.kind}:${x.id}`));
  const dismiss = (k: string) => {
    const next = [...dismissed, k];
    setDismissed(next);
    sessionStorage.setItem(DISMISS_KEY, JSON.stringify(next));
  };
  return (
    <HomeWidget title={h.w.attention} actions={list.length > 0 ? <span className="hw-pill">{list.length}</span> : undefined}>
      {q.isPending ? (
        <Loading />
      ) : list.length === 0 ? (
        <p className="muted">{h.allClear}</p>
      ) : (
        <ul className="hw-list">
          {list.map((x) => (
            <li key={`${x.kind}-${x.id}`} className="hw-row">
              <span className={`twork-kind k-${x.kind === 'invoice' || x.kind === 'follow_up' ? 'snag' : x.kind === 'reply' ? 'reply' : 'rfi'}`}>{h.attentionKinds[x.kind]}</span>
              <span className="hw-main">
                <span className="cell-main">{x.title}</span>
                <span className="cell-sub">{[x.sub, x.at ? h.since(timeAgo(x.at)) : null].filter(Boolean).join(' · ')}</span>
              </span>
              <Link to={x.href} className="hw-action">{h.attentionAction[x.kind]}</Link>
              <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={h.dismiss} onClick={() => dismiss(`${x.kind}:${x.id}`)} />
            </li>
          ))}
        </ul>
      )}
    </HomeWidget>
  );
}

/** Records I worked on lately, newest first: type, name, and "You worked on this … ago". */
export function RecentWidget() {
  const q = useHomeLists();
  const list = q.data?.recent ?? [];
  return (
    <HomeWidget title={h.w.recent}>
      {q.isPending ? (
        <Loading />
      ) : list.length === 0 ? (
        <p className="muted">{h.noRecent}</p>
      ) : (
        <ul className="hw-cards">
          {list.map((x) => (
            <li key={`${x.kind}-${x.id}`}>
              <Link to={x.href} className="hw-card">
                <span className="cell-sub">{h.recentKinds[x.kind]}</span>
                <span className="cell-main">{x.title}</span>
                <span className="cell-sub">{h.youWorked(timeAgo(x.at))}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </HomeWidget>
  );
}

/** "Your day at a glance": plain counts first (Overview), then today's meetings or tasks (HubSpot's side panel). */
export function DayPanel() {
  const [tab, setTab] = useState<'overview' | 'meetings' | 'tasks'>('overview');
  const today = dayKey(new Date());
  const meetings = useDay(today, 'event,visit');
  const work = useQuery({ queryKey: ['task-board', 'home'], queryFn: () => api<BoardData>('/api/task-board?scope=mine&doneDays=7') });
  const lists = useHomeLists();
  const due = (work.data?.tasks ?? []).filter((x) => x.status !== 'done' && x.dueAt && new Date(x.dueAt) < new Date(today.getTime() + 86_400_000));
  return (
    <aside className="day-panel" aria-label={h.dayTitle}>
      <h2>{h.dayTitle}</h2>
      <div className="seg" role="tablist" aria-label={h.dayTitle}>
        {(['overview', 'meetings', 'tasks'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : undefined} onClick={() => setTab(k)}>
            {h.dayTabs[k]}
          </button>
        ))}
      </div>
      {tab === 'overview' && (
        <dl className="day-counts">
          <div>
            <dt>{h.dayTabs.meetings}</dt>
            <dd>{meetings.data?.items.length ?? '—'}</dd>
          </div>
          <div>
            <dt>{h.dueToday}</dt>
            <dd>{work.data ? due.length : '—'}</dd>
          </div>
          <div>
            <dt>{h.w.attention}</dt>
            <dd>{lists.data?.attention.length ?? '—'}</dd>
          </div>
        </dl>
      )}
      {tab === 'meetings' && (
        <ul className="hw-list">
          {(meetings.data?.items ?? []).map((x) => (
            <li key={`${x.kind}-${x.id}-${x.start}`}>
              <Link to={x.kind === 'visit' ? `/app/site-visits/${x.id}` : `/app/calendar?event=${x.id}`} className="hw-row">
                <span className="hw-time">{x.allDay ? h.allDay : timeFmt.format(new Date(x.start))}</span>
                <span className="cell-main">{x.title}</span>
              </Link>
            </li>
          ))}
          {meetings.data && meetings.data.items.length === 0 && <li className="muted">{h.noMeetings}</li>}
        </ul>
      )}
      {tab === 'tasks' && (
        <ul className="hw-list">
          {due.map((x) => (
            <li key={x.id}>
              <Link to={workHref(x) ?? `?task=${x.id}`} className="hw-row">
                <span className={x.dueAt && new Date(x.dueAt) < today ? 'hw-time is-late' : 'hw-time'}>{x.dueAt ? formatDate(x.dueAt) : ''}</span>
                <span className="cell-main">{x.title}</span>
              </Link>
            </li>
          ))}
          {work.data && due.length === 0 && <li className="muted">{h.noTasks}</li>}
        </ul>
      )}
    </aside>
  );
}

/** Customize Home: which widgets show and in what order, with Cancel and Save (HubSpot's Customize layout). */
export function CustomiseHome({ layout, onSave, onClose }: { layout: Array<{ key: WidgetKey; on: boolean }>; onSave: (l: Array<{ key: WidgetKey; on: boolean }>) => void; onClose: () => void }) {
  const [list, setList] = useState(layout);
  const move = (i: number, by: number) =>
    setList((l) => {
      const n = [...l];
      const [x] = n.splice(i, 1);
      n.splice(i + by, 0, x!);
      return n;
    });
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{h.customise}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <p className="muted">{h.customiseIntro}</p>
        <ol className="home-layout">
          {list.map((w, i) => (
            <li key={w.key}>
              <Checkbox label={h.w[w.key]} isChecked={w.on} onChange={(e) => setList((l) => l.map((x) => (x.key === w.key ? { ...x, on: e.currentTarget.checked } : x)))} />
              <span className="spacer" />
              <IconButton appearance="subtle" spacing="compact" icon={ArrowUpIcon} label={h.moveUp(h.w[w.key])} isDisabled={i === 0} onClick={() => move(i, -1)} />
              <IconButton appearance="subtle" spacing="compact" icon={ArrowDownIcon} label={h.moveDown(h.w[w.key])} isDisabled={i === list.length - 1} onClick={() => move(i, 1)} />
            </li>
          ))}
        </ol>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={() => setList(DEFAULT_LAYOUT)}>{h.resetLayout}</Button>
        <span className="spacer" />
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" onClick={() => onSave(list)}>{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
