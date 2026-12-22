import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import Popup from '@atlaskit/popup';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Initials } from '../components/Initials';
import { labels } from '../labels';
import { api } from '../lib/api';
import { useSession } from '../session/SessionProvider';
import Button, { IconButton } from '../ui/Button';
import { CheckMarkIcon, ClockIcon, CommentIcon, CrossIcon, NotificationIcon, RupeeIcon, ShowMoreHorizontalIcon } from '../ui/icons';

const t = labels.notify;
const SEEN_KEY = 'archcrm.notifications.seen';

interface Item {
  id: string;
  kind: string;
  action: string;
  recordType: string;
  recordLabel: string;
  link: string;
  snippet: string | null;
  readAt: string | null;
  createdAt: string;
  actorName: string | null;
  fromClient: boolean;
  step: { kind: 'accepted' | 'declined' | 'question' | 'drawing_ok' | 'drawing_changes'; quotationId: string | null; leadId: string | null } | null;
}

/** What a notice with nobody behind it is about, at a glance. */
const picture = (n: Item) =>
  n.kind === 'accepted' ? { Icon: CheckMarkIcon, cls: 'ic ic-done' }
    : n.kind === 'rejected' && n.recordType === 'document' ? { Icon: CommentIcon, cls: 'ic ic-due' }
    : n.kind === 'rejected' ? { Icon: CrossIcon, cls: 'ic ic-late' }
      : n.kind === 'payment' ? { Icon: RupeeIcon, cls: 'ic ic-done' }
        : ['comment', 'mention', 'whatsapp', 'social'].includes(n.kind) ? { Icon: CommentIcon, cls: 'ic' }
          : n.kind === 'due' || n.kind === 'due_digest' ? { Icon: ClockIcon, cls: 'ic ic-due' }
            : { Icon: NotificationIcon, cls: 'ic' };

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

/** The record is named under the sentence only where the sentence does not already name it. */
const namedIn = (n: Item) => n.recordLabel.split(/\s+/).some((word) => word.length > 3 && !/^[A-Z]+-\d+$/.test(word) && n.action.includes(word));

/**
 * The bell: one list of what happened, what clients did first, each with the person, a sentence that says what they did
 * and to whom, and the next step beside a client's answer while it is still to be done.
 */
export function NotificationsMenu() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [seen, setSeen] = useState(() => localStorage.getItem(SEEN_KEY) ?? '');
  const list = useQuery({
    queryKey: ['notifications', unreadOnly, seen],
    queryFn: () => api<{ notifications: Item[]; unread: { total: number; fresh: number } }>(`/api/notifications?unread=${unreadOnly ? 'true' : ''}${seen ? `&since=${encodeURIComponent(seen)}` : ''}`),
    refetchInterval: 30_000,
  });
  const fresh = list.data?.unread.fresh ?? 0;
  const items = list.data?.notifications ?? [];

  const mark = async (body: Record<string, unknown>) => {
    await api('/api/notifications/read', { method: 'POST', json: body });
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard', 'home'] });
  };
  const go = (n: Item, to: string) => {
    setOpen(false);
    if (!n.readAt) void mark({ ids: [n.id] });
    navigate(to);
  };
  const stepOf = (n: Item): [string, string] | null => {
    const s = n.step;
    if (!s) return null;
    if (s.kind === 'accepted' && (can('projects.create') || can('deals.edit'))) return [can('projects.create') ? labels.home.u.start : labels.home.u.book, `/app?start=${s.quotationId}`];
    if (s.kind === 'declined' && s.leadId) return [labels.home.t.call, `/app/leads/${s.leadId}?log=call`];
    if (s.kind === 'question') return [labels.home.t.reply, s.leadId ? `/app/leads/${s.leadId}` : n.link];
    if (s.kind === 'drawing_changes') return [labels.home.u.upload, n.link];
    return null;
  };

  // What clients did and is still unread comes first; then everything by day.
  const clients = items.filter((n) => n.fromClient && !n.readAt).sort((a, b) => Number(b.kind === 'accepted') - Number(a.kind === 'accepted'));
  const groups: Array<[string, Item[]]> = clients.length ? [[t.fromClients, clients]] : [];
  for (const n of items.filter((x) => !clients.includes(x))) {
    const g = group(n.createdAt);
    const last = groups[groups.length - 1];
    if (last && last[0] === g) last[1].push(n);
    else groups.push([g, [n]]);
  }

  const row = (n: Item) => {
    const { Icon, cls } = picture(n);
    const step = stepOf(n);
    return (
      <div key={n.id} className={n.readAt ? 'ntf-item' : 'ntf-item is-unread'} role="button" tabIndex={0} onClick={() => go(n, n.link)} onKeyDown={(e) => e.key === 'Enter' && go(n, n.link)}>
        {n.actorName ? (
          <Initials name={n.actorName} title={false} />
        ) : (
          <span className={cls} aria-hidden="true">
            <Icon label="" color="currentColor" />
          </span>
        )}
        <span className="ntf-main">
          <span className="ntf-text">
            {n.actorName && <strong>{n.actorName} </strong>}
            {n.action}
          </span>
          {n.snippet && <span className="ntf-snippet">{n.snippet}</span>}
          <span className="ntf-meta">{[namedIn(n) ? null : n.recordLabel, ago(n.createdAt)].filter(Boolean).join(' · ')}</span>
          {step && (
            <span className="ntf-step">
              <Button spacing="compact" appearance={n.step!.kind === 'accepted' ? 'primary' : 'default'} onClick={(e) => { e.stopPropagation(); go(n, step[1]); }}>{step[0]}</Button>
            </span>
          )}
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
  };

  return (
    <Popup
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-end"
      content={() => (
        <div className="ntf" role="dialog" aria-label={t.title}>
          <div className="ntf-head">
            <h2 className="ntf-title">{t.title}</h2>
            <DropdownMenu<HTMLButtonElement>
              placement="bottom-end"
              shouldRenderToParent
              trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} appearance="subtle" spacing="compact" icon={ShowMoreHorizontalIcon} label={t.more} />}
            >
              <DropdownItemGroup>
                <DropdownItem onClick={() => void mark({ all: true })}>{t.markAll}</DropdownItem>
                <DropdownItem onClick={() => setUnreadOnly(!unreadOnly)}>{unreadOnly ? t.showAll : t.onlyUnread}</DropdownItem>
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
          <div className="ntf-body">
            {list.isPending ? (
              <div className="skeleton ntf-loading" aria-label={labels.common.loading}>
                <span className="skeleton-line" />
                <span className="skeleton-line" />
                <span className="skeleton-line" />
              </div>
            ) : items.length === 0 ? (
              <p className="ntf-empty">{unreadOnly ? t.emptyUnreadTitle : t.emptyTitle}</p>
            ) : (
              groups.map(([g, list2]) => (
                <section key={g} className="ntf-group">
                  <h3 className="ntf-group-title">{g}</h3>
                  {list2.map(row)}
                </section>
              ))
            )}
          </div>
        </div>
      )}
      trigger={(props) => (
        <button {...props} type="button" className="top-icon-btn" aria-label={fresh ? `${t.title}: ${t.newCount(fresh)}` : t.title} title={t.title} aria-expanded={open} onClick={() => {
            if (!open) {
              const at = new Date().toISOString();
              localStorage.setItem(SEEN_KEY, at);
              setSeen(at);
            }
            setOpen(!open);
          }}>
          <NotificationIcon label="" />
          {fresh > 0 && <span className="top-badge">{fresh > 9 ? '9+' : fresh}</span>}
        </button>
      )}
    />
  );
}
