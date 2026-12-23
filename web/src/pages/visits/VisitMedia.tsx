import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalTransition } from '../../ui/Window';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { PanoViewer } from '../../components/media/Viewers';
import { toast } from '../../components/Toast';
import { formatDateTime } from '../../lib/leads';
import { SketchEditor } from './SketchEditor';
import { ErrorNotice, Panel, useConfirm } from '../../components/common';
import { MenuButton } from '../../components/MenuButton';
import { useIsMobile } from '../../shell/use-is-mobile';
import { AddIcon, CameraIcon, GlobeIcon, ImageIcon, MicIcon, VideoIcon } from '../../ui/icons';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import Lozenge from '../../components/Lozenge';
import { openWaitingList, saveFileToPhone, SendMark } from '../../components/WaitingList';
import { flush, mediaChange, NotSavedError, putOnPhone, startRecording, usePhoneFile, useVisitChanges } from '../../lib/outbox';
import { markOf, removeAtVisit, type Mark, type VisitRef } from '../../lib/visit-changes';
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
  /** Set while the file, or its delete, is still on this phone. */
  mark?: Mark;
  percent?: number;
  gone?: boolean;
  itemId?: string;
}

const mediaUrl = (id: string) => `${API_URL}/api/media/${id}?ws=${activeWorkspace.get() ?? ''}`;

const MB = 1024 * 1024;
/** Said before the file is kept on the phone, not after a long upload is refused. */
function tooLarge(file: File, pano: boolean) {
  const photo = file.type.startsWith('image/');
  if (file.size <= (photo ? (pano ? 60 : 20) : 200) * MB) return null;
  return photo ? (pano ? v.checkBeforeFile.pano : v.checkBeforeFile.photo) : v.checkBeforeFile.video;
}

export function VisitMedia({ visit, canEdit }: { visit: VisitRef; canEdit: boolean }) {
  const visitId = visit.id;
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  /** A file the phone had no room to keep: the person can still save it elsewhere. */
  const [unsaved, setUnsaved] = useState<File | null>(null);
  const [viewing, setViewing] = useState<Media | null>(null);
  const media = useQuery({ queryKey: ['visit-media', visitId], queryFn: () => api<{ media: Media[] }>(`/api/site-visits/${visitId}/media`) });
  const changes = useVisitChanges(visitId);

  const panoInput = useRef<HTMLInputElement>(null);
  const voice = useVoiceNote(visit);
  const isMobile = useIsMobile();
  const [sketching, setSketching] = useState<Media | null>(null);
  const add = async (file: File, fields: Record<string, string> = {}, needs?: string[]) => {
    const id = crypto.randomUUID();
    await putOnPhone(mediaChange(visitId, visit.name, id, fields.caption ?? file.name, needs), { file, fields: { id, ...fields } });
  };
  const send = async (files: FileList | File[] | null, fields: Record<string, string> = {}) => {
    if (!files?.length) return;
    setError(null);
    setUnsaved(null);
    setBusy(true);
    // All of them are on the phone before the first is sent.
    for (const file of Array.from(files)) {
      const large = tooLarge(file, fields.pano === '1');
      try {
        if (large) throw new Error(large);
        await add(file, fields);
      } catch (e) {
        setError(e as Error);
        if (e instanceof NotSavedError) setUnsaved(file);
        break;
      }
    }
    setBusy(false);
    void flush();
  };
  /** Clears the field after, so the same file can be picked again. */
  const pick = (field: HTMLInputElement, fields?: Record<string, string>) => void send(field.files, fields).then(() => (field.value = ''));
  const [askConfirm, confirmDialog] = useConfirm();
  /** A photo, video or voice note cannot be had again once the visit is over, so deleting asks. */
  const remove = async (m: Media) => {
    if (!(await askConfirm({ title: v.askDeleteFile[m.kind], body: v.askDeleteFileBody, action: labels.common.delete, danger: true }))) return;
    await removeAtVisit(visit, { kind: 'media.delete', method: 'DELETE', path: `/api/media/${m.id}`, about: m.caption ?? m.fileName, key: `media:${m.id}` }).catch((e: Error) => setError(e));
  };

  // What ArchCRM has, less what was deleted here, then what is still on this phone.
  const saved = (media.data?.media ?? []).map((m): Media => {
    const del = changes.find((c) => c.kind === 'media.delete' && c.key === `media:${m.id}`);
    return { ...m, mark: del && markOf(del), gone: Boolean(del && del.state === 'waiting') };
  });
  const onPhone = changes
    .filter((c) => c.kind === 'media.add' && c.file && !saved.some((m) => m.id === c.file!.fields.id))
    .map((c): Media => {
      const f = c.file!;
      return {
        id: f.fields.id!,
        itemId: c.id,
        kind: f.fields.pano ? 'pano' : f.type.startsWith('audio/') ? 'audio' : f.type.startsWith('video/') ? 'video' : 'photo',
        sketchOf: f.fields.sketchOf ?? null,
        fileName: f.name,
        mimeType: f.type,
        sizeBytes: f.size,
        caption: f.fields.caption ?? null,
        createdAt: new Date(c.at).toISOString(),
        mark: markOf(c),
        percent: c.sending ? c.percent : undefined,
      };
    });
  const items = [...saved.filter((m) => !m.gone), ...onPhone];
  const adding = canEdit && (
    <span className="hstack">
      {/* On a phone the camera is the reason you are here; at a desk there is no camera, only files. */}
      {isMobile && <Button spacing="compact" iconBefore={CameraIcon} onClick={() => photoInput.current?.click()} isDisabled={busy}>{v.takePhoto}</Button>}
      {voice.recording ? (
        <Button spacing="compact" appearance="warning" onClick={voice.stop}>{`${v.voice.stop} · ${voice.time}`}</Button>
      ) : (
        <MenuButton
          label={v.addMedia}
          iconBefore={AddIcon}
          isDisabled={busy}
          items={[
            isMobile && { label: v.recordVideo, icon: VideoIcon, onClick: () => videoInput.current?.click() },
            { label: isMobile ? v.fromGallery : v.uploadMedia, icon: ImageIcon, onClick: () => galleryInput.current?.click() },
            { label: v.voice.record, icon: MicIcon, onClick: voice.start },
            { label: v.pano.add, icon: GlobeIcon, onClick: () => panoInput.current?.click() },
          ]}
        />
      )}
    </span>
  );
  return (
    <Panel title={v.media} actions={adding}>
      <input ref={photoInput} className="visually-hidden" tabIndex={-1} aria-hidden="true" type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.currentTarget)} />
      <input ref={videoInput} className="visually-hidden" tabIndex={-1} aria-hidden="true" type="file" accept="video/*" capture="environment" onChange={(e) => pick(e.currentTarget)} />
      <input ref={galleryInput} className="visually-hidden" tabIndex={-1} aria-hidden="true" type="file" accept="image/*,video/*" multiple onChange={(e) => pick(e.currentTarget)} />
      <input ref={panoInput} className="visually-hidden" tabIndex={-1} aria-hidden="true" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => pick(e.currentTarget, { pano: '1' })} />
    <div className="stack">
      {voice.error && <p className="field-error" role="alert">{voice.error}</p>}
      <ErrorNotice error={error} />
      {unsaved && (
        <div className="unsaved-file">
          <span>{unsaved.name}</span>
          <Button onClick={() => void saveFileToPhone(unsaved)}>{labels.offline.list.saveFile}</Button>
        </div>
      )}
      {items.some((m) => m.kind === 'audio') && (
        <ul className="voice-list">
          {items.filter((m) => m.kind === 'audio').map((m) => (
            <li key={m.id} className="voice-item">
              <span className="voice-label">{[v.voice.label, formatDateTime(m.createdAt), m.caption].filter(Boolean).join(' · ')}</span>
              <VoicePlayer media={m} />
              <SendMark mark={m.mark} />
              {canEdit && (
                <Button spacing="compact" appearance="subtle" onClick={() => void remove(m)}>
                  {labels.common.delete}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {items.length === 0 ? (
        !canEdit && <p className="muted">{v.noMedia}</p>
      ) : (
        <ul className="media-grid">
          {items.filter((m) => m.kind !== 'audio').map((m) => (
            <li key={m.id}>
              <Thumb media={m} onOpen={() => setViewing(m)} />
            </li>
          ))}
        </ul>
      )}
      {confirmDialog}
      <ModalTransition>
        {viewing && (
          <ModalDialog onClose={() => setViewing(null)} width="x-large">
            <ModalBody>
              <FullView media={viewing} />
            </ModalBody>
            <ModalFooter>
              {canEdit && viewing.kind === 'photo' && (
                <Button onClick={() => { setSketching(viewing); setViewing(null); }}>{v.sketch.open}</Button>
              )}
              {canEdit && (
                <Button
                  appearance="subtle"
                  onClick={() => {
                    void remove(viewing);
                    setViewing(null);
                  }}
                >
                  {labels.common.delete}
                </Button>
              )}
              <Button appearance="primary" onClick={() => setViewing(null)}>{labels.common.close}</Button>
            </ModalFooter>
          </ModalDialog>
        )}
      </ModalTransition>
      {sketching && (
        <MarkUp
          media={sketching}
          onClose={() => setSketching(null)}
          onSave={async (png) => {
            const name = `${sketching.fileName.replace(/\.[^.]+$/, '')}-marked.png`;
            await add(new File([png], name, { type: 'image/png' }), { sketchOf: sketching.id, ...(sketching.caption ? { caption: sketching.caption } : {}) }, [`media:${sketching.id}`]);
            void flush();
            toast(v.sketch.saved);
            setSketching(null);
          }}
        />
      )}
    </div>
    </Panel>
  );
}

/** Where to show a file from: this phone until it is sent, ArchCRM after. */
function useMediaSrc(m: Media) {
  const local = usePhoneFile(m.itemId ?? null);
  return m.itemId ? local : mediaUrl(m.id);
}

function MarkUp({ media, onSave, onClose }: { media: Media; onSave: (png: Blob) => Promise<void>; onClose: () => void }) {
  const src = useMediaSrc(media);
  return src ? <SketchEditor src={src} onSave={onSave} onClose={onClose} /> : null;
}

function Thumb({ media: m, onOpen }: { media: Media; onOpen: () => void }) {
  const src = useMediaSrc(m);
  const state = m.mark && (m.mark === 'sending' && m.percent != null ? `${labels.offline.marks.sending} ${m.percent}%` : labels.offline.marks[m.mark]);
  const stuck = m.mark === 'failed' || m.mark === 'conflict';
  return (
    <button type="button" className="media-thumb" onClick={stuck ? openWaitingList : onOpen} aria-label={[m.caption ?? m.fileName, state].filter(Boolean).join(', ')}>
      {m.kind === 'video' ? (
        <>
          {src && <video src={`${src}#t=0.5`} preload="metadata" muted playsInline />}
          <span className="media-badge">{v.video}</span>
        </>
      ) : (
        <>
          {src && <img src={src} alt={m.caption ?? ''} loading="lazy" />}
          {m.kind === 'pano' && <span className="media-badge">{v.pano.badge}</span>}
          {m.sketchOf && <span className="media-badge">{v.sketch.badge}</span>}
        </>
      )}
      {state && (
        <span className="media-state">
          <Lozenge appearance={stuck ? 'removed' : m.mark === 'sending' ? 'inprogress' : 'default'}>{state}</Lozenge>
        </span>
      )}
    </button>
  );
}

function FullView({ media: m }: { media: Media }) {
  const src = useMediaSrc(m);
  if (!src) return null;
  return (
    <div className="media-view">
      {m.kind === 'pano' ? <PanoViewer src={src} alt={m.caption ?? v.pano.badge} /> : m.kind === 'photo' ? <img src={src} alt={m.caption ?? ''} /> : <video src={src} controls autoPlay playsInline />}
    </div>
  );
}

function VoicePlayer({ media: m }: { media: Media }) {
  const src = useMediaSrc(m);
  return (
              <audio
                controls
                preload="metadata"
                src={src ?? undefined}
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
  );
}

/**
 * Record a voice note with the phone's microphone (MediaRecorder). The sound is written to the phone every few seconds
 * while it is recorded, so closing the app part way keeps what was said until then.
 */
function useVoiceNote(visit: VisitRef) {
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!rec) return;
    const id = setInterval(() => setSecs((x) => x + 1), 1000);
    // Leaving the page ends the recording and keeps it.
    return () => {
      clearInterval(id);
      if (rec.state !== 'inactive') rec.stop();
    };
  }, [rec]);
  const start = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return setError(v.voice.cannot);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setError(v.voice.denied);
    }
    try {
      // Chrome and Android record WebM; Safari and iPhone record MP4.
      const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((x) => MediaRecorder.isTypeSupported(x)) ?? '';
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const kept = await startRecording({ visitId: visit.id, visitName: visit.name, type: (r.mimeType || type || 'audio/webm').split(';')[0]! });
      r.ondataavailable = (e) => {
        if (e.data.size) kept.add(e.data);
      };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        kept
          .finish()
          .then(flush)
          .catch((e: Error) => setError(e.message));
      };
      r.start(3000);
      setSecs(0);
      setRec(r);
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      setError(e instanceof NotSavedError ? e.message : v.voice.cannot);
    }
  };
  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  return { recording: Boolean(rec), time: mmss, error, start: () => void start(), stop: () => { rec?.stop(); setRec(null); } };
}
