import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { formatSize, previewKind, revLabel } from '../../lib/documents';
import { labels } from '../../labels';

const t = labels.documents;

interface Shared {
  firm: string;
  document: { title: string; category: string; status: string; revision: number; clientResponseBy: string | null };
  file: { fileName: string; mimeType: string; sizeBytes: number };
}

/** The client's page: view the current revision and approve it or ask for changes. No sign-in. */
export function SharedDocument() {
  const { token = '' } = useParams();
  const queryClient = useQueryClient();
  const base = `${API_URL}/api/public/documents/${encodeURIComponent(token)}`;
  const query = useQuery({
    queryKey: ['shared-doc', token],
    queryFn: async () => {
      const res = await fetch(base);
      if (!res.ok) throw new Error(res.status === 404 ? t.linkNotFound : labels.common.errorGeneric);
      return (await res.json()) as Shared;
    },
    retry: false,
  });
  const [mode, setMode] = useState<'approved' | 'changes_requested' | null>(null);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (query.isPending) return <Loading />;
  if (!query.data) {
    return (
      <div className="shared-page">
        <ErrorNotice error={query.error} />
      </div>
    );
  }
  const { firm, document: doc, file } = query.data;
  const kind = previewKind(file.mimeType);

  const respond = async () => {
    setError(null);
    setErrors({});
    const res = await fetch(`${base}/respond`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ decision: mode, name, note }) });
    const body = (await res.json().catch(() => ({}))) as { message?: string; fields?: Array<{ path: string; message: string }> };
    if (!res.ok) {
      if (body.fields?.length) setErrors(Object.fromEntries(body.fields.map((f) => [f.path, f.message])));
      setError(new Error(body.message ?? labels.common.errorGeneric));
      return;
    }
    setDone(mode === 'approved' ? t.thanksApproved : t.thanksChanges);
    setMode(null);
    await queryClient.invalidateQueries({ queryKey: ['shared-doc', token] });
  };

  return (
    <div className="shared-page">
      <header className="shared-head">
        <p className="muted">{t.sharedBy(firm)}</p>
        <h1 className="shared-title">{doc.title}</h1>
        <p className="muted">{[t.categories[doc.category], revLabel(doc.revision), file.fileName, formatSize(file.sizeBytes)].filter(Boolean).join(' · ')}</p>
      </header>
      <div className="quick-actions">
        <a className="doc-action" href={`${base}/file`} target="_blank" rel="noopener noreferrer">{t.open}</a>
        <a className="doc-action" href={`${base}/file?download=1`}>{t.download}</a>
      </div>
      <div className="doc-preview-panel panel">
        {kind === 'pdf' && (
          <>
            <iframe className="doc-preview" src={`${base}/file`} title={doc.title} />
            <p className="doc-preview-phone muted">{t.pdfOnPhone}</p>
          </>
        )}
        {kind === 'image' && <img className="doc-preview-image" src={`${base}/file`} alt={doc.title} />}
        {kind === 'video' && <video className="doc-preview-image" src={`${base}/file`} controls playsInline />}
        {!kind && <p className="muted">{t.noPreview}</p>}
      </div>
      {done && (
        <SectionMessage appearance="success">
          <p>{done}</p>
        </SectionMessage>
      )}
      {doc.status === 'approved' ? (
        !done && (
          <SectionMessage appearance="success">
            <p>{t.alreadyApproved(doc.clientResponseBy ?? '')}</p>
          </SectionMessage>
        )
      ) : (
        <section className="panel shared-respond">
          <ErrorNotice error={error} />
          {!mode ? (
            <div className="quick-actions">
              <Button appearance="primary" onClick={() => setMode('approved')}>{t.approve}</Button>
              <Button onClick={() => setMode('changes_requested')}>{t.askChanges}</Button>
            </div>
          ) : (
            <form
              className="form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void respond();
              }}
            >
              <TextField id="sd-name" label={t.yourName} required value={name} onChange={setName} error={errors.name} autoComplete="name" />
              {mode === 'changes_requested' && <TextAreaField id="sd-note" label={t.whatToChange} required value={note} onChange={setNote} error={errors.note} />}
              <div className="quick-actions">
                <Button type="submit" appearance="primary">{mode === 'approved' ? t.approve : t.submit}</Button>
                <Button appearance="subtle" onClick={() => setMode(null)}>{labels.common.cancel}</Button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
