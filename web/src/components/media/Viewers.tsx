// 3D model and 360° panorama viewers, loaded only when a model or panorama is opened (model-viewer, Google).
import { createElement, useEffect, useState } from 'react';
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

/** A 360° equirectangular panorama: drag to look around (the image is the scene's sky, with no model in it). */
export function PanoViewer({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const ready = useModelViewer();
  if (!ready) return <div className={`model-frame ${className ?? ''}`}>{labels.media.loading3d}</div>;
  return createElement('model-viewer', {
    'skybox-image': src,
    alt,
    class: `model-frame pano-frame ${className ?? ''}`,
    'with-credentials': '',
    'camera-controls': '',
    'touch-action': 'none',
    'field-of-view': '75deg',
    'min-field-of-view': '30deg',
    'max-field-of-view': '100deg',
    'interaction-prompt': 'auto',
  });
}
