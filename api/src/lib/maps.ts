/** A Google Maps link, short or long. */
export function isGoogleMapsUrl(value: string) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl' || host === 'maps.google.com') return true;
    if (host === 'goo.gl') return u.pathname.startsWith('/maps');
    return /^(www\.)?google\.[a-z.]+$/.test(host) && u.pathname.startsWith('/maps');
  } catch {
    return false;
  }
}

export type Place = { address?: string; lat?: number; lng?: number; mapsUrl?: string };

const point = (lat: string, lng: string) => {
  const [a, b] = [Number(lat), Number(lng)];
  return Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(b * 1e6) / 1e6 } : null;
};
const PAIR = '(-?\\d{1,3}(?:\\.\\d+)?)\\s*,\\s*(-?\\d{1,3}(?:\\.\\d+)?)';

/** A place from what was typed or pasted: a Google Maps link, "18.52, 73.85", or an address. */
export function placeFrom(text: string): Place | null {
  const s = text.trim();
  if (!s) return null;
  if (isGoogleMapsUrl(s)) {
    const full = decodeURIComponent(s.replace(/%(?![0-9a-f]{2})/gi, '%25'));
    // The pin itself (!3d…!4d…) comes before the middle of the map (@…).
    const m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(full) ?? new RegExp(`[?&](?:q|query|ll|destination)=${PAIR}`).exec(full) ?? new RegExp(`@${PAIR}`).exec(full);
    const p = m ? point(m[1]!, m[2]!) : null;
    const name = /\/maps\/place\/([^/@]+)/.exec(full)?.[1]?.replace(/\+/g, ' ').trim();
    return { ...(name && !new RegExp(`^${PAIR}$`).test(name) ? { address: name.slice(0, 300) } : {}), ...(p ?? {}), mapsUrl: s };
  }
  const m = new RegExp(`^${PAIR}$`).exec(s);
  const p = m && s.includes('.') ? point(m[1]!, m[2]!) : null;
  return p ?? { address: s };
}
