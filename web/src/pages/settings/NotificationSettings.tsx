import { useUnsaved } from '../../components/Unsaved';
import { BackToSettings } from './SettingsHome';
import Button from '../../ui/Button';
import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { formatPhone } from '../../lib/leads';
import { TextField } from '../../components/fields';
import { labels } from '../../labels';

const n = labels.notifySettings;
type Channel = 'bell' | 'push' | 'email' | 'whatsapp';
interface Settings {
  settings: Record<string, Record<Channel, boolean>>;
  channels: { push: boolean; email: boolean; whatsapp: boolean };
  whatsapp: { on: boolean; phone: string | null };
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
  const { settings, channels, vapidKey, whatsapp } = q.data;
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
    ['whatsapp', n.colWhatsApp, channels.whatsapp && whatsapp.on],
  ];
  return (
    <>
      <BackToSettings />
      <PageHeader title={n.title} />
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
      {channels.whatsapp && <WhatsAppNotifications key={whatsapp.phone} value={whatsapp} />}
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

/** The person's own WhatsApp number for notifications, a switch and a test. Shown once the firm has turned it on. */
function WhatsAppNotifications({ value }: { value: Settings['whatsapp'] }) {
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState(value.phone ? formatPhone(value.phone) : '');
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const save = (json: object, said: string) =>
    run(async () => {
      queryClient.setQueryData(['notification-settings'], await api<Settings>('/api/notifications/settings', { method: 'PUT', json }));
      setChanging(false);
      toast(said, { kind: 'success' });
    });
  const asking = !value.on || changing;
  const was = value.phone ? formatPhone(value.phone) : '';
  const unsaved = useUnsaved(asking && !busy && phone !== was);
  return (
    <section className="rcard nset">
      <ErrorNotice error={error} />
      <div className="nset-device">
        <span className="nset-text">
          <span className="nset-name">{n.waTitle}</span>
          <span className="muted">{value.on && value.phone ? n.waOn(formatPhone(value.phone)) : n.waOff}</span>
        </span>
        {asking ? (
          <form
            className="nset-phone"
            onSubmit={(e) => {
              e.preventDefault();
              void save({ whatsapp: true, alertPhone: phone }, n.waSaved);
            }}
          >
            <TextField id="nset-phone" type="tel" inputMode="tel" autoComplete="tel" label={n.waPhone} hint={n.waPhoneHint} value={phone} onChange={setPhone} />
            <Button type="submit" appearance="primary" isLoading={busy} isDisabled={!phone.trim()}>
              {value.on ? labels.common.save : n.waTurnOn}
            </Button>
            {value.on && (
              <Button appearance="subtle" onClick={() => void unsaved.leave(() => { setPhone(was); setChanging(false); })}>
                {labels.common.cancel}
              </Button>
            )}
          </form>
        ) : (
          <span className="quick-actions">
            <Button
              isLoading={busy}
              onClick={() =>
                void run(async () => {
                  const r = await api<{ phone: string }>('/api/notifications/whatsapp-test', { method: 'POST' });
                  toast(n.waTestSent(formatPhone(r.phone)), { kind: 'success' });
                })
              }
            >
              {n.waTest}
            </Button>
            <Button onClick={() => setChanging(true)}>{n.waChange}</Button>
            <Button onClick={() => void save({ whatsapp: false }, n.waStopped)}>
              {n.waTurnOff}
            </Button>
          </span>
        )}
      </div>
    </section>
  );
}
