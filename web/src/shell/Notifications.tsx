import { Tabs } from '../ui/Tabs';
import { IconButton } from '../ui/Button';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import { BoardIcon } from '../ui/icons';
import { CalendarIcon } from '../ui/icons';
import { ClockIcon } from '../ui/icons';
import { FileIcon } from '../ui/icons';
import { LocationIcon } from '../ui/icons';
import { NotificationIcon } from '../ui/icons';
import { OfficeBuildingIcon } from '../ui/icons';
import { PersonAddIcon } from '../ui/icons';
import { ShowMoreHorizontalIcon } from '../ui/icons';
import { TaskIcon } from '../ui/icons';
import Popup from '@atlaskit/popup';
import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Initials } from '../components/Initials';
import { api } from '../lib/api';
import { labels } from '../labels';
import { useSession } from '../session/SessionProvider';

const t = labels.notify;
const SEEN_KEY = 'archcrm.notifications.seen';

interface Item {
  id: string;
  kind: string;
  channel: 'direct' | 'watching';
  action: string;
  recordType: string;
  recordLabel: string;
  link: string;
  snippet: string | null;
  readAt: string | null;
  createdAt: string;
  actorName: string | null;
}

const typeIcon: Record<string, typeof TaskIcon> = { task: TaskIcon, lead: PersonAddIcon, deal: BoardIcon, quotation: FileIcon, invoice: FileIcon, project: OfficeBuildingIcon, visit: LocationIcon, document: FileIcon, event: CalendarIcon };
const rel = new Intl.RelativeTimeFormat('en-IN', { numeric: 'auto' });
function ago(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(s);
  if (abs < 60) return t.justNow;
  if (abs < 3600) return rel.format(Math.round(s / 60), 'minute');
  if (abs < 86_400) return rel.format(Math.round(s / 3600), 'hour');
  if (abs < 7 * 86_400) return rel.format(Math.round(s / 86_400), 'day');
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(iso));
}
function group(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (d.getTime() >= start) return t.today;
  if (d.getTime() >= start - 86_400_000) return t.yesterday;
  return t.earlier;
}

/**
 * The bell, modelled on Jira's notifications panel: Direct and Watching tabs with unread counts, "Only show unread",
 * mark all as read, items grouped by day with the person, what they did and the record, a quote, the time and an
 * unread dot that can be toggled; clicking an item opens the record. Items needing attention (overdue tasks and
 * follow-ups) show at the top.
 */
/** What the app says about a record with nobody doing it reads record first: "Ply 18 mm is running low". */
const aboutRecord = /^(is |has |needs |acknowledged |chosen |opened |paid |approved |declined |replied |booked )/;

export function NotificationsMenu() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'direct' | 'watching'>('direct');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [seen, setSeen] = useState(() => localStorage.getItem(SEEN_KEY) ?? '');
  const list = useQuery({
    queryKey: ['notifications', tab, unreadOnly, seen],
    queryFn: () => api<{ notifications: Item[]; unread: { direct: number; watching: number; total: number; fresh: number } }>(`/api/notifications?channel=${tab}&unread=${unreadOnly ? 'true' : ''}${seen ? `&since=${encodeURIComponent(seen)}` : ''}`),
    refetchInterval: 30_000,
  });
  const due = useQuery({
    queryKey: ['notifications', 'due'],
    queryFn: () => api<{ tasks: { overdue: number; today: number }; followUps: { overdue: number; today: number }; visitsToday: number }>('/api/dashboard/attention'),
    refetchInterval: 120_000,
  });
  const unread = list.data?.unread ?? { direct: 0, watching: 0, total: 0, fresh: 0 };
  const items = list.data?.notifications ?? [];
  const d = due.data;
  const attention: Array<[string, string, number]> = d
    ? ([
        [t.dueTasks(d.tasks.overdue), '/app/tasks?due=overdue&scope=mine', d.tasks.overdue],
        [t.dueToday(d.tasks.today), '/app/tasks?due=today&scope=mine', d.tasks.today],
        [t.followUps(d.followUps.overdue + d.followUps.today), '/app/leads?followUp=overdue', can('leads.view') ? d.followUps.overdue + d.followUps.today : 0],
        [t.visitsToday(d.visitsToday), '/app/site-visits?range=today', can('site_visits.view') ? d.visitsToday : 0],
      ] as Array<[string, string, number]>).filter(([, , n]) => n > 0)
    : [];

  const mark = async (body: Record<string, unknown>) => {
    await api('/api/notifications/read', { method: 'POST', json: body });
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
  const openItem = (n: Item) => {
    setOpen(false);
    if (!n.readAt) void mark({ ids: [n.id] });
    navigate(n.link);
  };

  const groups: Array<[string, Item[]]> = [];
  for (const n of items) {
    const g = group(n.createdAt);
    const last = groups[groups.length - 1];
    if (last && last[0] === g) last[1].push(n);
    else groups.push([g, [n]]);
  }

  return (
    <Popup
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-end"
      content={() => (
        <div className="ntf" role="dialog" aria-label={t.title}>
          <div className="ntf-head">
            <h2 className="ntf-title">{t.title}</h2>
            <label className="ntf-unread">
              <span>{t.onlyUnread}</span>
              <Toggle isChecked={unreadOnly} onChange={() => setUnreadOnly(!unreadOnly)} label={t.onlyUnread} />
            </label>
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" spacing="compact" icon={ShowMoreHorizontalIcon} label={t.more} />}
            >
              <DropdownItemGroup>
                <DropdownItem onClick={() => void mark({ all: true })}>{t.markAll}</DropdownItem>
                <DropdownItem
                  onClick={() => {
                    setOpen(false);
                    navigate('/app/settings/notifications');
                  }}
                >
                  {t.settings}
                </DropdownItem>
              </DropdownItemGroup>
            </DropdownMenu>
          </div>
          <Tabs label={t.title} value={tab} onChange={setTab} tabs={(['direct', 'watching'] as const).map((key) => ({ key, label: key === 'direct' ? t.direct : t.watching, count: unread[key] }))} />
          <div className="ntf-body">
            {tab === 'direct' && attention.length > 0 && (
              <section className="ntf-group">
                <h3 className="ntf-group-title">{t.needsAttention}</h3>
                {attention.map(([text, to]) => (
                  <button
                    key={to}
                    type="button"
                    className="ntf-item is-attention"
                    onClick={() => {
                      setOpen(false);
                      navigate(to);
                    }}
                  >
                    <span className="ntf-icon-tile">
                      <ClockIcon label="" color="currentColor" />
                    </span>
                    <span className="ntf-main">
                      <span className="ntf-text">{text}</span>
                    </span>
                  </button>
                ))}
              </section>
            )}
            {list.isPending ? (
              <div className="skeleton ntf-loading" aria-label={labels.common.loading}>
                <span className="skeleton-line" />
                <span className="skeleton-line" />
                <span className="skeleton-line" />
              </div>
            ) : items.length === 0 ? (
              <div className="ntf-empty">
                <span className="ntf-empty-art" aria-hidden="true">
                  <NotificationIcon label="" color="currentColor" />
                </span>
                <h3>{unreadOnly ? t.emptyUnreadTitle : t.emptyTitle}</h3>
                <p>{tab === 'direct' ? t.emptyDirect : t.emptyWatching}</p>
              </div>
            ) : (
              groups.map(([g, list2]) => (
                <section key={g} className="ntf-group">
                  <h3 className="ntf-group-title">{g}</h3>
                  {list2.map((n) => {
                    const Icon = typeIcon[n.recordType] ?? FileIcon;
                    return (
                      <div key={n.id} className={n.readAt ? 'ntf-item' : 'ntf-item is-unread'} role="button" tabIndex={0} onClick={() => openItem(n)} onKeyDown={(e) => e.key === 'Enter' && openItem(n)}>
                        {n.actorName ? (
                          <Initials name={n.actorName} title={false} />
                        ) : (
                          <span className="ntf-icon-tile is-system">
                            <NotificationIcon label="" color="currentColor" />
                          </span>
                        )}
                        <span className="ntf-main">
                          <span className="ntf-text">
                            {!n.actorName && aboutRecord.test(n.action) ? (
                              <>
                                <strong>{n.recordLabel}</strong> {n.action}
                              </>
                            ) : (
                              <>
                                {n.actorName && <strong>{n.actorName} </strong>}
                                {n.action} <strong>{n.recordLabel}</strong>
                              </>
                            )}
                          </span>
                          {n.snippet && <span className="ntf-snippet">{n.snippet}</span>}
                          <span className="ntf-meta">
                            <Icon label="" size="small" color="currentColor" />
                            {t.types[n.recordType] ?? n.recordType}
                            <span aria-hidden="true">·</span>
                            {ago(n.createdAt)}
                          </span>
                        </span>
                        <button
                          type="button"
                          className="ntf-dot"
                          aria-label={n.readAt ? t.markUnread : t.markRead}
                          title={n.readAt ? t.markUnread : t.markRead}
                          onClick={(e) => {
                            e.stopPropagation();
                            void mark({ ids: [n.id], unread: Boolean(n.readAt) });
                          }}
                        />
                      </div>
                    );
                  })}
                </section>
              ))
            )}
          </div>
        </div>
      )}
      trigger={(props) => (
        <button {...props} type="button" className="top-icon-btn" aria-label={unread.fresh ? `${t.title}: ${t.newCount(unread.fresh)}` : t.title} title={t.title} aria-expanded={open} onClick={() => {
            if (!open) {
              const at = new Date().toISOString();
              localStorage.setItem(SEEN_KEY, at);
              setSeen(at);
            }
            setOpen(!open);
          }}>
          <NotificationIcon label="" />
          {unread.fresh > 0 && <span className="top-badge">{unread.fresh > 9 ? '9+' : unread.fresh}</span>}
        </button>
      )}
    />
  );
}
