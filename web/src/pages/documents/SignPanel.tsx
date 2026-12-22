import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import Lozenge from '../../components/Lozenge';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.documents.sign;

export interface SignRequestRow {
  id: string;
  signerName: string;
  signerEmail: string;
  method: 'esign' | 'aadhaar';
  status: 'sent' | 'completed' | 'declined' | 'expired' | 'recalled';
  createdAt: string;
  completedAt: string | null;
}
interface SignInfo {
  enabled: boolean;
  aadhaar: boolean;
  requests: SignRequestRow[];
  suggested: { name: string; email: string | null } | null;
}

const appearance: Record<string, 'success' | 'inprogress' | 'removed' | 'default'> = { completed: 'success', sent: 'inprogress', declined: 'removed' };

export function useSignInfo(docId: string) {
  return useQuery({ queryKey: ['documents', 'sign', docId], queryFn: () => api<SignInfo>(`/api/documents/${docId}/sign`) });
}

/** The "Send for signature" button: shown when e-signatures are set up, the current file is a PDF and nothing is out for signature. */
export function SignButton({ docId, isPdf }: { docId: string; isPdf: boolean }) {
  const info = useSignInfo(docId);
  const [open, setOpen] = useState(false);
  if (!info.data?.enabled || !isPdf || info.data.requests.some((r) => r.status === 'sent')) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}>{t.send}</Button>
      {open && <SignModal docId={docId} info={info.data} onClose={() => setOpen(false)} />}
    </>
  );
}

function SignModal({ docId, info, onClose }: { docId: string; info: SignInfo; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [v, setV] = useState({ signerName: info.suggested?.name ?? '', signerEmail: info.suggested?.email ?? '', method: info.aadhaar ? 'aadhaar' : 'esign', note: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const methods = (info.aadhaar ? ['aadhaar', 'esign'] : ['esign']).map((key) => ({ key, label: t.methods[key] ?? key }));
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/documents/${docId}/sign`, { method: 'POST', json: { ...v, note: v.note || undefined } });
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      toast(t.sent);
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} shouldCloseOnEscapePress={false}>
      <ModalHeader>
        <ModalTitle>{t.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <p className="muted">{t.intro}</p>
          <ErrorNotice error={error} />
          <TextField id="sg-name" label={t.signerName} required value={v.signerName} onChange={(signerName) => setV({ ...v, signerName })} error={errors.signerName} />
          <TextField id="sg-email" label={t.signerEmail} type="email" required value={v.signerEmail} onChange={(signerEmail) => setV({ ...v, signerEmail })} error={errors.signerEmail} />
          {methods.length > 1 && <SelectField id="sg-method" label={t.method} options={methods} value={v.method} onChange={(method) => setV({ ...v, method: method ?? 'esign' })} />}
          <TextAreaField id="sg-note" label={t.note} value={v.note} onChange={(note) => setV({ ...v, note })} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} onClick={() => void send()}>{t.send}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}

/** Every signature request on the document, newest first. */
export function SignPanel({ docId }: { docId: string }) {
  const info = useSignInfo(docId);
  const rows = info.data?.requests ?? [];
  if (!rows.length) return null;
  return (
    <Panel title={t.panel}>
      <ul className="followups">
        {rows.map((r) => (
          <li key={r.id} className="followup">
            <div className="followup-main">
              <span className="followup-name">
                <Lozenge appearance={appearance[r.status] ?? 'default'}>{t.status[r.status]}</Lozenge> {t.methods[r.method]?.split(' (')[0]}
              </span>
              <span className="followup-when">{t.line(r.signerName, r.signerEmail, formatDateTime(r.createdAt))}</span>
              {r.completedAt && <span className="followup-when">{t.signedAt(formatDateTime(r.completedAt))}</span>}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
