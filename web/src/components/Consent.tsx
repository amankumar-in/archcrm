import { EditIcon } from '../ui/icons';
import Button, { IconButton } from '../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../ui/Window';
import SectionMessage from '@atlaskit/section-message';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../lib/api';
import { consentKey, useConsent, type Consent, type ConsentLine, type ConsentPurpose } from '../lib/consent';
import { formatDateTime } from '../lib/leads';
import { labels } from '../labels';
import { ErrorNotice } from './common';
import { SelectField, TextAreaField, TextField } from './fields';
import { HsCard } from './HsRecord';
import Lozenge from './Lozenge';
import { TextSelect } from './TextSelect';
import { toast } from './Toast';

const t = labels.consent;
type Kind = 'lead' | 'contact';
const tone = { agreed: 'success', stopped: 'removed' } as const;
const purposes: ConsentPurpose[] = ['contact', 'offers'];

export const ConsentTag = ({ state }: { state: keyof typeof tone }) => <Lozenge appearance={tone[state]}>{t.state[state]}</Lozenge>;

/** "Website form (Home page form), 22 Dec, by Asha" */
const lineText = (x: ConsentLine) => [`${t.ways[x.way] ?? x.way}${x.place ? ` (${x.place})` : ''}`, formatDateTime(x.givenAt), x.by && t.by(x.by)].filter(Boolean).join(', ');

/** On a lead or contact: whether they may be contacted and sent campaigns (Yes until they say No), the history, and writing down what they said. */
export function ConsentCard({ kind, id, canEdit }: { kind: Kind; id: string; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const q = useConsent(kind, id);
  const [open, setOpen] = useState<'record' | 'history' | null>(null);
  const [error, setError] = useState<unknown>(null);
  if (!q.data) return null;
  const { lines } = q.data;
  const answer = async (purpose: ConsentPurpose, value: string) => {
    setError(null);
    try {
      queryClient.setQueryData(consentKey(kind, id), await api<Consent>(`/api/consents/${kind}/${id}`, { method: 'POST', json: { purpose, agreed: value === 'agreed', way: 'switch', on: today() } }));
      await queryClient.invalidateQueries({ queryKey: [kind, id] });
      toast(t.saved, { kind: 'success' });
    } catch (e) {
      setError(e);
    }
  };
  return (
    <HsCard
      title={t.title}
      action={canEdit && <IconButton spacing="compact" icon={EditIcon} label={labels.common.edit} onClick={() => setOpen('record')} />}
    >
      <ErrorNotice error={error} />
      <ul className="row-list">
        {purposes.map((p) => {
          const last = lines.find((x) => x.purpose === p);
          // Yes unless they said no. A yes nobody gave is not in the history below.
          const state = q.data[p] === 'stopped' ? 'stopped' : 'agreed';
          return (
            <li key={p} className="cmp-choice">
              <span className="cmp-choice-text">
                {t.purpose[p]}
                {last && <span className="muted">{lineText(last)}</span>}
              </span>
              {canEdit ? (
                <TextSelect label={t.purpose[p]} value={state} onChange={(v) => void answer(p, v)} options={(['agreed', 'stopped'] as const).map((key) => ({ key: key as string, label: t.state[key] }))} />
              ) : (
                <ConsentTag state={state} />
              )}
            </li>
          );
        })}
      </ul>
      {lines.length > 0 && (
        <div>
          <button type="button" className="lk" onClick={() => setOpen('history')}>
            {t.history(lines.length)}
          </button>
        </div>
      )}
      {open === 'record' && <RecordConsent kind={kind} id={id} onClose={() => setOpen(null)} />}
      {open === 'history' && <ConsentHistory lines={lines} onClose={() => setOpen(null)} />}
    </HsCard>
  );
}

/** At the top of a lead or contact who asked not to be contacted. */
export function StoppedNotice({ kind, id }: { kind: Kind; id: string }) {
  if (useConsent(kind, id).data?.contact !== 'stopped') return null;
  return (
    <SectionMessage appearance="warning" title={t.stopped}>
      <p>{t.stoppedBody}</p>
    </SectionMessage>
  );
}

function ConsentHistory({ lines, onClose }: { lines: ConsentLine[]; onClose: () => void }) {
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader hasCloseButton>
        <ModalTitle>{t.historyTitle}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <ol className="row-list">
          {lines.map((x) => (
            <li key={x.id} className="cmp-choice">
              <span className="cmp-choice-text">
                {t.purpose[x.purpose]}
                <span className="muted">{lineText(x)}</span>
                {x.told && <span className="consent-told">{x.told}</span>}
                {x.note && <span className="muted">{x.note}</span>}
              </span>
              <ConsentTag state={x.agreed ? 'agreed' : 'stopped'} />
            </li>
          ))}
        </ol>
      </ModalBody>
    </ModalDialog>
  );
}

const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

function RecordConsent({ kind, id, onClose }: { kind: Kind; id: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [f, setF] = useState({ purpose: 'offers' as ConsentPurpose, agreed: true, way: 'call', on: today(), told: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      queryClient.setQueryData(consentKey(kind, id), await api<Consent>(`/api/consents/${kind}/${id}`, { method: 'POST', json: { ...f, told: f.told || null, note: f.note || null } }));
      await queryClient.invalidateQueries({ queryKey: [kind, id] });
      toast(t.saved, { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader hasCloseButton>
        <ModalTitle>{t.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          <ErrorNotice error={error} />
          <SelectField id="cs-purpose" label={t.about} options={purposes.map((key) => ({ key, label: t.purpose[key] }))} value={f.purpose} onChange={(v) => set({ purpose: (v ?? 'offers') as ConsentPurpose })} />
          <div>
          <span className="seg" role="group" aria-label={t.answer}>
            {[true, false].map((yes) => (
              <button key={String(yes)} type="button" className={f.agreed === yes ? 'seg-option is-selected' : 'seg-option'} aria-pressed={f.agreed === yes} onClick={() => set({ agreed: yes })}>
                {yes ? t.yes : t.no}
              </button>
            ))}
          </span>
          </div>
          <SelectField id="cs-way" label={t.how} options={['call', 'in_person', 'whatsapp', 'email', 'paper'].map((key) => ({ key, label: t.ways[key]! }))} value={f.way} onChange={(v) => set({ way: v ?? 'call' })} />
          <TextField id="cs-on" type="date" label={t.date} value={f.on} onChange={(on) => set({ on })} />
          {f.agreed && <TextAreaField id="cs-told" label={t.told} hint={t.toldHint} required value={f.told} onChange={(told) => set({ told })} rows={2} />}
          <TextAreaField id="cs-note" label={t.note} value={f.note} onChange={(note) => set({ note })} rows={1} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>
          {labels.common.cancel}
        </Button>
        <Button appearance="primary" isLoading={busy} onClick={() => void save()}>
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
