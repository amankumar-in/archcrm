import Button, { IconButton } from '@atlaskit/button/new';
import { ErrorMessage } from '@atlaskit/form';
import AttachmentIcon from '@atlaskit/icon/core/attachment';
import DeleteIcon from '@atlaskit/icon/core/delete';
import LocationIcon from '@atlaskit/icon/core/location';
import Textfield from '@atlaskit/textfield';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { API_URL } from '../config';
import { activeWorkspace, api } from '../lib/api';
import { recordPath } from '../lib/custom-objects';
import { filesOf, placeOf, showValue, type CustomField, type FieldFile, type FieldLink, type FieldPlace } from '../lib/fields';
import { directionsUrl } from '../lib/visits';
import { labels } from '../labels';

const t = labels.fields;
const MAX_FILES = 10;
export const fieldFileUrl = (id: string) => `${API_URL}/api/custom-files/file/${id}?ws=${activeWorkspace.get() ?? ''}`;
const mapsHref = (p: FieldPlace) => directionsUrl({ mapsUrl: p.mapsUrl ?? null, address: p.lat != null ? `${p.lat},${p.lng}` : (p.address ?? null) });

/** Types whose value opens something: they show as a link, with Edit beside it. */
export const opens = (f: CustomField) => ['link', 'file', 'location', 'url', 'email', 'phone'].includes(f.type);

/** A value on a record or in a list. Links, files, places, web addresses, e-mails and phones open what they name. */
export function FieldValue({ field: f, value: v, people }: { field: CustomField; value: unknown; people?: Array<{ userId: string; name: string }> }) {
  const text = showValue(f, v, people);
  if (!text) return null;
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  switch (f.type) {
    case 'link':
      return <Link to={`${recordPath(f.linkObject ?? 'contact')}${(v as FieldLink).id}`} onClick={stop}>{text}</Link>;
    case 'file':
      return (
        <span className="cf-files">
          {filesOf(v).map((x) => (
            <a key={x.id} href={fieldFileUrl(x.id)} target="_blank" rel="noopener noreferrer" onClick={stop}>{x.name}</a>
          ))}
        </span>
      );
    case 'location':
      return <a href={mapsHref(placeOf(v)!) ?? undefined} target="_blank" rel="noreferrer" onClick={stop}>{text}</a>;
    case 'url':
      return <a href={text} target="_blank" rel="noopener noreferrer" onClick={stop}>{text}</a>;
    case 'email':
      return <a href={`mailto:${text}`} onClick={stop}>{text}</a>;
    case 'phone':
      return <a href={`tel:${text}`} onClick={stop}>{text}</a>;
    default:
      return <>{text}</>;
  }
}

/** Add up to ten files; each is uploaded at once and joins the record when it is saved. */
export function FileField({ field, id, value, onChange }: { field: CustomField; id: string; value: unknown; onChange: (v: FieldFile[]) => void }) {
  const input = useRef<HTMLInputElement | null>(null);
  const files = filesOf(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="stack-sm">
      {files.length > 0 && (
        <ul className="cf-file-list">
          {files.map((f) => (
            <li key={f.id}>
              <a href={fieldFileUrl(f.id)} target="_blank" rel="noopener noreferrer">{f.name}</a>
              <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={t.removeFile(f.name)} onClick={() => onChange(files.filter((x) => x.id !== f.id))} />
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        id={id}
        type="file"
        multiple
        tabIndex={-1}
        className="visually-hidden"
        onChange={async (e) => {
          const picked = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          if (!picked.length) return;
          setError(files.length + picked.length > MAX_FILES ? t.tooManyFiles(MAX_FILES) : null);
          setBusy(true);
          const next = [...files];
          try {
            for (const file of picked.slice(0, MAX_FILES - files.length)) {
              const form = new FormData();
              form.append('file', file);
              next.push((await api<{ file: FieldFile }>(`/api/custom-files/${field.id}`, { method: 'POST', body: form })).file);
            }
          } catch (err) {
            setError((err as Error).message);
          } finally {
            if (next.length > files.length) onChange(next);
            setBusy(false);
          }
        }}
      />
      <span>
        <Button iconBefore={AttachmentIcon} isLoading={busy} isDisabled={files.length >= MAX_FILES} onClick={() => input.current?.click()}>{t.addFiles}</Button>
      </span>
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </div>
  );
}

/** An address, a pasted Google Maps link, or where the person is standing. */
export function LocationField({ id, value, onChange, invalid }: { id: string; value: unknown; onChange: (v: FieldPlace | string | null) => void; invalid?: boolean }) {
  const place = typeof value === 'string' ? null : placeOf(value);
  const text = typeof value === 'string' ? value : (place?.address ?? place?.mapsUrl ?? (place?.lat != null ? `${place.lat}, ${place.lng}` : ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="stack-sm">
      <Textfield id={id} value={text} isInvalid={invalid} placeholder={t.placePlaceholder} onChange={(e) => onChange(e.currentTarget.value)} />
      <span>
        <Button
          iconBefore={LocationIcon}
          isLoading={busy}
          onClick={() => {
            setError(null);
            if (!navigator.geolocation) return setError(t.noLocation);
            setBusy(true);
            navigator.geolocation.getCurrentPosition(
              (at) => {
                setBusy(false);
                const point = { lat: Math.round(at.coords.latitude * 1e6) / 1e6, lng: Math.round(at.coords.longitude * 1e6) / 1e6 };
                // An address already typed stays, with the exact point beside it.
                const address = typeof value === 'string' && !/^https?:/.test(value) ? value.trim() : place?.address;
                onChange(address ? { address, ...point } : point);
              },
              () => {
                setBusy(false);
                setError(t.noLocation);
              },
              { enableHighAccuracy: true, timeout: 10000 },
            );
          }}
        >
          {t.useMyLocation}
        </Button>
      </span>
      {place?.lat != null && place.address && <span className="cell-sub">{t.pointSaved(place.lat, place.lng!)}</span>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </div>
  );
}
