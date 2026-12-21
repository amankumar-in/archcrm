import Button from '@atlaskit/button/new';
import TextArea from '@atlaskit/textarea';
import { useState } from 'react';
import { formatDateTime } from '../lib/leads';
import { labels } from '../labels';
import { ErrorNotice } from './common';

const t = labels.portalMessages;

export interface PortalMessage {
  id: string;
  from: 'client' | 'firm';
  authorName: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

/** A conversation on the client portal: the client's messages on one side, the firm's on the other. */
export function PortalThread({ messages, side, onSend }: { messages: PortalMessage[]; side: 'client' | 'firm'; onSend?: (body: string) => Promise<unknown> }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <div className="stack">
      {messages.length === 0 ? (
        <p className="muted">{t.none}</p>
      ) : (
        <ol className="pthread">
          {messages.map((m) => (
            <li key={m.id} className={m.from === side ? 'pthread-msg is-mine' : 'pthread-msg'}>
              <span className="pthread-meta">
                {`${m.from === side ? t.you : m.authorName} · ${formatDateTime(m.createdAt)}`}
                {m.from !== side && !m.readAt && <strong className="pthread-new">{` · ${t.newLabel}`}</strong>}
              </span>
              <p className="pthread-body">{m.body}</p>
            </li>
          ))}
        </ol>
      )}
      {onSend && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim()) return;
            setBusy(true);
            setError(null);
            try {
              await onSend(text.trim());
              setText('');
            } catch (err) {
              setError(err as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <ErrorNotice error={error} />
          <TextArea aria-label={t.write} placeholder={t.write} minimumRows={2} value={text} onChange={(e) => setText(e.currentTarget.value)} />
          <span>
            <Button type="submit" appearance="primary" isLoading={busy} isDisabled={!text.trim()}>
              {t.send}
            </Button>
          </span>
        </form>
      )}
    </div>
  );
}
