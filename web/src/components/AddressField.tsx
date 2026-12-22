import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { linkIn, type Point } from '../lib/map';
import { labels } from '../labels';
import { IconButton } from '../ui/Button';
import { CrossIcon, LocationIcon } from '../ui/icons';
import { TextAreaField } from './fields';

const t = labels.map;

/**
 * An address, typed or pasted. A Google Maps link is recognised as it lands: the box shows the place's name and the
 * link sits under it, so nobody has to know there are two things to fill in.
 */
export function AddressField({ id, label, hideLabel, value, mapsUrl, onChange, error, autoFocus }: { id: string; label: string; hideLabel?: boolean; value: string; mapsUrl: string; onChange: (next: { address: string; mapsUrl: string }) => void; error?: string; autoFocus?: boolean }) {
  const [typed, setTyped] = useState(false);
  const [reading, setReading] = useState(false);
  const latest = useRef({ value, mapsUrl });
  useEffect(() => {
    latest.current = { value, mapsUrl };
  });
  const change = async (text: string) => {
    const link = linkIn(text);
    if (!link) {
      setTyped(true);
      return onChange({ address: text, mapsUrl });
    }
    // The address already in the box was a guess from the client's record; the pasted place replaces it. Typed words stay.
    const words = (typed ? text : text.replace(value, '')).replace(link, '').split('\n').map((x) => x.trim()).filter(Boolean).join('\n');
    onChange({ address: words, mapsUrl: link });
    if (words) return;
    setReading(true);
    const place = await api<{ position: Point | null; name: string | null }>('/api/map/read-link', { method: 'POST', quiet: true, json: { mapsUrl: link } }).catch(() => null);
    setReading(false);
    // Anything typed while Google answered stays.
    if (place?.name && !latest.current.value && latest.current.mapsUrl === link) onChange({ address: place.name, mapsUrl: link });
  };
  return (
    <div className="address-field">
      <TextAreaField id={id} label={label} hideLabel={hideLabel} rows={1} autoFocus={autoFocus} value={value} onChange={(text) => void change(text)} error={error} hint={mapsUrl ? undefined : t.pasteHint} />
      {mapsUrl && (
        <span className="address-link" role="status">
          <LocationIcon label="" size="small" color="currentColor" />
          <a href={mapsUrl} target="_blank" rel="noreferrer">{reading ? t.reading : t.linked}</a>
          <IconButton spacing="compact" icon={CrossIcon} label={t.removeLink} isTooltipDisabled onClick={() => onChange({ address: value, mapsUrl: '' })} />
        </span>
      )}
    </div>
  );
}
