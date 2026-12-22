import Button from '../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import type { Marker } from 'maplibre-gl';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { findMe, isMapsLink, keepCentre, lastCentre, placeKey, usePlace, type MapKind, type Place, type PlaceOf, type Point } from '../lib/map';
import { directionsUrl } from '../lib/visits';
import { labels } from '../labels';
import { ErrorNotice } from './common';
import { TextField } from './fields';
import { MapCanvas, tokenColour, type MapReady } from './MapCanvas';
import { toast } from './Toast';

const t = labels.map;

/** Where Google Maps should open for a record: the pin someone set, else the link or address, else the best position known. */
export function placeHref(position: Place | null | undefined, record: { mapsUrl: string | null; address: string | null }) {
  const point = position ? `https://www.google.com/maps/search/?api=1&query=${position.lat},${position.lng}` : null;
  if (position?.from === 'pin') return point;
  return directionsUrl({ ...record, address: record.address?.replace(/\s*\n\s*/g, ', ').trim() || null }) ?? point;
}

/** After an address on a lead or project: open it in Google Maps, or say exactly where it is. */
export function MapPlace({ kind, id, address }: { kind: MapKind; id: string; address: string | null }) {
  const q = usePlace(kind, id);
  const [setting, setSetting] = useState(false);
  const position = q.data?.position ?? null;
  const href = placeHref(position, { mapsUrl: null, address });
  return (
    <span className="map-place">
      {href && <a href={href} target="_blank" rel="noreferrer">{t.see}</a>}
      {q.data?.mayEdit && (
        <button type="button" className="lk" onClick={() => setSetting(true)}>
          {position ? t.change : t.set}
        </button>
      )}
      <ModalTransition>{setting && <SetPlace kind={kind} id={id} address={address} position={position} onClose={() => setSetting(false)} />}</ModalTransition>
    </span>
  );
}

/** A picture of where the site is. Pressing it opens the place in Google Maps. */
export function MapPicture({ at, href }: { at: Point; href: string }) {
  return (
    <a className="map-picture" href={href} target="_blank" rel="noreferrer" aria-label={t.see}>
      <MapCanvas
        still
        label={t.see}
        start={{ at, zoom: 14 }}
        onReady={(m) => {
          const pin = new m.lib.Marker({ color: tokenColour('--ds-background-brand-bold') }).setLngLat([at.lng, at.lat]).addTo(m.map);
          return () => void pin.remove();
        }}
      />
    </a>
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
          <TextField
            id="map-link"
            label={t.link}
            hint={busy === 'link' ? t.reading : t.linkHint}
            type="url"
            inputMode="text"
            value={link}
            onChange={(x) => {
              setLink(x);
              // A pasted link is the answer: nothing more to press.
              if (isMapsLink(x.trim()) && busy !== 'link') void run('link', () => put({ mapsUrl: x.trim() }, t.saved));
            }}
          />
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
