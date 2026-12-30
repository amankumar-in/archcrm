import { useEffect, useRef, useState } from 'react';
import { labels } from '../labels';

const t = labels.documents;

interface Fitting {
  GetBounds: () => { minX: number; maxX: number; minY: number; maxY: number } | null;
  GetOrigin: () => { x: number; y: number } | null;
  SetSize: (width: number, height: number) => void;
  FitView: (minX: number, maxX: number, minY: number, maxY: number) => void;
  Render: () => void;
}

/**
 * A DXF drawing drawn in the browser (dxf-viewer, MPL-2.0): pan with the mouse, zoom with the wheel or a pinch.
 * The file is fetched with the person's sign-in and handed to the viewer as a local copy.
 */
export function DxfPreview({ url }: { url: string }) {
  const box = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    let dead = false;
    let viewer: { Load: (p: { url: string; fonts?: string[] }) => Promise<void>; Destroy: () => void } | null = null;
    let local = '';
    void (async () => {
      try {
        const [{ DxfViewer }, { Color }, res] = await Promise.all([import('dxf-viewer'), import('three'), fetch(url, { credentials: 'include' })]);
        if (!res.ok) throw new Error(String(res.status));
        local = URL.createObjectURL(await res.blob());
        if (dead || !box.current) return;
        // The panel's own background (from the theme) behind the drawing; colour correction then turns CAD's white
        // lines dark on a light theme, as CAD apps do on a white sheet.
        const bg = new Color(getComputedStyle(box.current).backgroundColor);
        viewer = new DxfViewer(box.current, { autoResize: true, colorCorrection: true, clearColor: bg as never }) as unknown as typeof viewer;
        await viewer!.Load({ url: local, fonts: ['/fonts/noto-sans-latin-400-normal.woff'] });
        const shown = viewer as unknown as Fitting;
        const b = shown.GetBounds();
        const o = shown.GetOrigin();
        if (!dead && b && o && box.current && b.maxX > b.minX && b.maxY > b.minY) {
          box.current.style.setProperty('--dxf-ratio', String((b.maxX - b.minX) / (b.maxY - b.minY)));
          shown.SetSize(box.current.clientWidth, box.current.clientHeight);
          shown.FitView(b.minX - o.x, b.maxX - o.x, b.minY - o.y, b.maxY - o.y);
          shown.Render();
        }
        if (!dead) setState('ready');
      } catch {
        if (!dead) setState('failed');
      }
    })();
    return () => {
      dead = true;
      viewer?.Destroy();
      if (local) URL.revokeObjectURL(local);
    };
  }, [url]);
  return (
    <div className="dxf-preview">
      <div ref={box} className="dxf-canvas" role="img" aria-label={t.dxfAlt} />
      {state !== 'ready' && <p className="muted">{state === 'loading' ? t.dxfLoading : t.dxfFailed}</p>}
    </div>
  );
}
