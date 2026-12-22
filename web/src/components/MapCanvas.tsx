import { useColorMode } from '@atlaskit/app-provider';
import { useEffect, useRef, useState } from 'react';
import type { Map as LibreMap } from 'maplibre-gl';
import { labels } from '../labels';
import { INDIA, type Point } from '../lib/map';
import { mapLibrary, mapStyle } from '../lib/map-style';

export type MapReady = { map: LibreMap; lib: Awaited<ReturnType<typeof mapLibrary>> };

/** A design token's colour, for things drawn inside the map picture. */
export const tokenColour = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/**
 * The map picture. What is on it is drawn by the page once it is ready, and again after the theme changes.
 * When it can't load, the page around it keeps working.
 */
export function MapCanvas({ label, start, onReady, className, still = false }: { label: string; start?: { at: Point; zoom: number } | null; /** Draw on the map; return the clean-up. */ onReady: (m: MapReady) => (() => void) | void; className?: string; /** A picture only: no moving, no zoom buttons. */ still?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef(start ? { center: [start.at.lng, start.at.lat] as [number, number], zoom: start.zoom } : INDIA);
  const ready = useRef(onReady);
  const mode = useColorMode();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    ready.current = onReady;
  });
  useEffect(() => {
    let gone = false;
    let undo: (() => void) | void;
    let map: LibreMap | null = null;
    void (async () => {
      try {
        const [lib, style] = await Promise.all([mapLibrary(), mapStyle(mode)]);
        if (gone || !box.current) return;
        map = new lib.Map({
          container: box.current,
          style,
          ...view.current,
          attributionControl: { compact: true },
          interactive: !still,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          locale: { 'NavigationControl.ZoomIn': labels.map.zoomIn, 'NavigationControl.ZoomOut': labels.map.zoomOut, 'Map.Title': label },
        });
        if (!still) map.touchZoomRotate.disableRotation();
        if (!still) map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
        map.on('moveend', () => {
          const c = map!.getCenter();
          view.current = { center: [c.lng, c.lat], zoom: map!.getZoom() };
        });
        const m = map;
        m.once('load', () => {
          // On a small picture the credit folds into its (i); it opened over half the map.
          if (still) box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
          if (!gone) undo = ready.current({ map: m, lib });
        });
        setFailed(false);
      } catch {
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
      if (undo) undo();
      map?.remove();
    };
  }, [mode, label, still]);
  return (
    <div className={className ? `map-canvas ${className}` : 'map-canvas'}>
      <div ref={box} className="map-canvas-box" />
      {failed && (
        <p className="map-failed" role="status">
          {labels.map.failed}
        </p>
      )}
    </div>
  );
}
