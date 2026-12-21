import Button from '@atlaskit/button/new';
import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { labels } from '../../labels';

const n = labels.notifySettings;
type Channel = 'bell' | 'push' | 'email';
interface Settings {
  settings: Record<string, Record<Channel, boolean>>;
  channels: { push: boolean; email: boolean };
  vapidKey: string | null;
}

const fromBase64 = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

/**
 * Which notifications you get and where (HubSpot's notification settings): one row per kind, one column per
 * channel: the bell in ArchCRM, push on this phone or computer, and e-mail.
 */
export function NotificationSettings() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['notification-settings'], queryFn: () => api<Settings>('/api/notifications/settings') });
  const [deviceOn, setDeviceOn] = useState(() => typeof Notification !== 'undefined' && Notification.permission === 'granted');
  if (q.isPending) return <Loading />;
  if (!q.data) return <ErrorNotice error={q.error} />;
  const { settings, channels, vapidKey } = q.data;
  const set = async (key: string, channel: Channel, value: boolean) => {
    const res = await api<Settings>('/api/notifications/settings', { method: 'PUT', json: { [channel === 'bell' ? key : `${key}:${channel}`]: value } });
    queryClient.setQueryData(['notification-settings'], res);
    toast(n.saved);
  };
  const turnOnDevice = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !vapidKey) return toast(n.deviceUnsupported, { kind: 'warning' });
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return toast(n.deviceBlocked, { kind: 'warning' });
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64(vapidKey) }));
    await api('/api/push/subscribe', { method: 'POST', json: sub.toJSON() });
    setDeviceOn(true);
    toast(n.deviceOn, { kind: 'success' });
  };
  const cols: Array<[Channel, string, boolean]> = [
    ['bell', n.colBell, true],
    ['push', n.colPush, channels.push],
    ['email', n.colEmail, channels.email],
  ];
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={n.title} description={n.intro} />
      {channels.push && (
        <section className="rcard nset">
          <div className="nset-device">
            <span className="nset-text">
              <span className="nset-name">{n.deviceTitle}</span>
              <span className="muted">{deviceOn ? n.deviceOnText : n.deviceOffText}</span>
            </span>
            {!deviceOn && <Button appearance="primary" onClick={() => void turnOnDevice()}>{n.deviceButton}</Button>}
          </div>
        </section>
      )}
      <section className="rcard nset">
        <table className="nset-table">
          <thead>
            <tr>
              <th scope="col">{n.colKind}</th>
              {cols.filter(([, , on]) => on).map(([c, label]) => (
                <th key={c} scope="col">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.keys(n.kinds).map((key) => (
              <tr key={key}>
                <th scope="row">
                  <span className="nset-name">{n.kinds[key]!.name}</span>
                  <span className="muted">{n.kinds[key]!.about}</span>
                </th>
                {cols.filter(([, , on]) => on).map(([c, label]) => (
                  <td key={c}>
                    <Toggle label={`${n.kinds[key]!.name}: ${label}`} isChecked={settings[key]?.[c] ?? true} onChange={() => void set(key, c, !(settings[key]?.[c] ?? true))} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!channels.email && <p className="muted">{n.emailOff}</p>}
      </section>
    </>
  );
}
