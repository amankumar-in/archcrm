import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { ErrorNotice, Loading } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { formatDate, formatDateTime } from '../../lib/leads';
import { labels, language, setLanguage } from '../../labels';

const t = labels.rfiPublic;

interface Data {
  firm: string;
  project: string;
  rfi: { number: number; subject: string; question: string; drawingRef: string | null; dueDate: string | null; status: 'open' | 'answered' | 'closed'; askedTo: string | null; answer: string | null };
  responses: Array<{ id: string; body: string; authorName: string; external: boolean; official: boolean; createdAt: string }>;
}

/** The RFI page a consultant or client opens from the e-mail: the question, replies so far, and their answer. No sign-in. */
export function RfiAnswerPage() {
  const { token = '' } = useParams();
  const url = `${API_URL}/api/public/rfis/${encodeURIComponent(token)}`;
  const q = useQuery({
    queryKey: ['public-rfi', token],
    queryFn: async () => {
      const res = await fetch(url);
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.message ?? labels.common.errorGeneric);
      return body as Data;
    },
    retry: false,
  });
  // The name starts as the one the firm sent it to (null until typed).
  const [typedName, setTypedName] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  if (q.isPending) return <div className="booking"><Loading /></div>;
  if (!q.data) return <div className="booking"><ErrorNotice error={q.error} /></div>;
  const { rfi, responses } = q.data;
  const name = typedName ?? rfi.askedTo ?? '';
  return (
    <div className="booking">
      <header className="booking-head">
        <span>
          <Button appearance="subtle" spacing="compact" onClick={() => setLanguage(language === 'hi' ? 'en' : 'hi')}>
            {labels.language.switchTo}
          </Button>
        </span>
        <p className="muted">{t.from(q.data.firm, q.data.project)}</p>
        <h1 className="booking-title">{`RFI-${rfi.number}: ${rfi.subject}`}</h1>
        <p className="muted">{[rfi.drawingRef ? t.drawing(rfi.drawingRef) : null, rfi.dueDate ? t.due(formatDate(rfi.dueDate)) : null].filter(Boolean).join(' · ')}</p>
      </header>
      <section className="stack-sm" aria-label={t.question}>
        <h2 className="booking-sub">{t.question}</h2>
        <p className="pre-wrap">{rfi.question}</p>
      </section>
      {responses.length > 0 && (
        <section className="stack-sm" aria-label={t.replies}>
          <h2 className="booking-sub">{t.replies}</h2>
          <ul className="tool-list">
            {responses.map((r) => (
              <li key={r.id} className="tool-row">
                <span className="tool-main">
                  <span className="strong">{`${r.authorName} · ${formatDateTime(r.createdAt)}`}</span>
                  <span className="pre-wrap">{r.body}</span>
                </span>
                {r.official && <Lozenge appearance="success">{t.official}</Lozenge>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {rfi.status === 'closed' ? (
        <SectionMessage appearance="information">
          <p>{t.closed}</p>
        </SectionMessage>
      ) : done ? (
        <SectionMessage appearance="success">
          <p>{t.thanks}</p>
        </SectionMessage>
      ) : (
        <form
          className="stack-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              const res = await fetch(`${url}/responses`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, body: answer }) });
              const body = await res.json().catch(() => null);
              if (!res.ok) throw new Error(body?.message ?? labels.common.errorGeneric);
              setDone(true);
              await q.refetch();
            } catch (err) {
              setError(err as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <ErrorNotice error={error} />
          <TextField id="rfi-name" label={t.yourName} required value={name} onChange={setTypedName} />
          <TextAreaField id="rfi-answer" label={t.yourAnswer} required value={answer} onChange={setAnswer} rows={5} />
          <span>
            <Button type="submit" appearance="primary" isLoading={busy} isDisabled={!name.trim() || !answer.trim()}>
              {t.send}
            </Button>
          </span>
        </form>
      )}
    </div>
  );
}
