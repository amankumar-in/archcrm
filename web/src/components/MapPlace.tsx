import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import type { Marker } from 'maplibre-gl';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { findMe, keepCentre, keyOf, lastCentre, placeKey, usePlace, type MapKind, type Place, type PlaceOf, type Point } from '../lib/map';
import { directionsUrl } from '../lib/visits';
import { labels } from '../labels';
import { ErrorNotice } from './common';
import { TextField } from './fields';
import { MapCanvas, tokenColour, type MapReady } from './MapCanvas';
import { toast } from './Toast';

const t = labels.map;

/** On a lead, visit or project: see it on the map, or say where it is. */
export function MapPlace({ kind, id, address }: { kind: MapKind; id: string; address: string | null }) {
  const q = usePlace(kind, id);
  const [setting, setSetting] = useState(false);
  if (!q.data) return <span className="muted">—</span>;
  const { position, mayEdit } = q.data;
  return (
    <span className="map-place">
      {position && <Link to={`/app/map?at=${keyOf({ kind, id })}`}>{t.see}</Link>}
      {mayEdit && (
        <Button appearance="subtle" spacing="compact" onClick={() => setSetting(true)}>
          {position ? t.change : t.set}
        </Button>
      )}
      {!position && !mayEdit && <span className="muted">—</span>}
      {setting && <SetPlace kind={kind} id={id} address={address} position={position} onClose={() => setSetting(false)} />}
    </span>
  );
}

/** Press the map, drag the pin, stand at the site, or paste a Google Maps link. */
export function SetPlace({ kind, id, name, address, position, onClose }: { kind: MapKind; id: string; name?: string; address: string | null; position: Place | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [point, setPoint] = useState<Point | null>(position);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState<'save' | 'link' | 'me' | 'remove' | null>(null);
  const [error, setError] = useState<unknown>(null);
  const map = useRef<MapReady | null>(null);
  const marker = useRef<Marker | null>(null);
  const [start] = useState(() => (position ? { at: position, zoom: 15 } : lastCentre() ? { at: lastCentre()!, zoom: 11 } : null));

  const draw = (m: MapReady, p: Point | null) => {
    if (!p) return;
    if (marker.current) {
      marker.current.setLngLat([p.lng, p.lat]);
      return;
    }
    const pin = new m.lib.Marker({ draggable: true, color: tokenColour('--ds-background-brand-bold') }).setLngLat([p.lng, p.lat]).addTo(m.map);
    pin.on('dragend', () => {
      const at = pin.getLngLat();
      setPoint({ lat: at.lat, lng: at.lng });
    });
    marker.current = pin;
  };
  useEffect(() => {
    if (map.current) draw(map.current, point);
  }, [point]);

  const go = (p: Point) => {
    setPoint(p);
    map.current?.map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(15, map.current.map.getZoom()) });
  };
  const run = async (what: NonNullable<typeof busy>, fn: () => Promise<void>) => {
    setBusy(what);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  };
  const put = async (json: object, said: string) => {
    const saved = await api<PlaceOf>(`/api/map/${kind}/${id}`, { method: 'PUT', json });
    queryClient.setQueryData(placeKey(kind, id), saved);
    if (saved.position) keepCentre(saved.position);
    // A visit's place is also the place of its lead and project.
    await queryClient.invalidateQueries({ queryKey: ['map'] });
    toast(said, { kind: 'success' });
    onClose();
  };
  const find = !position && address ? directionsUrl({ mapsUrl: null, address: address.replace(/\s*\n\s*/g, ', ') }) : null;
  return (
    <ModalDialog onClose={onClose} width="large">
      <ModalHeader hasCloseButton>
        <ModalTitle>{t.setTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          {(name || address) && (
            <p>
              {name && <strong>{name}</strong>} {address} {find && <a href={find} target="_blank" rel="noreferrer">{t.find}</a>}
            </p>
          )}
          <p className="muted">{t.setHint}</p>
          <ErrorNotice error={error} />
          <MapCanvas
            className="map-pick"
            label={t.setHint}
            start={start}
            onReady={(m) => {
              map.current = m;
              m.map.getCanvas().classList.add('map-crosshair');
              draw(m, point);
              m.map.on('click', (e) => {
                setError(null);
                setPoint({ lat: e.lngLat.lat, lng: e.lngLat.lng });
              });
              return () => {
                marker.current?.remove();
                marker.current = null;
                map.current = null;
              };
            }}
          />
          <div>
            <Button
              isLoading={busy === 'me'}
              onClick={() =>
                void run('me', async () => {
                  const me = await findMe();
                  if (!me) throw new Error(t.noLocation);
                  go(me);
                })
              }
            >
              {t.mine}
            </Button>
          </div>
          <form
            className="map-link"
            onSubmit={(e) => {
              e.preventDefault();
              void run('link', () => put({ mapsUrl: link.trim() }, t.saved));
            }}
          >
            <TextField id="map-link" label={t.link} hint={t.linkHint} type="url" inputMode="text" value={link} onChange={setLink} />
            <Button type="submit" isLoading={busy === 'link'} isDisabled={!link.trim()}>
              {t.useLink}
            </Button>
          </form>
        </div>
      </ModalBody>
      <ModalFooter>
        {position?.from === 'pin' && (
          <Button appearance="subtle" isLoading={busy === 'remove'} onClick={() => void run('remove', () => put({ position: null }, t.removed))}>
            {t.remove}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button appearance="primary" isDisabled={!point} isLoading={busy === 'save'} onClick={() => point && void run('save', () => put({ position: { lat: point.lat, lng: point.lng } }, t.saved))}>
          {t.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
