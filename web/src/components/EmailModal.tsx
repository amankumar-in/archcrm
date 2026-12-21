// Zoho's Send Email dialog, shared by invoices, receipts, bills and purchase orders: To, Cc, Subject and Message,
// sent by the server, which adds the document's link or details below the message.
import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useState } from 'react';
import { api } from '../lib/api';
import { labels } from '../labels';
import { ErrorNotice } from './common';
import { TextAreaField, TextField } from './fields';
import { toast } from './Toast';

const t = labels.email;

export function EmailModal({ url, title, to, subject, message, note, onClose, onDone }: { url: string; title: string; to: string | null; subject: string; message: string; note?: string; onClose: () => void; onDone?: () => unknown }) {
  const [v, setV] = useState({ to: to ?? '', cc: '', subject, message });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const list = (s: string) => s.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="em-to" label={t.to} type="email" required value={v.to} onChange={(x) => setV({ ...v, to: x })} hint={t.toHint} />
          <TextField id="em-cc" label={t.cc} value={v.cc} onChange={(cc) => setV({ ...v, cc })} />
          <TextField id="em-subject" label={t.subject} required value={v.subject} onChange={(x) => setV({ ...v, subject: x })} />
          <TextAreaField id="em-body" label={t.message} required value={v.message} onChange={(x) => setV({ ...v, message: x })} rows={6} />
          {note && <p className="muted">{note}</p>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={!list(v.to).length || !v.subject.trim() || !v.message.trim()}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(url, { method: 'POST', json: { to: list(v.to), cc: list(v.cc), subject: v.subject, message: v.message } });
              toast(t.sent(list(v.to).join(', ')));
              await onDone?.();
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t.send}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
