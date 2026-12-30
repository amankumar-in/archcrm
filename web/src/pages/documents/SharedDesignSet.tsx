import Lozenge from '@atlaskit/lozenge';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { FileView } from '../../components/FileView';
import { API_URL } from '../../config';
import { labels } from '../../labels';
import { revLabel } from '../../lib/documents';
import { formatDate, formatDateTime, formatPhone } from '../../lib/leads';
import Button from '../../ui/Button';

const t = labels.documents;
type Decision = 'approved' | 'changes_requested';

interface SharedFile { id: string; title: string; category: string; revision: number; sentAt: string | null; note: string | null; status: string; answeredBy: string | null; answeredAt: string | null; answeredNote: string | null; fileName: string; mimeType: string; missing: boolean }
interface Shared {
  firm: { name: string; phone: string | null; email: string | null; website: string | null; address: string | null; hasLogo: boolean };
  client: string | null;
  confirmation: string;
  files: SharedFile[];
}

/** The client's page for designs sent together: each one large, approved or sent back on its own. No sign-in. */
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
  const [choice, setChoice] = useState<Record<string, Decision>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [name, setName] = useState('');
  const [digits, setDigits] = useState('');
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (query.isPending) return <Loading />;
  if (!query.data) return <div className="shared-page"><ErrorNotice error={query.error} /></div>;
  const { firm, client, files } = query.data;
  const waiting = files.filter((f) => f.status === 'for_approval' && !f.missing);
  const picked = waiting.filter((f) => choice[f.id]);
  const approving = picked.filter((f) => choice[f.id] === 'approved').length;

  const respond = async () => {
    setError(null);
    setErrors({});
    setSending(true);
    try {
      const res = await fetch(`${base}/respond`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, phoneLast4: digits, answers: picked.map((f) => ({ id: f.id, decision: choice[f.id], note: notes[f.id] })) }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; fields?: Array<{ path: string; message: string }> };
      if (!res.ok) {
        const fields = Object.fromEntries((body.fields ?? []).map((f) => [f.path, f.message]));
        setErrors(fields);
        if (!fields.name && !fields.phoneLast4) setError(new Error(fields.note ?? body.message ?? labels.common.errorGeneric));
        return;
      }
      setDone(true);
      setChoice({});
      await queryClient.invalidateQueries({ queryKey: ['shared-set', token] });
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
        <h1 className="shared-title">{client ? t.setFor(client) : t.setHead(firm.name)}</h1>
        {waiting.length > 0 && <p className="muted">{t.setLead}</p>}
      </header>
      {done && <SectionMessage appearance="success"><p>{t.setDone}</p></SectionMessage>}
      {files.map((f) => {
        const url = `${base}/file/${f.id}`;
        const open = waiting.includes(f);
        return (
          <section key={f.id} className="panel stack-sm">
            <div>
              <h2 className="shared-subtitle">{f.title}</h2>
              <p className="muted">{[t.categories[f.category], revLabel(f.revision), f.sentAt && t.setSentOn(formatDate(f.sentAt))].filter(Boolean).join(' · ')}</p>
            </div>
            {f.note && <p className="prewrap-inline">{f.note}</p>}
            {f.missing ? (
              <SectionMessage appearance="warning"><p>{t.clientFileMissing(firm.name)}</p></SectionMessage>
            ) : (
              <>
                <FileView url={url} dxfUrl={`${url}?as=dxf`} mimeType={f.mimeType} fileName={f.fileName} title={f.title} />
                <div className="quick-actions">
                  <a className="doc-action" href={url} target="_blank" rel="noopener noreferrer">{t.open}</a>
                  <a className="doc-action" href={`${url}?download=1`}>{t.download}</a>
                </div>
              </>
            )}
            {open && (
              <div className="stack-sm set-decide">
                <div className="quick-actions" role="group" aria-label={`${t.setDecide}: ${f.title}`}>
                  <Button appearance={choice[f.id] === 'approved' ? 'primary' : 'default'} aria-pressed={choice[f.id] === 'approved'} onClick={() => setChoice({ ...choice, [f.id]: 'approved' })}>{t.setApprove}</Button>
                  <Button appearance={choice[f.id] === 'changes_requested' ? 'primary' : 'default'} aria-pressed={choice[f.id] === 'changes_requested'} onClick={() => setChoice({ ...choice, [f.id]: 'changes_requested' })}>{t.setChanges}</Button>
                </div>
                {choice[f.id] === 'changes_requested' && <TextAreaField id={`note-${f.id}`} label={t.whatToChange} required value={notes[f.id] ?? ''} onChange={(v) => setNotes({ ...notes, [f.id]: v })} />}
              </div>
            )}
            {!open && f.answeredAt && (
              <p>
                <Lozenge appearance={f.status === 'approved' ? 'success' : 'moved'}>{t.status[f.status]}</Lozenge> <span className="muted">{[f.answeredBy, formatDateTime(f.answeredAt)].filter(Boolean).join(' · ')}</span>
                {f.answeredNote && <span className="prewrap-inline">{` ${f.answeredNote}`}</span>}
              </p>
            )}
          </section>
        );
      })}
      {waiting.length > 0 && (
        <form className="panel form shared-respond" noValidate onSubmit={(e) => { e.preventDefault(); void respond(); }}>
          <div className="quick-actions">
            <Button onClick={() => setChoice(Object.fromEntries(waiting.map((f) => [f.id, 'approved' as const])))}>{t.setApproveAll}</Button>
            <span className="muted">{t.setTally(approving, picked.length - approving, waiting.length - picked.length)}</span>
          </div>
          {picked.length > 0 && (
            <>
              <ErrorNotice error={error} />
              {approving > 0 && <p className="confirm-words">{query.data.confirmation}</p>}
              <TextField id="set-name" label={t.yourName} required value={name} onChange={setName} error={errors.name} autoComplete="name" />
              <TextField id="set-digits" label={t.phoneLast4} required inputMode="numeric" value={digits} onChange={(v) => setDigits(v.replace(/\D/g, '').slice(0, 4))} error={errors.phoneLast4} hint={t.phoneLast4Hint} />
              <div className="quick-actions">
                <Button type="submit" appearance="primary" isLoading={sending}>{t.setSubmit}</Button>
              </div>
            </>
          )}
        </form>
      )}
      {firm.phone && (
        <div className="quick-actions">
          <a className="doc-action" href={`tel:${firm.phone}`}>{`${t.call} ${firm.name}`}</a>
        </div>
      )}
    </div>
  );
}
