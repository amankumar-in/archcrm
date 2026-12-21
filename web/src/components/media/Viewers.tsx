// 3D model and 360° panorama viewers, loaded only when a model or panorama is opened (model-viewer, Google).
import { createElement, useEffect, useRef, useState } from 'react';
import { labels } from '../../labels';

let loading: Promise<unknown> | null = null;
const loadModelViewer = () => (loading ??= import('@google/model-viewer'));

function useModelViewer() {
  const [ready, setReady] = useState(Boolean(customElements.get('model-viewer')));
  useEffect(() => {
    if (ready) return;
    let alive = true;
    void loadModelViewer().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [ready]);
  return ready;
}

/** A GLB/glTF model the viewer can orbit, zoom and, on phones that support it, place in the room (AR). */
export function ModelViewer({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const ready = useModelViewer();
  if (!ready) return <div className={`model-frame ${className ?? ''}`}>{labels.media.loading3d}</div>;
  return createElement('model-viewer', {
    src,
    alt,
    class: `model-frame ${className ?? ''}`,
    // The API is on its own domain: send the sign-in cookie with the model request.
    'with-credentials': '',
    'camera-controls': '',
    'touch-action': 'pan-y',
    'auto-rotate': '',
    'shadow-intensity': '1',
    exposure: '1',
    ar: '',
    'ar-modes': 'webxr scene-viewer quick-look',
  });
}

/** A 360° equirectangular panorama on the inside of a sphere (three.js): drag to look around, scroll or pinch to zoom.
 *  model-viewer only draws a skybox around a model, so a model-less panorama stayed blank there. */
export function PanoViewer({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const host = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop = () => {};
    let alive = true;
    void (async () => {
      try {
        const [THREE, res] = await Promise.all([import('three'), fetch(src, { credentials: 'include' })]);
        if (!res.ok) throw new Error(String(res.status));
        const url = URL.createObjectURL(await res.blob());
        const texture = await new THREE.TextureLoader().loadAsync(url);
        URL.revokeObjectURL(url);
        if (!alive) return texture.dispose();
        texture.colorSpace = THREE.SRGBColorSpace;
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        el.appendChild(renderer.domElement);
        renderer.domElement.setAttribute('role', 'img');
        renderer.domElement.setAttribute('aria-label', alt);
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
        const geometry = new THREE.SphereGeometry(50, 64, 40);
        geometry.scale(-1, 1, 1);
        const material = new THREE.MeshBasicMaterial({ map: texture });
        scene.add(new THREE.Mesh(geometry, material));
        let lon = 0;
        let lat = 0;
        let drag: { x: number; y: number; lon: number; lat: number } | null = null;
        const pinch = new Map<number, { x: number; y: number }>();
        let pinchStart = 0;
        let fovStart = 75;
        const size = () => {
          const w = el.clientWidth || 1;
          const h = el.clientHeight || 1;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };
        const draw = () => {
          lat = Math.max(-85, Math.min(85, lat));
          const phi = THREE.MathUtils.degToRad(90 - lat);
          const theta = THREE.MathUtils.degToRad(lon);
          camera.lookAt(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
          renderer.render(scene, camera);
        };
        const zoom = (fov: number) => {
          camera.fov = Math.max(30, Math.min(100, fov));
          camera.updateProjectionMatrix();
          draw();
        };
        const down = (e: PointerEvent) => {
          pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
          renderer.domElement.setPointerCapture(e.pointerId);
          if (pinch.size === 2) {
            const [a1, b1] = [...pinch.values()] as [{ x: number; y: number }, { x: number; y: number }];
            pinchStart = Math.hypot(a1.x - b1.x, a1.y - b1.y);
            fovStart = camera.fov;
            drag = null;
          } else drag = { x: e.clientX, y: e.clientY, lon, lat };
        };
        const move = (e: PointerEvent) => {
          if (pinch.has(e.pointerId)) pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pinch.size === 2 && pinchStart) {
            const [a1, b1] = [...pinch.values()] as [{ x: number; y: number }, { x: number; y: number }];
            zoom((fovStart * pinchStart) / Math.max(1, Math.hypot(a1.x - b1.x, a1.y - b1.y)));
            return;
          }
          if (!drag) return;
          const k = camera.fov / el.clientHeight;
          lon = drag.lon - (e.clientX - drag.x) * k;
          lat = drag.lat + (e.clientY - drag.y) * k;
          draw();
        };
        const up = (e: PointerEvent) => {
          pinch.delete(e.pointerId);
          if (pinch.size < 2) pinchStart = 0;
          drag = null;
        };
        const wheel = (e: WheelEvent) => {
          e.preventDefault();
          zoom(camera.fov + e.deltaY * 0.05);
        };
        const key = (e: KeyboardEvent) => {
          const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
          if (!step) return;
          e.stopPropagation();
          lon += step[0]!;
          lat += step[1]!;
          draw();
        };
        const c = renderer.domElement;
        c.tabIndex = 0;
        c.addEventListener('pointerdown', down);
        c.addEventListener('pointermove', move);
        c.addEventListener('pointerup', up);
        c.addEventListener('pointercancel', up);
        c.addEventListener('wheel', wheel, { passive: false });
        c.addEventListener('keydown', key);
        const ro = new ResizeObserver(() => {
          size();
          draw();
        });
        ro.observe(el);
        size();
        draw();
        setState('ready');
        stop = () => {
          ro.disconnect();
          geometry.dispose();
          material.dispose();
          texture.dispose();
          renderer.dispose();
          c.remove();
        };
      } catch {
        if (alive) setState('error');
      }
    })();
    return () => {
      alive = false;
      stop();
    };
  }, [src, alt]);
  return (
    <div ref={host} className={`model-frame pano-frame ${className ?? ''}`}>
      {state === 'loading' && <span className="pano-status">{labels.media.loading3d}</span>}
      {state === 'error' && <span className="pano-status">{labels.media.panoFailed}</span>}
      {state === 'ready' && <span className="pano-hint">{labels.media.panoHint}</span>}
    </div>
  );
}
