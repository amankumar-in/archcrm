import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalTransition } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { PanoViewer } from '../../components/media/Viewers';
import { toast } from '../../components/Toast';
import { formatDateTime } from '../../lib/leads';
import { SketchEditor } from './SketchEditor';
import { ErrorNotice } from '../../components/common';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { labels } from '../../labels';

const v = labels.visits;

interface Media {
  id: string;
  kind: 'photo' | 'video' | 'audio' | 'pano';
  sketchOf?: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  caption: string | null;
  createdAt: string;
}

const mediaUrl = (id: string) => `${API_URL}/api/media/${id}?ws=${activeWorkspace.get() ?? ''}`;

/** Upload one file with progress (fetch has no upload progress, so XHR). */
function upload(visitId: string, file: File, onProgress: (pct: number) => void, fields: Record<string, string> = {}) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/api/site-visits/${visitId}/media`);
    xhr.withCredentials = true;
    const ws = activeWorkspace.get();
    if (ws) xhr.setRequestHeader('x-workspace-id', ws);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message = labels.common.errorGeneric;
      try {
        message = JSON.parse(xhr.responseText).message ?? message;
      } catch {
        /* keep the generic message */
      }
      reject(new ApiError(xhr.status, 'upload_failed', message));
    };
    xhr.onerror = () => reject(new ApiError(0, 'network', v.uploadOffline));
    const form = new FormData();
    // Text fields first: the server reads them before the file.
    for (const [k, val] of Object.entries(fields)) form.append(k, val);
    form.append('file', file);
    xhr.send(form);
  });
}

export function VisitMedia({ visitId, canEdit }: { visitId: string; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; pct: number } | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [viewing, setViewing] = useState<Media | null>(null);
  const media = useQuery({ queryKey: ['visit-media', visitId], queryFn: () => api<{ media: Media[] }>(`/api/site-visits/${visitId}/media`) });

  const panoInput = useRef<HTMLInputElement>(null);
  const [sketching, setSketching] = useState<Media | null>(null);
  const send = async (files: FileList | File[] | null, fields: Record<string, string> = {}) => {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    for (const [i, file] of list.entries()) {
      setProgress({ done: i, total: list.length, pct: 0 });
      try {
        await upload(visitId, file, (pct) => setProgress({ done: i, total: list.length, pct }), fields);
      } catch (e) {
        setError(e as Error);
        break;
      }
    }
    setProgress(null);
    await queryClient.invalidateQueries({ queryKey: ['visit-media', visitId] });
  };

  const items = media.data?.media ?? [];
  return (
    <div className="stack">
      {canEdit && (
        <div className="media-actions">
          <input ref={photoInput} className="visually-hidden" type="file" accept="image/*" capture="environment" onChange={(e) => void send(e.currentTarget.files).then(() => (e.currentTarget.value = ''))} />
          <input ref={videoInput} className="visually-hidden" type="file" accept="video/*" capture="environment" onChange={(e) => void send(e.currentTarget.files).then(() => (e.currentTarget.value = ''))} />
          <input ref={galleryInput} className="visually-hidden" type="file" accept="image/*,video/*" multiple onChange={(e) => void send(e.currentTarget.files).then(() => (e.currentTarget.value = ''))} />
          <Button appearance="primary" onClick={() => photoInput.current?.click()} isDisabled={Boolean(progress)}>{v.takePhoto}</Button>
          <Button onClick={() => videoInput.current?.click()} isDisabled={Boolean(progress)}>{v.recordVideo}</Button>
          <input ref={panoInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void send(e.currentTarget.files, { pano: '1' }).then(() => (e.currentTarget.value = ''))} />
          <VoiceNote disabled={Boolean(progress)} onDone={(file) => send([file])} />
          <Button appearance="subtle" onClick={() => panoInput.current?.click()} isDisabled={Boolean(progress)} title={v.pano.hint}>{v.pano.add}</Button>
          <Button appearance="subtle" onClick={() => galleryInput.current?.click()} isDisabled={Boolean(progress)}>{v.fromGallery}</Button>
        </div>
      )}
      {progress && (
        <div className="upload-progress" role="status">
          <span>{v.uploading(progress.done + 1, progress.total)}</span>
          <progress className="bar-meter" max={100} value={progress.pct} aria-label={v.uploadProgress} />
        </div>
      )}
      <ErrorNotice error={error} />
      {items.some((m) => m.kind === 'audio') && (
        <ul className="voice-list">
          {items.filter((m) => m.kind === 'audio').map((m) => (
            <li key={m.id} className="voice-item">
              <span className="voice-label">{[v.voice.label, formatDateTime(m.createdAt), m.caption].filter(Boolean).join(' · ')}</span>
              <audio
                controls
                preload="metadata"
                src={mediaUrl(m.id)}
                // Recordings made in the browser (WebM) carry no length, so the player showed 0:00; seeking to the end finds it.
                onLoadedMetadata={(e) => {
                  const a = e.currentTarget;
                  if (a.duration === Infinity) {
                    a.currentTime = 1e101;
                    a.ontimeupdate = () => {
                      a.ontimeupdate = null;
                      a.currentTime = 0;
                    };
                  }
                }}
              />
              {canEdit && (
                <Button spacing="compact" appearance="subtle" onClick={async () => { await api(`/api/media/${m.id}`, { method: 'DELETE' }); await queryClient.invalidateQueries({ queryKey: ['visit-media', visitId] }); }}>
                  {labels.common.delete}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {items.length === 0 ? (
        <p className="muted">{v.noMedia}</p>
      ) : (
        <ul className="media-grid">
          {items.filter((m) => m.kind !== 'audio').map((m) => (
            <li key={m.id}>
              <button type="button" className="media-thumb" onClick={() => setViewing(m)} aria-label={m.caption ?? m.fileName}>
                {m.kind === 'photo' || m.kind === 'pano' ? (
                  <>
                    <img src={mediaUrl(m.id)} alt={m.caption ?? ''} loading="lazy" />
                    {m.kind === 'pano' && <span className="media-badge">{v.pano.badge}</span>}
                    {m.sketchOf && <span className="media-badge">{v.sketch.badge}</span>}
                  </>
                ) : (
                  <>
                    <video src={`${mediaUrl(m.id)}#t=0.5`} preload="metadata" muted playsInline />
                    <span className="media-badge">{v.video}</span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ModalTransition>
        {viewing && (
          <ModalDialog onClose={() => setViewing(null)} width="x-large">
            <ModalBody>
              <div className="media-view">
                {viewing.kind === 'pano' ? (
                  <PanoViewer src={mediaUrl(viewing.id)} alt={viewing.caption ?? v.pano.badge} />
                ) : viewing.kind === 'photo' ? (
                  <img src={mediaUrl(viewing.id)} alt={viewing.caption ?? ''} />
                ) : (
                  <video src={mediaUrl(viewing.id)} controls autoPlay playsInline />
                )}
              </div>
            </ModalBody>
            <ModalFooter>
              {canEdit && viewing.kind === 'photo' && (
                <Button onClick={() => { setSketching(viewing); setViewing(null); }}>{v.sketch.open}</Button>
              )}
              {canEdit && (
                <Button
                  appearance="subtle"
                  onClick={async () => {
                    await api(`/api/media/${viewing.id}`, { method: 'DELETE' });
                    setViewing(null);
                    await queryClient.invalidateQueries({ queryKey: ['visit-media', visitId] });
                  }}
                >
                  {labels.common.delete}
                </Button>
              )}
              <Button appearance="primary" onClick={() => setViewing(null)}>Close</Button>
            </ModalFooter>
          </ModalDialog>
        )}
      </ModalTransition>
      {sketching && (
        <SketchEditor
          src={mediaUrl(sketching.id)}
          onClose={() => setSketching(null)}
          onSave={async (png) => {
            const name = `${sketching.fileName.replace(/\.[^.]+$/, '')}-marked.png`;
            await upload(visitId, new File([png], name, { type: 'image/png' }), () => undefined, { sketchOf: sketching.id, ...(sketching.caption ? { caption: sketching.caption } : {}) });
            await queryClient.invalidateQueries({ queryKey: ['visit-media', visitId] });
            toast(v.sketch.saved);
            setSketching(null);
          }}
        />
      )}
    </div>
  );
}

/** Record a voice note with the phone's microphone (MediaRecorder), saved on the visit. */
function VoiceNote({ disabled, onDone }: { disabled: boolean; onDone: (file: File) => Promise<unknown> }) {
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const chunks = useRef<Blob[]>([]);
  useEffect(() => {
    if (!rec) return;
    const id = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [rec]);
  const start = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return setError(v.voice.cannot);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Chrome and Android record WebM; Safari and iPhone record MP4.
      const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((x) => MediaRecorder.isTypeSupported(x)) ?? '';
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data);
      };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = (r.mimeType || type || 'audio/webm').split(';')[0]!;
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        void onDone(new File(chunks.current, `voice-note-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${ext}`, { type: mime }));
      };
      r.start();
      setSecs(0);
      setRec(r);
    } catch {
      setError(v.voice.denied);
    }
  };
  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  return (
    <>
      {rec ? (
        <Button appearance="warning" onClick={() => { rec.stop(); setRec(null); }}>{`${v.voice.stop} · ${mmss}`}</Button>
      ) : (
        <Button onClick={() => void start()} isDisabled={disabled}>{v.voice.record}</Button>
      )}
      {rec && <span className="voice-live" role="status">{v.voice.recording(mmss)}</span>}
      {error && <p className="field-error">{error}</p>}
    </>
  );
}

