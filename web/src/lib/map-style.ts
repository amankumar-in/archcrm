// The map picture. Changing the map provider (Google, or tiles on our own server) means changing this file only.
// OpenFreeMap: free, no key, commercial use allowed, OpenStreetMap credit shown on the map.
import type { StyleSpecification } from 'maplibre-gl';

const STYLES = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' };

/**
 * Country, state and disputed borders and their names are left out, because this map data draws India's borders
 * differently from the Survey of India. Cities, areas and roads stay.
 */
export async function mapStyle(mode: 'light' | 'dark'): Promise<StyleSpecification> {
  const res = await fetch(STYLES[mode]);
  if (!res.ok) throw new Error(`Map style ${res.status}`);
  const style = (await res.json()) as StyleSpecification;
  return { ...style, layers: style.layers.filter((l) => !('source-layer' in l && l['source-layer'] === 'boundary') && !/(^|_)(country|state)(_|$)/.test(l.id)) };
}
/** The letters in this font are on the same server as the map. */
export const MAP_FONT = ['Noto Sans Regular'];

/** The library is loaded only when a map opens. */
export const mapLibrary = async () => {
  const [lib, worker] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'), import('maplibre-gl/dist/maplibre-gl.css')]);
  lib.setWorkerUrl(worker.default);
  return lib;
};
