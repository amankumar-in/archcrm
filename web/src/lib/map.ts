import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export type MapKind = 'lead' | 'visit' | 'project';
export interface Point {
  lat: number;
  lng: number;
}
export type Place = Point & { from: 'pin' | 'link' | 'checkin' | 'visit' | 'lead' };
export interface MapItem {
  kind: MapKind;
  id: string;
  number: number;
  name: string;
  status: string;
  statusLabel: string | null;
  address: string | null;
  phone: string | null;
  person: string | null;
  when: string | null;
  position: Place | null;
}
export interface MapData {
  items: MapItem[];
  cut: boolean;
  reading: boolean;
  may: MapKind[];
  mayEdit: MapKind[];
}
export interface PlaceOf {
  position: Place | null;
  mayEdit: boolean;
}

export const keyOf = (x: { kind: MapKind; id: string }) => `${x.kind}:${x.id}`;
export const recordPath: Record<MapKind, string> = { lead: '/app/leads', visit: '/app/site-visits', project: '/app/projects' };
export const placeKey = (kind: MapKind, id: string) => ['map', 'place', kind, id];
export const usePlace = (kind: MapKind, id: string) => useQuery({ queryKey: placeKey(kind, id), queryFn: () => api<PlaceOf>(`/api/map/${kind}/${id}`) });

/** Kilometres between two points. */
export function distanceKm(a: Point, b: Point) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** A circle on the ground as a ring of points. */
export function circle(c: Point, km: number): Array<[number, number]> {
  const dLat = km / 110.574;
  const dLng = km / (111.32 * Math.cos((c.lat * Math.PI) / 180));
  return Array.from({ length: 65 }, (_, i) => [c.lng + dLng * Math.cos((i / 32) * Math.PI), c.lat + dLat * Math.sin((i / 32) * Math.PI)]);
}

export const directionsTo = (p: Point) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;

/** The Google Maps link inside a text, even when it was pasted straight after what was already there. */
export const linkIn = (s: string) => /https:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps|maps\.google\.com|(?:www\.)?google\.[a-z.]+\/maps)\S*/i.exec(s)?.[0] ?? null;

/** A Google Maps link, long or short, as people paste it. */
export const isMapsLink = (s: string) => /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps|maps\.google\.com|(www\.)?google\.[a-z.]+\/maps)/i.test(s);

export const findMe = () =>
  new Promise<Point | null>((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), () => resolve(null), { enableHighAccuracy: true, timeout: 10_000 });
  });

/** Where the person last looked, so a new pin starts in their own city and not over all of India. */
const LAST = 'archcrm.mapCentre';
export const lastCentre = (): Point | null => {
  try {
    const p = JSON.parse(localStorage.getItem(LAST) ?? 'null') as Point | null;
    return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? p : null;
  } catch {
    return null;
  }
};
export const keepCentre = (p: Point) => localStorage.setItem(LAST, JSON.stringify(p));
export const INDIA = { center: [78.9, 22.6] as [number, number], zoom: 3.8 };

/** An address to read: a pasted map link is not words, and the page already links to the map beside it. */
export const placeText = (address: string | null | undefined) => (address && !/^https?:\/\/\S+$/.test(address.trim()) ? address : null);
