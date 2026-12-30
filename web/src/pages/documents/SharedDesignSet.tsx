import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { labels } from '../../labels';
import { previewKind } from '../../lib/documents';
import Button from '../../ui/Button';

const t = labels.documents;

interface Shared {
  firm: { name: string; phone: string | null };
  confirmation: string;
  files: Array<{ id: string; title: string; category: string; status: string; fileName: string; mimeType: string; missing: boolean }>;
}

/** The client's page for several designs sent together: look through them, then answer once. No sign-in. */
export function SharedDesignSet() {
  const { token = '' } = useParams();
  const queryClient = useQueryClient();
  const base = `${API_URL}/api/public/design-sets/${encodeURIComponent(token)}`;
  const query = useQuery({
    queryKey: ['shared-set', token],
    queryFn: async () => {
      const res = await fetch(base);
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { message?: string }).message ?? t.linkNotFound);
      return (await res.json()) as Shared;
    },
    retry: false,
  });
  const [mode, setMode] = useState<'approved' | 'changes_requested' | null>(null);
  const [name, setName] = useState('');
  const [digits, setDigits] = useState('');
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (query.isPending) return <Loading />;
  if (!query.data) return <div className="shared-page"><ErrorNotice error={query.error} /></div>;
  const { firm, files } = query.data;
  const open = files.some((f) => f.status === 'for_approval') && files.every((f) => !f.missing);

  const respond = async () => {
    setError(null);
    setErrors({});
    const res = await fetch(`${base}/respond`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ decision: mode, name, phoneLast4: digits, note }) });
    const body = (await res.json().catch(() => ({}))) as { message?: string; fields?: Array<{ path: string; message: string }> };
    if (!res.ok) {
      if (body.fields?.length) setErrors(Object.fromEntries(body.fields.map((f) => [f.path, f.message])));
      else setError(new Error(body.message ?? labels.common.errorGeneric));
      return;
    }
    setDone(true);
    setMode(null);
    await queryClient.invalidateQueries({ queryKey: ['shared-set', token] });
  };

  return (
    <div className="shared-page">
      <header className="shared-head">
        <h1 className="shared-title">{t.setHead(firm.name)}</h1>
      </header>
      {files.map((f) => {
        const url = `${base}/file/${f.id}`;
        return (
          <section key={f.id} className="panel doc-preview-panel">
            <h2 className="shared-subtitle">{f.title}</h2>
            <p className="muted">{[t.categories[f.category], t.status[f.status]].filter(Boolean).join(' · ')}</p>
            {previewKind(f.mimeType, f.fileName) === 'image' && !f.missing && <img className="doc-preview-image" src={url} alt={f.title} />}
            <a className="doc-action" href={url} target="_blank" rel="noopener noreferrer">{t.open}</a>
          </section>
        );
      })}
      {done && <SectionMessage appearance="success"><p>{t.setDone}</p></SectionMessage>}
      {open && !done && (
        <section className="panel stack-sm">
          {mode === null ? (
            <div className="quick-actions">
              <Button appearance="primary" onClick={() => setMode('approved')}>{t.setApprove}</Button>
              <Button onClick={() => setMode('changes_requested')}>{t.setChanges}</Button>
            </div>
          ) : (
            <form className="stack-sm" onSubmit={(e) => { e.preventDefault(); void respond(); }}>
              <ErrorNotice error={error} />
              {mode === 'approved' && <p>{query.data.confirmation}</p>}
              {mode === 'changes_requested' && <TextAreaField id="review-note" label={t.checkWhat} value={note} onChange={setNote} error={errors.note} />}
              <TextField id="set-name" label={labels.questionnaire.yourName} value={name} onChange={setName} error={errors.name} />
              <TextField id="set-digits" label={t.phoneLast4} value={digits} onChange={setDigits} error={errors.phoneLast4} />
              <div className="quick-actions">
                <Button type="submit" appearance="primary">{mode === 'approved' ? t.setApprove : t.setChanges}</Button>
                <Button appearance="subtle" onClick={() => setMode(null)}>{labels.common.cancel}</Button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
