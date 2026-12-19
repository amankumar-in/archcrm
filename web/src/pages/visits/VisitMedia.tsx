import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalTransition } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ErrorNotice } from '../../components/common';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import { labels } from '../../labels';

const v = labels.visits;

interface Media {
  id: string;
  kind: 'photo' | 'video';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  caption: string | null;
  createdAt: string;
}

const mediaUrl = (id: string) => `${API_URL}/api/media/${id}?ws=${activeWorkspace.get() ?? ''}`;

/** Upload one file with progress (fetch has no upload progress, so XHR). */
function upload(visitId: string, file: File, onProgress: (pct: number) => void) {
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

  const send = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    for (const [i, file] of list.entries()) {
      setProgress({ done: i, total: list.length, pct: 0 });
      try {
        await upload(visitId, file, (pct) => setProgress({ done: i, total: list.length, pct }));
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
      {items.length === 0 ? (
        <p className="muted">{v.noMedia}</p>
      ) : (
        <ul className="media-grid">
          {items.map((m) => (
            <li key={m.id}>
              <button type="button" className="media-thumb" onClick={() => setViewing(m)} aria-label={m.caption ?? m.fileName}>
                {m.kind === 'photo' ? (
                  <img src={mediaUrl(m.id)} alt={m.caption ?? ''} loading="lazy" />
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
                {viewing.kind === 'photo' ? <img src={mediaUrl(viewing.id)} alt={viewing.caption ?? ''} /> : <video src={mediaUrl(viewing.id)} controls autoPlay playsInline />}
              </div>
            </ModalBody>
            <ModalFooter>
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
    </div>
  );
}
