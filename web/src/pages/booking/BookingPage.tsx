import Button from '../../ui/Button';
import SectionMessage from '@atlaskit/section-message';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { ConsentFields } from '../../components/ConsentFields';
import { TextAreaField, TextField } from '../../components/fields';
import { consentAnswers } from '../../lib/consent';
import { API_URL } from '../../config';
import { ApiError } from '../../lib/api';
import { formatPhone } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.booking;

interface Data {
  page: { name: string; kind: 'meeting' | 'site_visit'; durationMinutes: number; location: string | null; intro: string | null; host: string; firm: string; consent: string | null; offers: string | null; phone: string | null };
  days: Array<{ date: string; slots: string[] }>;
}

const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const whenLabel = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** The public booking page (Calendly): days, free times, then name and phone. */
export function BookingPage() {
  const { token = '' } = useParams();
  const url = `${API_URL}/api/public/book/${encodeURIComponent(token)}`;
  const q = useQuery({
    queryKey: ['booking', token],
    queryFn: async () => {
      const res = await fetch(url);
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.message ?? labels.common.errorGeneric);
      return body as Data;
    },
    retry: false,
  });
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [v, setV] = useState({ name: '', phone: '', email: '', address: '', note: '' });
  const [offers, setOffers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [done, setDone] = useState<string | null>(null);
  if (q.isPending) return <div className="booking"><Loading /></div>;
  if (!q.data) return <div className="booking"><ErrorNotice error={q.error} /></div>;
  const { page, days } = q.data;
  const chosenDay = days.find((d) => d.date === (day ?? days[0]?.date));
  return (
    <div className="booking">
      <header className="booking-head">
        <p className="muted">{t.withHost(page.host, page.firm)}</p>
        <h1 className="booking-title">{page.name}</h1>
        <p className="muted">{[t.minutes(page.durationMinutes), page.location].filter(Boolean).join(' · ')}</p>
        {page.intro && <p>{page.intro}</p>}
      </header>
      {done ? (
        <SectionMessage appearance="success" title={t.done}>
          <p>{t.doneBody(whenLabel(done), page.host)}</p>
        </SectionMessage>
      ) : !slot ? (
        <section className="stack" aria-label={t.publicPick}>
          {/* With nothing free there is nothing to pick, so it is not asked. */}
          {days.length > 0 && <h2 className="booking-sub">{t.publicPick}</h2>}
          {!days.length && <p className="muted">{t.publicNone}</p>}
          {!days.length && page.phone && (
            <a className="lk" href={`tel:${page.phone}`}>
              {t.callUs(formatPhone(page.phone))}
            </a>
          )}
          <div className="booking-days" role="tablist">
            {days.map((d) => (
              <button key={d.date} type="button" role="tab" aria-selected={d.date === chosenDay?.date} className={d.date === chosenDay?.date ? 'booking-day is-on' : 'booking-day'} onClick={() => setDay(d.date)}>
                {dayLabel(d.date)}
              </button>
            ))}
          </div>
          <div className="booking-slots">
            {chosenDay?.slots.map((s) => (
              <Button key={s} onClick={() => setSlot(s)}>
                {timeLabel(s)}
              </Button>
            ))}
          </div>
        </section>
      ) : (
        <form
          className="form"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ start: slot, ...v, email: v.email || null, address: v.address || null, note: v.note || null, ...consentAnswers(page, offers) }) });
              const body = await res.json().catch(() => null);
              if (res.status === 409) {
                setSlot(null);
                await q.refetch();
                throw new Error(t.taken);
              }
              if (!res.ok) throw new ApiError(res.status, body?.code ?? 'error', body?.message ?? labels.common.errorGeneric);
              setDone(slot);
            } catch (err) {
              setError(err as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <p>
            <strong>{whenLabel(slot)}</strong>
          </p>
          <ErrorNotice error={error} />
          <TextField id="bk-name" label={t.yourName} value={v.name} onChange={(name) => setV({ ...v, name })} required autoComplete="name" />
          <TextField id="bk-phone" label={t.phone} type="tel" inputMode="tel" value={v.phone} onChange={(phone) => setV({ ...v, phone })} required autoComplete="tel" />
          <TextField id="bk-email" label={t.email} type="email" inputMode="email" value={v.email} onChange={(email) => setV({ ...v, email })} autoComplete="email" />
          {page.kind === 'site_visit' && <TextAreaField id="bk-address" label={t.address} value={v.address} onChange={(address) => setV({ ...v, address })} rows={2} required />}
          <TextAreaField id="bk-note" label={t.note} value={v.note} onChange={(note) => setV({ ...v, note })} rows={2} />
          <ConsentFields wording={page} offers={offers} onOffers={setOffers} />
          <div className="form-actions">
            <Button appearance="subtle" onClick={() => setSlot(null)}>
              {t.back}
            </Button>
            <Button appearance="primary" type="submit" isLoading={busy} isDisabled={!v.name.trim() || !v.phone.trim() || (page.kind === 'site_visit' && !v.address.trim())}>
              {t.confirm}
            </Button>
          </div>
        </form>
      )}
      {error && !slot && <ErrorNotice error={error} />}
    </div>
  );
}
