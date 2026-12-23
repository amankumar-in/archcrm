import { AddIcon } from '../../ui/icons';
// The vendor's side of an order on their link: say no with a reason (Zoho's Decline), or post how far along it is
// with photos (Buildertrend's subcontractor daily logs). The same list shows on the order inside the app.
import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useRef, useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { formatDateTime } from '../../lib/leads';
import type { VendorUpdate } from '../../lib/purchase';
import { labels } from '../../labels';

const t = labels.portal;

async function post(token: string, path: string, body: object | FormData) {
  const form = body instanceof FormData;
  const res = await fetch(`${API_URL}/api/public/purchase-orders/${encodeURIComponent(token)}${path}`, { method: 'POST', ...(form ? { body } : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
  const out = (await res.json().catch(() => ({}))) as { message?: string; id?: string };
  if (!res.ok) throw new Error(out.message ?? labels.common.errorGeneric);
  return out;
}

export function VendorUpdates({ title, updates, src }: { title: string; updates: VendorUpdate[]; src: (photoId: string) => string }) {
  const latest = updates[0]!;
  return (
    <Panel title={title}>
      <meter className="bar-meter" min={0} max={100} value={latest.percent} aria-label={t.orderDone(latest.percent)} />
      <ol className="vupdates">
        {updates.map((u) => (
          <li key={u.id} className="vupdate">
            <span>
              <span className="strong">{t.orderDone(u.percent)}</span>
              <span className="muted">{` · ${u.byName} · ${formatDateTime(u.createdAt)}`}</span>
            </span>
            {u.note && <p className="prewrap-inline">{u.note}</p>}
            {u.photos.length > 0 && (
              <span className="vupdate-photos">
                {u.photos.map((p) => (
                  <a key={p} href={src(p)} target="_blank" rel="noopener noreferrer">
                    <img src={src(p)} alt={t.orderDone(u.percent)} loading="lazy" />
                  </a>
                ))}
              </span>
            )}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function DeclineModal({ token, onClose, onDone }: { token: string; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.decline}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <p>{t.declineBody}</p>
          <ErrorNotice error={error} />
          <TextField id="vd-name" label={labels.quotes.clientName} required value={name} onChange={setName} autoComplete="name" />
          <TextAreaField id="vd-reason" label={t.declineReason} required value={reason} onChange={setReason} rows={3} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="danger"
          isLoading={busy}
          isDisabled={!name.trim() || !reason.trim()}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await post(token, '/decline', { name, reason });
              onDone();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.decline}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export function UpdateModal({ token, percent: before, photos, onClose, onDone }: { token: string; percent: number | null; photos: boolean; onClose: () => void; onDone: (failedPhotos: number) => void }) {
  const [name, setName] = useState('');
  const [percent, setPercent] = useState(before === null ? '' : String(before));
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const n = Number(percent);
  const valid = percent.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 100;
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{t.updateTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="vu-percent" label={t.percent} inputMode="numeric" required value={percent} onChange={setPercent} />
          <TextAreaField id="vu-note" label={t.updateNote} value={note} onChange={setNote} rows={3} />
          {photos && (
            <div>
              <input ref={input} type="file" multiple accept="image/*" className="visually-hidden" aria-label={t.addPhotos} onChange={(e) => setFiles(Array.from(e.currentTarget.files ?? []).slice(0, 10))} />
              <span className="quick-actions">
                <Button iconBefore={AddIcon} onClick={() => input.current?.click()}>{t.addPhotos}</Button>
                <span className="muted">{files.length ? t.photosChosen(files.length) : t.photoLimit}</span>
              </span>
            </div>
          )}
          <TextField id="vu-name" label={labels.quotes.clientName} required value={name} onChange={setName} autoComplete="name" />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!name.trim() || !valid}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const { id } = await post(token, '/updates', { name, percent: n, note: note || null });
              let failed = 0;
              for (const f of files) {
                const form = new FormData();
                form.append('file', f);
                await post(token, `/updates/${id}/photos`, form).catch(() => failed++);
              }
              onDone(failed);
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.update}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
