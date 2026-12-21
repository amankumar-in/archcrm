// Pieces shared by the quotation editor and the sent-quotation page (Zoho Books Quotes, PandaDoc): the approval
// banner, Send Email, files, Activity with comments (and the client's questions), quote preferences, and the
// arithmetic the rate and quantity boxes accept.
import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api } from '../../lib/api';
import { formatDate } from '../../lib/leads';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { HistoryPanel, type HistoryItem } from '../purchase/pickers';

const t = labels.quoteX;

/** "1200*1.18", "(10+12)*2" and "45000/3" in a rate or quantity box (Zoho's calculator on Rate). Only numbers and
 *  + − × ÷ and brackets are read; anything else is left as typed. */
export function evalMaths(raw: string): string | null {
  const s = raw.replace(/,/g, '').replace(/×/g, '*').replace(/÷/g, '/').trim();
  if (!/[+\-*/()]/.test(s.slice(1)) || !/^[\d.+\-*/()\s]+$/.test(s)) return null;
  let i = 0;
  const peek = () => s[i];
  const skip = () => {
    while (s[i] === ' ') i++;
  };
  const num = (): number => {
    skip();
    if (peek() === '(') {
      i++;
      const v = expr();
      skip();
      if (peek() !== ')') throw new Error('bracket');
      i++;
      return v;
    }
    if (peek() === '-') {
      i++;
      return -num();
    }
    const m = /^\d*\.?\d+/.exec(s.slice(i));
    if (!m) throw new Error('number');
    i += m[0].length;
    return Number(m[0]);
  };
  const term = (): number => {
    let v = num();
    for (;;) {
      skip();
      const op = peek();
      if (op !== '*' && op !== '/') return v;
      i++;
      const r = num();
      v = op === '*' ? v * r : v / r;
    }
  };
  const expr = (): number => {
    let v = term();
    for (;;) {
      skip();
      const op = peek();
      if (op !== '+' && op !== '-') return v;
      i++;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
  };
  try {
    const v = expr();
    skip();
    if (i !== s.length || !Number.isFinite(v)) return null;
    return String(Math.round(v * 100) / 100);
  } catch {
    return null;
  }
}

/** Waiting for an owner, or approved and ready to send. */
export function QuoteApprovalBanner({ id, status, onChange }: { id: string; status: string; onChange: () => Promise<unknown> }) {
  const { role } = useSession();
  const [reason, setReason] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  if (status !== 'pending_approval' && status !== 'approved') return null;
  const decide = async (decision: 'approve' | 'reject') => {
    setError(null);
    try {
      await api(`/api/quotations/${id}/approval`, { method: 'POST', json: { decision, reason: reason || undefined } });
      setReason(null);
      await onChange();
    } catch (e) {
      setError(e as Error);
    }
  };
  if (status === 'approved') return <SectionMessage appearance="success" title={t.approvedTitle}><p>{t.approvedBody}</p></SectionMessage>;
  return (
    <>
      <ErrorNotice error={error} />
      <SectionMessage
        appearance="warning"
        title={t.pendingTitle}
        actions={role?.key === 'owner' ? [<SectionMessageAction key="a" onClick={() => void decide('approve')}>{t.approve}</SectionMessageAction>, <SectionMessageAction key="r" onClick={() => setReason('')}>{t.reject}</SectionMessageAction>] : []}
      >
        <p>{t.pendingBody}</p>
      </SectionMessage>
      {reason !== null && (
        <ModalDialog onClose={() => setReason(null)} width="small">
          <ModalHeader>
            <ModalTitle>{t.reject}</ModalTitle>
          </ModalHeader>
          <ModalBody>
            <TextAreaField id="qr-reason" label={t.rejectReason} required value={reason} onChange={setReason} />
          </ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={() => setReason(null)}>{labels.common.cancel}</Button>
            <Button appearance="primary" onClick={() => void decide('reject')}>{t.reject}</Button>
          </ModalFooter>
        </ModalDialog>
      )}
    </>
  );
}

/** Send Email: to the client (and others), subject and message; the email carries the link to view and accept. */
export function EmailQuoteModal({ id, number, clientEmail, clientName, onClose, onDone }: { id: string; number: string; clientEmail: string | null; clientName: string; onClose: () => void; onDone: () => Promise<unknown> }) {
  const { workspace } = useSession();
  const firm = workspace?.legalName || workspace?.name || '';
  const [v, setV] = useState({ to: clientEmail ?? '', cc: '', subject: t.emailSubject(number, firm), message: t.emailBody(clientName, number) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const list = (s: string) => s.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
  return (
    <ModalDialog onClose={onClose} width="medium">
      <ModalHeader>
        <ModalTitle>{t.emailTitle(number)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="qe-to" label={t.sendTo} type="email" required value={v.to} onChange={(to) => setV({ ...v, to })} hint={t.sendToHint} />
          <TextField id="qe-cc" label={t.cc} value={v.cc} onChange={(cc) => setV({ ...v, cc })} />
          <TextField id="qe-subject" label={t.subject} required value={v.subject} onChange={(subject) => setV({ ...v, subject })} />
          <TextAreaField id="qe-body" label={t.message} required value={v.message} onChange={(message) => setV({ ...v, message })} rows={6} />
          <p className="muted">{t.emailLinkNote}</p>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button
          appearance="primary"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/quotations/${id}/email`, { method: 'POST', json: { to: list(v.to), cc: list(v.cc), subject: v.subject, message: v.message } });
              await onDone();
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

interface Activity {
  history: HistoryItem[];
  attachments: Array<{ id: string; fileName: string; mimeType: string; sizeBytes: number; shared: boolean; createdAt: string }>;
  costs: Array<{ id: string; purchaseRate: number | null }>;
}

export function useQuoteActivity(id: string) {
  return useQuery({ queryKey: ['quote-activity', id], queryFn: () => api<Activity>(`/api/quotations/${id}/activity`) });
}

/** Files on the quotation (drawings, mood boards): up to 5, 10 MB each; each can be shown to the client or kept internal. */
export function QuoteFiles({ id, canEdit }: { id: string; canEdit: boolean }) {
  const q = useQuoteActivity(id);
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const files = q.data?.attachments ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['quote-activity', id] });
  return (
    <Panel title={t.files}>
      <div className="stack-sm">
        <ErrorNotice error={error} />
        {files.length === 0 && <p className="muted">{t.noFiles}</p>}
        <ul className="tool-list">
          {files.map((f) => (
            <li key={f.id} className="tool-row">
              <span className="tool-main">
                <a href={`${API_URL}/api/quotations/${id}/attachments/${f.id}?ws=${activeWorkspace.get() ?? ''}`} target="_blank" rel="noopener noreferrer" className="strong">
                  {f.fileName}
                </a>
                <span className="muted">{`${Math.max(1, Math.round(f.sizeBytes / 1024))} KB · ${formatDate(f.createdAt.slice(0, 10))}`}</span>
              </span>
              {canEdit && (
                <>
                  <Checkbox
                    label={t.showClient}
                    isChecked={f.shared}
                    onChange={async (e) => {
                      await api(`/api/quotations/${id}/attachments/${f.id}`, { method: 'PATCH', json: { shared: e.currentTarget.checked } });
                      await refresh();
                    }}
                  />
                  <Button
                    spacing="compact"
                    appearance="subtle"
                    onClick={async () => {
                      await api(`/api/quotations/${id}/attachments/${f.id}`, { method: 'DELETE' });
                      await refresh();
                    }}
                  >
                    {labels.common.delete}
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
        {canEdit && files.length < 5 && (
          <span>
            <input
              ref={input}
              type="file"
              className="visually-hidden"
              aria-label={t.attach}
              accept="application/pdf,image/*,.xlsx,.xls,.docx,.glb"
              onChange={async (e) => {
                const f = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (!f) return;
                setBusy(true);
                setError(null);
                const form = new FormData();
                form.append('file', f);
                try {
                  await api(`/api/quotations/${id}/attachments`, { method: 'POST', body: form });
                  await refresh();
                } catch (err) {
                  setError(err as Error);
                } finally {
                  setBusy(false);
                }
              }}
            />
            <Button isLoading={busy} onClick={() => input.current?.click()}>{t.attach}</Button>
            <span className="muted">{` ${t.fileLimit}`}</span>
          </span>
        )}
      </div>
    </Panel>
  );
}

/** Activity: what happened (sent, viewed, approved, accepted, invoiced), the client's questions and team comments. */
export function QuoteActivity({ id }: { id: string }) {
  const q = useQuoteActivity(id);
  const queryClient = useQueryClient();
  return <HistoryPanel entity="quotation" entityId={id} items={q.data?.history ?? []} onChange={() => queryClient.invalidateQueries({ queryKey: ['quote-activity', id] })} />;
}

/** Firm settings: quote numbering, validity, client acceptance, conversion, layout and approvals (owners). */
export function QuoteSettingsPanel() {
  const { workspace, role, refresh } = useSession();
  const w = workspace;
  const [v, setV] = useState({
    quotePrefix: w?.quotePrefix ?? 'Q',
    quoteNextNumber: w?.quoteNextNumber ? String(w.quoteNextNumber) : '',
    quoteValidityDays: String(w?.quoteValidityDays ?? 30),
    quoteClientAccept: w?.quoteClientAccept ?? true,
    quoteEditAccepted: w?.quoteEditAccepted ?? false,
    quoteAutoInvoice: w?.quoteAutoInvoice ?? 'none',
    quoteHideZero: w?.quoteHideZero ?? false,
    quoteTemplate: w?.quoteTemplate ?? 'standard',
    quoteAccent: w?.quoteAccent ?? 'blue',
    quoteApprovalLimit: w?.quoteApprovalLimit ? String(w.quoteApprovalLimit) : '',
    quoteMaxDiscount: w?.quoteMaxDiscount != null ? String(w.quoteMaxDiscount) : '',
    defaultQuoteNotes: w?.defaultQuoteNotes ?? '',
    defaultQuoteTerms: w?.defaultQuoteTerms ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  if (role?.key !== 'owner') return null;
  const set = (patch: Partial<typeof v>) => {
    setV({ ...v, ...patch });
    setDone(false);
  };
  const n = (s: string) => (s.trim() ? Number(s.replace(/,/g, '')) : null);
  return (
    <Panel title={t.settingsTitle}>
      <div className="form">
        <ErrorNotice error={error} />
        <div className="form-grid form-grid-pair">
          <TextField id="qs-prefix" label={t.prefix} value={v.quotePrefix} onChange={(quotePrefix) => set({ quotePrefix })} hint={t.prefixHint} />
          <TextField id="qs-next" label={t.nextNumber} inputMode="numeric" value={v.quoteNextNumber} onChange={(quoteNextNumber) => set({ quoteNextNumber })} hint={t.nextNumberHint} />
          <TextField id="qs-valid" label={t.validityDays} inputMode="numeric" value={v.quoteValidityDays} onChange={(quoteValidityDays) => set({ quoteValidityDays })} />
          <SelectField id="qs-auto" label={t.autoInvoice} options={Object.entries(t.autoInvoiceOptions).map(([key, label]) => ({ key, label }))} value={v.quoteAutoInvoice} onChange={(x) => set({ quoteAutoInvoice: (x as typeof v.quoteAutoInvoice) ?? 'none' })} />
          <SelectField id="qs-tpl" label={t.template} options={Object.entries(t.templates).map(([key, label]) => ({ key, label }))} value={v.quoteTemplate} onChange={(x) => set({ quoteTemplate: (x as typeof v.quoteTemplate) ?? 'standard' })} />
          <SelectField id="qs-accent" label={t.accent} options={Object.entries(t.accents).map(([key, label]) => ({ key, label }))} value={v.quoteAccent} onChange={(x) => set({ quoteAccent: x ?? 'blue' })} />
          <TextField id="qs-limit" label={t.approvalLimit} inputMode="numeric" value={v.quoteApprovalLimit} onChange={(quoteApprovalLimit) => set({ quoteApprovalLimit })} />
          <TextField id="qs-disc" label={t.maxDiscount} inputMode="decimal" value={v.quoteMaxDiscount} onChange={(quoteMaxDiscount) => set({ quoteMaxDiscount })} hint={t.approvalHint} />
        </div>
        <Checkbox label={t.clientAccept} isChecked={v.quoteClientAccept} onChange={(e) => set({ quoteClientAccept: e.currentTarget.checked })} />
        <Checkbox label={t.editAccepted} isChecked={v.quoteEditAccepted} onChange={(e) => set({ quoteEditAccepted: e.currentTarget.checked })} />
        <Checkbox label={t.hideZero} isChecked={v.quoteHideZero} onChange={(e) => set({ quoteHideZero: e.currentTarget.checked })} />
        <TextAreaField id="qs-notes" label={t.defaultNotes} value={v.defaultQuoteNotes} onChange={(defaultQuoteNotes) => set({ defaultQuoteNotes })} rows={2} />
        <TextAreaField id="qs-terms" label={t.defaultTerms} value={v.defaultQuoteTerms} onChange={(defaultQuoteTerms) => set({ defaultQuoteTerms })} rows={4} />
        <span className="quick-actions">
          <Button
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await api('/api/quote-settings', {
                  method: 'PUT',
                  json: {
                    ...v,
                    quoteNextNumber: n(v.quoteNextNumber),
                    quoteValidityDays: n(v.quoteValidityDays) ?? 30,
                    quoteApprovalLimit: n(v.quoteApprovalLimit),
                    quoteMaxDiscount: n(v.quoteMaxDiscount),
                    defaultQuoteNotes: v.defaultQuoteNotes.trim() || null,
                    defaultQuoteTerms: v.defaultQuoteTerms.trim() || null,
                  },
                });
                await refresh();
                setDone(true);
              } catch (e) {
                setError(e as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {labels.common.save}
          </Button>
          {done && <span className="muted">{labels.pay.saved}</span>}
        </span>
      </div>
    </Panel>
  );
}

export const marginText = (cost: number | null, qty: number, amount: number) => (cost === null || cost <= 0 || amount <= 0 ? null : t.margin(inr2(amount - cost * qty), Math.round(((amount - cost * qty) / amount) * 100)));
