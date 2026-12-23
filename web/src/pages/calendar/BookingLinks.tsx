import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import Lozenge from '../../components/Lozenge';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, useConfirm } from '../../components/common';
import { CreatePanel } from '../../components/CreatePanel';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { PersonField } from '../../components/People';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.booking;

interface BookingLink {
  id: string;
  token: string;
  name: string;
  kind: 'meeting' | 'site_visit';
  hostId: string;
  hostName: string | null;
  durationMinutes: number;
  bufferMinutes: number;
  days: number[];
  startTime: string;
  endTime: string;
  noticeHours: number;
  daysAhead: number;
  location: string | null;
  intro: string | null;
  enabled: boolean;
  bookings: number;
}

const blank = (hostId: string): Omit<BookingLink, 'id' | 'token' | 'hostName' | 'bookings'> => ({ name: '', kind: 'meeting', hostId, durationMinutes: 60, bufferMinutes: 15, days: [1, 2, 3, 4, 5, 6], startTime: '10:00', endTime: '18:00', noticeHours: 4, daysAhead: 14, location: '', intro: '', enabled: true });

/** Calendar > Booking links (Calendly, HubSpot meetings): list, copy, edit. */
export function BookingLinksPanel({ onClose }: { onClose: () => void }) {
  const { user, can } = useSession();
  const q = useQuery({ queryKey: ['booking-pages'], queryFn: () => api<{ pages: BookingLink[] }>('/api/booking-pages') });
  const [editing, setEditing] = useState<(Omit<BookingLink, 'id' | 'token' | 'hostName' | 'bookings'> & { id?: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [askConfirm, confirmDialog] = useConfirm();
  const link = (token: string) => `${window.location.origin}/book/${token}`;
  const save = async () => {
    if (!editing) return;
    setBusy(true);
    setError(null);
    try {
      const { id, ...json } = editing;
      await api(id ? `/api/booking-pages/${id}` : '/api/booking-pages', { method: id ? 'PUT' : 'POST', json: { ...json, location: json.location || null, intro: json.intro || null } });
      toast(t.saved(editing.name), { kind: 'success' });
      setEditing(null);
      await q.refetch();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const num = (v: string) => Number(v.replace(/\D/g, '')) || 0;
  return (
    <CreatePanel title={editing ? (editing.id ? t.editTitle(editing.name) : t.create) : t.manageTitle} onClose={onClose}>
      {() =>
        editing ? (
          <form
            className="stack create-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <ErrorNotice error={error} />
            <TextField id="bl-name" label={t.name} hint={t.namePlaceholder} value={editing.name} onChange={(name) => setEditing({ ...editing, name })} />
            <SelectField id="bl-kind" label={t.kind} options={Object.entries(t.kinds).map(([key, label]) => ({ key, label }))} value={editing.kind} onChange={(kind) => setEditing({ ...editing, kind: (kind as BookingLink['kind']) ?? 'meeting' })} />
            {can('settings.workspace') && <PersonField id="bl-host" label={t.host} value={editing.hostId} onChange={(hostId) => setEditing({ ...editing, hostId: hostId ?? editing.hostId })} />}
            <div className="form-grid">
              <TextField id="bl-duration" label={t.duration} inputMode="numeric" value={String(editing.durationMinutes)} onChange={(v) => setEditing({ ...editing, durationMinutes: num(v) })} />
              <TextField id="bl-buffer" label={t.buffer} inputMode="numeric" value={String(editing.bufferMinutes)} onChange={(v) => setEditing({ ...editing, bufferMinutes: num(v) })} />
            </div>
            <fieldset className="fieldset">
              <legend>{t.days}</legend>
              <div className="quick-actions">
                {t.dayNames.map((d, i) => (
                  <Checkbox key={d} label={d} isChecked={editing.days.includes(i)} onChange={(e) => setEditing({ ...editing, days: e.currentTarget.checked ? [...editing.days, i].sort() : editing.days.filter((x) => x !== i) })} />
                ))}
              </div>
            </fieldset>
            <div className="form-grid">
              <TextField id="bl-from" label={t.from} type="time" value={editing.startTime} onChange={(startTime) => setEditing({ ...editing, startTime })} />
              <TextField id="bl-to" label={t.to} type="time" value={editing.endTime} onChange={(endTime) => setEditing({ ...editing, endTime })} />
              <TextField id="bl-notice" label={t.notice} inputMode="numeric" value={String(editing.noticeHours)} onChange={(v) => setEditing({ ...editing, noticeHours: num(v) })} />
              <TextField id="bl-ahead" label={t.ahead} inputMode="numeric" value={String(editing.daysAhead)} onChange={(v) => setEditing({ ...editing, daysAhead: num(v) })} />
            </div>
            {editing.kind === 'meeting' && <TextField id="bl-location" label={t.location} hint={t.locationHint} value={editing.location ?? ''} onChange={(location) => setEditing({ ...editing, location })} />}
            <TextAreaField id="bl-intro" label={t.intro} rows={2} value={editing.intro ?? ''} onChange={(intro) => setEditing({ ...editing, intro })} />
            <Checkbox label={t.on} isChecked={editing.enabled} onChange={(e) => setEditing({ ...editing, enabled: e.currentTarget.checked })} />
            <div className="create-foot">
              <Button appearance="subtle" onClick={() => setEditing(null)}>
                {labels.common.cancel}
              </Button>
              <Button appearance="primary" type="submit" isLoading={busy} isDisabled={!editing.name.trim() || !editing.days.length}>
                {t.save}
              </Button>
            </div>
          </form>
        ) : (
          <div className="stack">
            {confirmDialog}
            <ErrorNotice error={q.error ?? error} />
            {q.data?.pages.length === 0 && <p className="muted">{t.none}</p>}
            <ul className="site-list">
              {(q.data?.pages ?? []).map((p) => (
                <li key={p.id} className="site-list-item">
                  <span className="site-list-head">
                    <strong>{p.name}</strong>
                    {!p.enabled && <Lozenge>{t.off}</Lozenge>}
                  </span>
                  <span className="muted">{[t.kinds[p.kind], p.hostName, t.minutes(p.durationMinutes), p.bookings ? t.count(p.bookings) : null].filter(Boolean).join(' · ')}</span>
                  <span className="quick-actions">
                    <Button
                      spacing="compact"
                      isDisabled={!p.enabled}
                      onClick={async () => {
                        await navigator.clipboard.writeText(link(p.token));
                        setCopied(p.id);
                      }}
                    >
                      {copied === p.id ? t.copied : t.copy}
                    </Button>
                    {p.enabled && (
                      <a className="lk" href={link(p.token)} target="_blank" rel="noreferrer">
                        {t.view}
                      </a>
                    )}
                    <Button spacing="compact" onClick={() => setEditing({ ...p, location: p.location ?? '', intro: p.intro ?? '' })}>
                      {labels.common.edit}
                    </Button>
                    <Button
                      spacing="compact"
                      appearance="subtle"
                      onClick={async () => {
                        if (!(await askConfirm({ title: t.askRemove(p.name), body: t.askRemoveBody, action: t.remove, danger: true }))) return;
                        await api(`/api/booking-pages/${p.id}`, { method: 'DELETE' });
                        await q.refetch();
                      }}
                    >
                      {t.remove}
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
            <span>
              <Button appearance="primary" onClick={() => setEditing(blank(user?.id ?? ''))}>
                {t.create}
              </Button>
            </span>
          </div>
        )
      }
    </CreatePanel>
  );
}
