import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading } from '../../components/common';
import { TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { formatDate } from '../../lib/leads';
import { labels, language, setLanguage } from '../../labels';

const t = labels.snagPublic;
const pt = labels.ptools;

interface Item {
  id: string;
  number: number;
  title: string;
  description: string | null;
  location: string | null;
  priority: 'low' | 'medium' | 'high';
  dueDate: string | null;
  status: 'open' | 'ready_for_review' | 'closed';
  photoId: string | null;
  fixPhotoId: string | null;
  fixedNote: string | null;
}
interface Data {
  firm: string;
  project: string;
  contractor: string;
  address: string | null;
  items: Item[];
}

/** A contractor's snags on one project, opened from WhatsApp: fix, photograph, mark fixed. No sign-in. */
export function SnagFixPage() {
  const { token = '' } = useParams();
  const base = `${API_URL}/api/public/snags/${encodeURIComponent(token)}`;
  const q = useQuery({
    queryKey: ['public-snags', token],
    queryFn: async () => {
      const res = await fetch(base);
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.message ?? labels.common.errorGeneric);
      return body as Data;
    },
    retry: false,
  });
  if (q.isPending) return <div className="booking"><Loading /></div>;
  if (!q.data) return <div className="booking"><ErrorNotice error={q.error} /></div>;
  const d = q.data;
  return (
    <div className="booking">
      <header className="booking-head">
        <span>
          <Button appearance="subtle" spacing="compact" onClick={() => setLanguage(language === 'hi' ? 'en' : 'hi')}>
            {labels.language.switchTo}
          </Button>
        </span>
        <p className="muted">{t.from(d.firm, d.project)}</p>
        <h1 className="booking-title">{t.title(d.contractor)}</h1>
        {d.address && <p className="muted">{d.address}</p>}
        <p>{t.intro}</p>
      </header>
      {d.items.length === 0 ? (
        <SectionMessage appearance="success">
          <p>{t.none}</p>
        </SectionMessage>
      ) : (
        <ul className="tool-list">
          {d.items.map((x) => (
            <SnagRow key={x.id} base={base} item={x} onDone={() => q.refetch()} />
          ))}
        </ul>
      )}
    </div>
  );
}

function SnagRow({ base, item: x, onDone }: { base: string; item: Item; onDone: () => Promise<unknown> }) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const fixed = x.status === 'ready_for_review';
  return (
    <li className="tool-row">
      <span className="tool-main stack-sm">
        <span className="strong">{`#${x.number} ${x.title}`}</span>
        <span className="muted">{[x.location, pt.priorities[x.priority], x.dueDate ? t.due(formatDate(x.dueDate)) : null].filter(Boolean).join(' · ')}</span>
        {x.description && <span className="pre-wrap">{x.description}</span>}
        {x.photoId && <img className="snag-thumb" src={`${base}/photos/${x.photoId}`} alt={t.photo} loading="lazy" />}
        {fixed ? (
          <>
            <Lozenge appearance="inprogress">{t.fixed}</Lozenge>
            {x.fixPhotoId && <img className="snag-thumb" src={`${base}/photos/${x.fixPhotoId}`} alt={t.takePhoto} loading="lazy" />}
          </>
        ) : (
          <span className="stack-sm">
            <ErrorNotice error={error} />
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="visually-hidden" aria-label={`${t.takePhoto} #${x.number}`} onChange={(e) => setFile(e.currentTarget.files?.[0] ?? null)} />
            <span className="quick-actions">
              <Button onClick={() => fileRef.current?.click()}>{t.takePhoto}</Button>
              {file && <span className="muted">{file.name}</span>}
            </span>
            <TextField id={`snag-note-${x.id}`} label={t.note} value={note} onChange={setNote} />
            <span>
              <Button
                appearance="primary"
                isLoading={busy}
                onClick={async () => {
                  if (!file) return setError(new Error(t.needPhoto));
                  setBusy(true);
                  setError(null);
                  try {
                    const form = new FormData();
                    form.append('note', note);
                    form.append('file', file);
                    const res = await fetch(`${base}/items/${x.id}/fixed`, { method: 'POST', body: form });
                    const body = await res.json().catch(() => null);
                    if (!res.ok) throw new Error(body?.message ?? labels.common.errorGeneric);
                    await onDone();
                  } catch (err) {
                    setError(err as Error);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t.markFixed}
              </Button>
            </span>
          </span>
        )}
      </span>
    </li>
  );
}
