import { DxfPreview } from '../../components/DxfPreview';
import Button from '../../ui/Button';
import { PhoneIcon } from '../../ui/icons';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { formatSize, previewKind, revLabel } from '../../lib/documents';
import { formatDateTime, formatPhone } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.documents;

interface Shared {
  firm: { name: string; phone: string | null; email: string | null; website: string | null; address: string | null; hasLogo: boolean };
  document: {
    title: string;
    category: string;
    confirmation: string | null;
    status: string;
    revision: number;
    note: string | null;
    clientResponseBy: string | null;
    clientResponseNote: string | null;
    clientResponseAt: string | null;
  };
  file: { fileName: string; mimeType: string; sizeBytes: number; missing?: boolean };
}

/** The client's page: the revision the designer sent, with approve or ask for changes. No sign-in. */
export function SharedDocument() {
  const { token = '' } = useParams();
  const queryClient = useQueryClient();
  const base = `${API_URL}/api/public/documents/${encodeURIComponent(token)}`;
  const query = useQuery({
    queryKey: ['shared-doc', token],
    queryFn: async () => {
      const res = await fetch(base);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
        throw new Error((body.code === 'not_shared' || body.code === 'link_expired') && body.message ? body.message : res.status === 404 ? t.linkNotFound : labels.common.errorGeneric);
      }
      return (await res.json()) as Shared;
    },
    retry: false,
  });
  const [mode, setMode] = useState<'approved' | 'changes_requested' | null>(null);
  const [name, setName] = useState('');
  const [digits, setDigits] = useState('');
  const [note, setNote] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  if (query.isPending) return <Loading />;
  if (!query.data) {
    return (
      <div className="shared-page">
        <ErrorNotice error={query.error} />
      </div>
    );
  }
  const { firm, document: doc, file } = query.data;
  const kind = previewKind(file.mimeType, file.fileName);
  // Nobody can be asked to approve a drawing they cannot see.
  const open = doc.status === 'for_approval' && !file.missing;

  const respond = async () => {
    setError(null);
    setErrors({});
    setSending(true);
    try {
      const res = await fetch(`${base}/respond`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision: mode, name, phoneLast4: digits, note }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; fields?: Array<{ path: string; message: string }> };
      if (!res.ok) {
        if (body.fields?.length) setErrors(Object.fromEntries(body.fields.map((f) => [f.path, f.message])));
        else setError(new Error(body.message ?? labels.common.errorGeneric));
        return;
      }
      setDone(mode === 'approved' ? t.thanksApproved : t.thanksChanges);
      setMode(null);
      await queryClient.invalidateQueries({ queryKey: ['shared-doc', token] });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="shared-page">
      <header className="shared-brand">
        {firm.hasLogo && <img className="shared-logo" src={`${base}/logo`} alt="" />}
        <div>
          <p className="shared-firm">{firm.name}</p>
          <p className="muted">{[firm.phone ? formatPhone(firm.phone) : null, firm.email, firm.website].filter(Boolean).join(' · ')}</p>
          {firm.address && <p className="muted">{firm.address}</p>}
        </div>
      </header>
      <header className="shared-head">
        <h1 className="shared-title">{doc.title}</h1>
        <p className="muted">{[t.categories[doc.category], revLabel(doc.revision), file.fileName, formatSize(file.sizeBytes)].filter(Boolean).join(' · ')}</p>
      </header>
      {doc.note && (
        <section className="panel">
          <h2 className="shared-subtitle">{t.whatChanged}</h2>
          <p className="prewrap-inline">{doc.note}</p>
        </section>
      )}
      {file.missing ? (
        <SectionMessage appearance="warning">
          <p>{t.clientFileMissing(firm.name)}</p>
        </SectionMessage>
      ) : (
        <>
        <div className="quick-actions">
          <a className="doc-action" href={`${base}/file/${doc.revision}`} target="_blank" rel="noopener noreferrer">{t.open}</a>
          <a className="doc-action" href={`${base}/file/${doc.revision}?download=1`}>{t.download}</a>
        </div>
        <div className="doc-preview-panel panel">
          {kind === 'pdf' && (
            <>
              <iframe className="doc-preview" src={`${base}/file/${doc.revision}`} title={doc.title} />
              <p className="doc-preview-phone muted">{t.pdfOnPhone}</p>
            </>
          )}
          {kind === 'image' && <img className="doc-preview-image" src={`${base}/file/${doc.revision}`} alt={doc.title} />}
          {kind === 'dxf' && <DxfPreview url={`${base}/file/${doc.revision}`} />}
          {kind === 'dwg' && <DxfPreview url={`${base}/file/${doc.revision}?as=dxf`} />}
          {kind === 'video' && <video className="doc-preview-image" src={`${base}/file/${doc.revision}`} controls playsInline />}
          {!kind && <p className="muted">{t.noPreview}</p>}
        </div>
        </>
      )}
      {done && (
        <SectionMessage appearance="success">
          <p>{done}</p>
        </SectionMessage>
      )}
      {!open && !done && doc.clientResponseAt && (
        <SectionMessage appearance={doc.status === 'approved' ? 'success' : 'information'}>
          <p>
            {doc.status === 'approved'
              ? t.revApproved(revLabel(doc.revision), doc.clientResponseBy ?? '', formatDateTime(doc.clientResponseAt))
              : t.revChanges(revLabel(doc.revision), doc.clientResponseBy ?? '', formatDateTime(doc.clientResponseAt))}
          </p>
          {doc.status !== 'approved' && <p>{t.answered}</p>}
        </SectionMessage>
      )}
      {open && (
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
              {mode === 'approved' && doc.confirmation && <p className="confirm-words">{doc.confirmation}</p>}
              <TextField id="sd-name" label={t.yourName} required value={name} onChange={setName} error={errors.name} autoComplete="name" />
              <TextField
                id="sd-digits"
                label={t.phoneLast4}
                required
                inputMode="numeric"
                value={digits}
                onChange={(v) => setDigits(v.replace(/\D/g, '').slice(0, 4))}
                error={errors.phoneLast4}
                hint={t.phoneLast4Hint}
              />
              {mode === 'changes_requested' && <TextAreaField id="sd-note" label={t.whatToChange} required value={note} onChange={setNote} error={errors.note} />}
              <div className="quick-actions">
                <Button appearance="subtle" onClick={() => setMode(null)}>{labels.common.cancel}</Button>
                <Button type="submit" appearance="primary" isLoading={sending}>{mode === 'approved' ? t.approve : t.submit}</Button>
              </div>
            </form>
          )}
        </section>
      )}
      {firm.phone && (
        <div className="quick-actions">
          <a className="doc-action" href={`tel:${firm.phone}`}><PhoneIcon label="" color="currentColor" />{`${t.call} ${firm.name}`}</a>
        </div>
      )}
    </div>
  );
}
