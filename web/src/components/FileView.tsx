import { useEffect, useRef, useState } from 'react';
import { labels } from '../labels';
import { previewKind } from '../lib/documents';
import { DxfPreview } from './DxfPreview';

const t = labels.documents;

/** Every page of a PDF, drawn here: a phone's browser and some desktop ones show an embedded PDF as an empty box. */
function PdfPages({ url }: { url: string }) {
  const box = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    let dead = false;
    const holder = box.current;
    void (async () => {
      try {
        const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const pdf = await pdfjs.getDocument({ url, withCredentials: true }).promise;
        for (let n = 1; n <= pdf.numPages && !dead && holder; n++) {
          const page = await pdf.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: ((holder.clientWidth || 800) / base.width) * Math.min(window.devicePixelRatio || 1, 2) });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.className = 'pdf-page';
          canvas.setAttribute('role', 'img');
          canvas.setAttribute('aria-label', t.pdfPage(n, pdf.numPages));
          await page.render({ canvas, viewport }).promise;
          if (dead) return;
          holder.appendChild(canvas);
          setState('ready');
        }
      } catch {
        if (!dead) setState('failed');
      }
    })();
    return () => {
      dead = true;
      holder?.replaceChildren();
    };
  }, [url]);
  return (
    <>
      <div ref={box} className="pdf-pages" tabIndex={0} />
      {state !== 'ready' && <p className="muted">{state === 'loading' ? t.pdfLoading : t.pdfFailed}</p>}
    </>
  );
}

/** A design file as the person looking can judge it: drawing, picture, video or every page of a PDF. */
export function FileView({ url, dxfUrl, mimeType, fileName, title }: { url: string; /** Where a DWG is served converted. */ dxfUrl?: string; mimeType: string; fileName: string; title: string }) {
  const kind = previewKind(mimeType, fileName);
  if (kind === 'pdf') return <PdfPages key={url} url={url} />;
  if (kind === 'image') return <img className="doc-preview-image" src={url} alt={title} />;
  if (kind === 'video') return <video className="doc-preview-image" src={url} controls playsInline />;
  if (kind === 'dxf') return <DxfPreview url={url} />;
  if (kind === 'dwg' && dxfUrl) return <DxfPreview url={dxfUrl} />;
  return <p className="muted">{t.noPreview}</p>;
}
