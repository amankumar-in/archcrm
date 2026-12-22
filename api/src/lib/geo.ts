// Positions for the map (docs/research/map-view.md). They come from Google Maps links people paste, the GPS of a visit's
// check-in, or a pin someone sets. A client's address is never sent to an address look-up service.
import { sql } from 'drizzle-orm';
import { db } from '../db/client.js';

export interface Position {
  lat: number;
  lng: number;
}

const googleHost = /^(?:[a-z0-9-]+\.)*google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/;

/** A Google Maps address, long or short. */
export function isGoogleMapsUrl(value: string) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl' || host === 'maps.google.com') return true;
    if (host === 'goo.gl') return u.pathname.startsWith('/maps');
    return /^(www\.)?google\./.test(host) && googleHost.test(host) && u.pathname.startsWith('/maps');
  } catch {
    return false;
  }
}

const isShort = (u: URL) => u.hostname === 'maps.app.goo.gl' || u.hostname === 'goo.gl';
/** The only hosts a pasted link is followed to. */
const mayFollow = (u: URL) => u.protocol === 'https:' && !u.port && (isShort(u) || googleHost.test(u.hostname.toLowerCase()));

const position = (lat: unknown, lng: unknown): Position | null => {
  const [a, b] = [Number(lat), Number(lng)];
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180 || (a === 0 && b === 0)) return null;
  return { lat: a, lng: b };
};
const PAIR = String.raw`(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)`;

/** The position written in a long Google Maps link: the place's own point first, then a searched point, then the middle of the view. */
export function positionInLink(value: string): Position | null {
  let u: URL;
  let text: string;
  try {
    u = new URL(value);
    text = decodeURIComponent(u.pathname.replace(/\+/g, ' '));
  } catch {
    return null;
  }
  const places = [...text.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  const place = places[places.length - 1];
  if (place) return position(place[1], place[2]);
  for (const key of ['q', 'query', 'destination', 'daddr', 'll', 'center']) {
    const m = new RegExp(`^(?:loc:)?\\s*${PAIR}\\s*$`).exec(u.searchParams.get(key) ?? '');
    if (m) return position(m[1], m[2]);
  }
  const path = new RegExp(`/(?:search|place|dir)/(?:[^/]*/)?${PAIR}(?:/|$)`).exec(text);
  if (path) return position(path[1], path[2]);
  const view = new RegExp(`@${PAIR}`).exec(text);
  return view ? position(view[1], view[2]) : null;
}

/** Calls Google for a short link. Tests replace this with a fake. */
let linkFetch: typeof fetch = (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8_000) });
export const setLinkFetch = (f: typeof fetch) => (linkFetch = f);
export const realLinkFetch = linkFetch;

/** The position behind any Google Maps link. Null when the link names a place without saying where it is. Throws when Google can't be reached. */
export async function positionOfLink(value: string): Promise<Position | null> {
  const known = positionInLink(value);
  if (known) return known;
  let u = new URL(value);
  if (!isShort(u)) return null;
  for (let hop = 0; hop < 5; hop++) {
    if (!mayFollow(u)) return null;
    const res = await linkFetch(u, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0' } });
    await res.body?.cancel().catch(() => undefined);
    const to = res.headers.get('location');
    if (!to) {
      if (res.status >= 500 || res.status === 429) throw new Error(`Google Maps answered ${res.status}`);
      return null;
    }
    u = new URL(to, u);
    // Google's cookie page carries the real address with it.
    const next = u.hostname.startsWith('consent.') ? u.searchParams.get('continue') : null;
    if (next) u = new URL(next);
    const found = mayFollow(u) ? positionInLink(u.toString()) : null;
    if (found) return found;
  }
  return null;
}

/**
 * Reads a visit's position from its link. Written without touching the visit's "last changed", because nobody changed it.
 * "none" is remembered, so a link without a position isn't asked about again. A failure is tried again next time.
 */
export async function placeVisit(id: string, mapsUrl: string): Promise<void> {
  try {
    const p = await positionOfLink(mapsUrl);
    await db.execute(sql`update site_visit set lat = ${p?.lat ?? null}, lng = ${p?.lng ?? null}, geo_from = ${p ? 'link' : 'none'} where id = ${id} and maps_url = ${mapsUrl} and geo_from is distinct from 'pin'`);
  } catch {
    // No answer from Google: the map tries again the next time it is opened.
  }
}

/** Distance between two points on the earth, in metres (haversine). */
export function metres(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}
