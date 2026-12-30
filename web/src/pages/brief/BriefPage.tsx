import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { Checkbox } from '@atlaskit/checkbox';
import { ErrorNotice, Loading } from '../../components/common';
import { TextField } from '../../components/fields';
import { Questionnaire } from '../../components/Questionnaire';
import { API_URL } from '../../config';
import { labels } from '../../labels';
import { formatDate } from '../../lib/leads';
import { useAutosave, type FileRef, type Section } from '../../lib/questionnaire';
import Button from '../../ui/Button';

const t = labels.questionnaire;

interface Data {
  organization: string;
  client: string;
  sections: Section[];
  rooms: string[];
  confirmation: string;
  answers: Record<string, unknown>;
  files: FileRef[];
  signedName: string | null;
  signedAt: string | null;
}

/** A request from the client's page: no sign-in, and the server's own words when it refuses. */
async function send<T>(path: string, init?: RequestInit) {
  const res = await fetch(`${API_URL}${path}`, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error((body as { message?: string } | null)?.message ?? t.failed);
  return body as T;
}

export function BriefPage() {
  const { token = '' } = useParams();
  const q = useQuery({ queryKey: ['brief', token], queryFn: () => send<Data>(`/api/public/brief/${token}`), retry: false, staleTime: Infinity });
  if (q.isPending) return <Loading />;
  if (!q.data) return <main className="brief-page"><ErrorNotice error={q.error} /></main>;
  return <Brief token={token} data={q.data} />;
}

function Brief({ token, data }: { token: string; data: Data }) {
  const base = `/api/public/brief/${token}`;
  const auto = useAutosave(data.answers, (answers) => send(base, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers }) }));
  const [files, setFiles] = useState(data.files);
  const [name, setName] = useState(data.signedName ?? data.client);
  const [agreed, setAgreed] = useState(false);
  const [signed, setSigned] = useState(data.signedAt);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await auto.flush();
      await send(`${base}/submit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, confirm: true }) });
      setSigned(new Date().toISOString());
      setSent(true);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="brief-page">
      <header>
        <p className="t-detail">{data.organization}</p>
        <h1>{t.title}</h1>
        <p>{t.intro}</p>
        <p className="t-detail" role="status">{auto.state === 'saving' ? t.saving : auto.state === 'saved' ? t.saved : auto.state === 'failed' ? t.failed : ''}</p>
      </header>
      <Questionnaire
        sections={data.sections}
        homeRooms={data.rooms}
        answers={auto.answers}
        onChange={auto.set}
        files={files}
        fileHref={(id) => `${API_URL}${base}/files/${id}`}
        onUpload={async (questionId, file) => {
          const form = new FormData();
          form.append('file', file);
          const res = await send<{ file: FileRef }>(`${base}/files/${questionId}`, { method: 'POST', body: form });
          setFiles((x) => [...x, res.file]);
          auto.added(questionId, res.file.id);
        }}
        last={
        <section className="card brief-confirm">
          <h2 className="card-title">{t.confirmTitle}</h2>
          <p>{data.confirmation}</p>
          {sent ? (
            <p className="strong" role="status">{t.thanks(data.organization)}</p>
          ) : (
            <>
              {signed && <p className="t-detail">{t.signed(data.signedName ?? name, formatDate(signed))}</p>}
              <TextField id="brief-name" label={t.yourName} value={name} onChange={setName} autoComplete="name" />
              <Checkbox label={t.agree} isChecked={agreed} onChange={(e) => setAgreed(e.currentTarget.checked)} />
              <ErrorNotice error={error} />
              <span><Button appearance="primary" isLoading={busy} isDisabled={!agreed || name.trim().length < 2} onClick={() => void submit()}>{t.submit}</Button></span>
            </>
          )}
        </section>
        }
      />
    </main>
  );
}
