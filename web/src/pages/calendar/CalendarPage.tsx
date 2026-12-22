import { NotificationIcon } from '../../ui/icons';
import { CrossIcon } from '../../ui/icons';
import Button, { IconButton } from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage from '@atlaskit/section-message';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { API_URL } from '../../config';
import { api } from '../../lib/api';
import { addDays, dayKey, formatShortDay, formatTime, startOfWeek, type CalendarItem } from '../../lib/calendar';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.calendar;

export { CalendarPage } from './CalendarScreen';

type GoogleState = { available: boolean; connected: boolean; email: string | null; lastSyncAt: string | null; lastError: string | null; gmail?: boolean; gmailSyncedAt?: string | null };

/** Two-way Google Calendar sync for the signed-in person (Pipedrive's and HubSpot's "Calendar sync"). */
function GoogleSync({ result }: { result: string | null }) {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ['calendar-google'], queryFn: () => api<GoogleState>('/api/calendar/google') });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const g = state.data;
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="form" aria-label={t.googleTitle}>
      <h3>{t.googleTitle}</h3>
      {result === 'connected' && <SectionMessage appearance="success"><p>{t.googleDone}</p></SectionMessage>}
      {result === 'failed' && <SectionMessage appearance="error"><p>{t.googleFailed}</p></SectionMessage>}
      <ErrorNotice error={state.error ?? error} />
      <p>{t.googleBody}</p>
      {g && !g.available && <p className="muted">{t.googleUnavailable}</p>}
      {g?.connected && (
        <p>
          {t.googleConnected(g.email ?? '')} {g.lastSyncAt ? t.googleLast(new Date(g.lastSyncAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })) : t.googleNever}
        </p>
      )}
      {g?.lastError && <SectionMessage appearance="warning"><p>{g.lastError}</p></SectionMessage>}
      {g?.connected && (
        <p className="muted">
          {g.gmail ? t.gmailActive(g.gmailSyncedAt ? new Date(g.gmailSyncedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : null) : t.gmailIntro}
        </p>
      )}
      {done && <p className="muted">{done}</p>}
      {g?.available && (
        <div className="form-actions">
          {g.connected ? (
            <>
              <Button
                appearance="primary"
                isLoading={busy}
                onClick={() =>
                  run(async () => {
                    const r = await api<{ pushed: number; pulled: { added: number; changed: number; removed: number } | null; emails?: number }>('/api/calendar/google/sync', { method: 'POST', json: {} });
                    setDone([t.googleSynced(r.pulled?.added ?? 0, r.pulled?.changed ?? 0, r.pulled?.removed ?? 0, r.pushed), t.gmailLogged(r.emails ?? 0)].filter(Boolean).join(' '));
                    await queryClient.invalidateQueries({ queryKey: ['calendar'] });
                    await queryClient.invalidateQueries({ queryKey: ['calendar-google'] });
                  })
                }
              >
                {t.googleSyncNow}
              </Button>
              {!g.gmail && (
                <Button
                  isDisabled={busy}
                  onClick={() =>
                    run(async () => {
                      const r = await api<{ url: string }>('/api/calendar/google/connect', { method: 'POST', json: { gmail: true } });
                      window.location.assign(r.url);
                    })
                  }
                >
                  {t.gmailOn}
                </Button>
              )}
              <Button
                appearance="subtle"
                isDisabled={busy}
                onClick={() =>
                  run(async () => {
                    await api('/api/calendar/google', { method: 'DELETE' });
                    setDone(null);
                    await queryClient.invalidateQueries({ queryKey: ['calendar-google'] });
                  })
                }
              >
                {t.googleDisconnect}
              </Button>
            </>
          ) : (
            <Button
              appearance="primary"
              isLoading={busy}
              onClick={() =>
                run(async () => {
                  const r = await api<{ url: string }>('/api/calendar/google/connect', { method: 'POST', json: {} });
                  window.location.assign(r.url);
                })
              }
            >
              {t.googleConnect}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

export function FeedModal({ onClose, result = null }: { onClose: () => void; result?: string | null }) {
  const queryClient = useQueryClient();
  const feed = useQuery({ queryKey: ['calendar-feed'], queryFn: () => api<{ token: string }>('/api/calendar/feed', { method: 'POST', json: {} }) });
  const [copied, setCopied] = useState(false);
  const url = feed.data ? `${API_URL || window.location.origin}/api/public/calendar/${feed.data.token}.ics` : '';
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{t.subscribeTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <GoogleSync result={result} />
        <div className="form">
          <h3>{t.otherCalendars}</h3>
          <ErrorNotice error={feed.error} />
          <p>{t.subscribeBody}</p>
          <Textfield isReadOnly aria-label={t.subscribeTitle} value={url} isCompact />
          <SectionMessage appearance="warning">
            <p>{t.subscribeWarning}</p>
          </SectionMessage>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button
          appearance="subtle"
          onClick={async () => {
            const res = await api<{ token: string }>('/api/calendar/feed', { method: 'POST', json: { rotate: true } });
            queryClient.setQueryData(['calendar-feed'], res);
            setCopied(false);
          }}
        >
          {t.rotate}
        </Button>
        <a className="btn-link" href={`https://calendar.google.com/calendar/u/0/r/settings/addbyurl`} target="_blank" rel="noopener noreferrer">
          {t.openGoogle}
        </a>
        <Button
          appearance="primary"
          isDisabled={!url}
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? t.copiedLink : t.copy}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export function RecordSchedule({ leadId, dealId, contactId, title }: { leadId?: string; dealId?: string; contactId?: string; title?: string }) {
  const navigate = useNavigate();
  const { can } = useSession();
  const from = startOfWeek(new Date());
  const to = addDays(from, 60);
  // A contact's schedule covers meetings where they are a guest and those on their leads and deals.
  const key = leadId ? `leadId=${leadId}` : dealId ? `dealId=${dealId}` : `contactId=${contactId}`;
  const query = useQuery({
    queryKey: ['calendar', 'record', key],
    queryFn: async () => {
      const res = await api<{ items: CalendarItem[] }>(`/api/calendar?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&${key}&kinds=event,visit,task`);
      const now = Date.now();
      // A repeating meeting shows once: its next date, marked as repeating.
      const seen = new Set<string>();
      return res.items.filter((i) => new Date(i.end).getTime() >= now && !seen.has(i.id) && (seen.add(i.id), true));
    },
  });
  const upcoming = query.data ?? [];
  return (
    <div className="stack-sm">
      {upcoming.length ? (
        <ul className="cal-agenda-items">
          {upcoming.map((item) => (
            <li key={item.id}>
              <button type="button" className={`cal-item cal-kind-${item.kind}`} onClick={() => navigate(item.kind === 'visit' ? `/app/site-visits/${item.id}` : item.kind === 'task' ? `/app/tasks?task=${item.id}` : `/app/calendar?date=${dayKey(new Date(item.start))}&day=${dayKey(new Date(item.start))}&event=${item.id}${item.repeats ? `&occ=${encodeURIComponent(item.start)}` : ''}`)}>
                <span className="cal-item-time">{`${formatShortDay(new Date(item.start))}, ${item.allDay ? t.allDay : formatTime(item.start)}`}</span>
                <span className="cal-item-main">
                  <span className="cal-item-title">{item.title}</span>
                  <span className="cal-item-meta">{[t.types[item.type], item.repeats ? t.repeatsLabel : null, item.location].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t.nothing}</p>
      )}
      {can('calendar.create') && (
        <div>
          <Button
            onClick={() =>
              navigate(`/app/calendar?new=1&${key}${title ? `&client=${encodeURIComponent(title)}` : ''}`)
            }
          >
            {t.schedule}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Lets people turn on reminder notifications for this device, or tells them they are blocked. */
export function NotifyBanner() {
  const supported = typeof Notification !== 'undefined';
  const [permission, setPermission] = useState(supported ? Notification.permission : 'denied');
  const [hidden, setHidden] = useState(() => localStorage.getItem('archcrm.notify.hidden') === permission);
  if (!supported || hidden || permission === 'granted') return null;
  const hide = () => {
    localStorage.setItem('archcrm.notify.hidden', permission);
    setHidden(true);
  };
  // A one-line notice with its action and ×, as Google shows its "Enable desktop notifications" bar.
  return (
    <div className="notify-banner" role="status" title={permission === 'denied' ? t.notifyBlocked : t.notifyBody}>
      <NotificationIcon label="" size="small" color="currentColor" />
      <span className="notify-banner-text">{permission === 'denied' ? t.notifyBlockedShort : t.notifyTitle}</span>
      {permission === 'default' && (
        <button type="button" className="notify-banner-action" onClick={async () => setPermission(await Notification.requestPermission())}>
          {t.notifyAllowShort}
        </button>
      )}
      <IconButton appearance="subtle" spacing="compact" icon={CrossIcon} label={t.dismiss} onClick={hide} />
    </div>
  );
}
