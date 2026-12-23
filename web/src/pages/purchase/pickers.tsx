import { showMissing } from '../../ui/show-missing';
// Pickers and small dialogs shared by the purchase screens: vendor and project search, "paid through" accounts,
// a date-with-note dialog (expected delivery or payment), and the Comments & History panel.
import Button from '../../ui/Button';
import { Label } from '@atlaskit/form';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { AsyncCreatableSelect, AsyncSelect, CreatableSelect } from '@atlaskit/select';
import { useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { TextAreaField, TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/leads';
import { labels } from '../../labels';
import { projectChoice } from '../../lib/projects';

const t = labels.pay;
const menu = { menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select', spacing: 'compact' as const };

export interface VendorOption {
  id: string;
  label: string;
  name: string;
  company: string | null;
  phone: string | null;
  gstin: string | null;
  state: string | null;
}

/** One vendor box: pick a vendor, or (with `onName`) type a new one, which is saved as a vendor. */
export function VendorSelect({ id, label, value, onChange, onName, hint, error, isDisabled, required }: { required?: boolean; id: string; label: string; value: { id: string; label: string } | null; onChange: (v: VendorOption | null) => void; /** A name that is not in the list yet. */ onName?: (name: string) => void; hint?: string; error?: string; isDisabled?: boolean }) {
  const shared = {
    inputId: id,
    cacheOptions: true,
    defaultOptions: true,
    isClearable: true,
    isDisabled,
    placeholder: '',
    loadOptions: async (q: string) => {
      const res = await api<{ contacts: Array<Omit<VendorOption, 'label'>> }>(`/api/contacts?pageSize=20&type=vendor&q=${encodeURIComponent(q)}`);
      return res.contacts.map((c) => ({ value: c.id, label: c.company ? `${c.company} (${c.name})` : c.name, c }));
    },
    value: (value ? { value: value.id, label: value.label } : null) as never,
    onChange: (opt: unknown) => {
      const sel = opt as { value: string; label: string; c: Omit<VendorOption, 'label'> } | null;
      onChange(sel ? { ...sel.c, id: sel.value, label: sel.label } : null);
    },
    ...menu,
  };
  return (
    <div className="field">
      <Label htmlFor={id}>{label}{required && <span className="required" aria-hidden="true"> *</span>}</Label>
      {onName ? <AsyncCreatableSelect className="is-search" {...shared} formatCreateLabel={(x: string) => labels.poView.useName(x)} onCreateOption={(x: string) => onName(x.trim().slice(0, 160))} /> : <AsyncSelect className="is-search" {...shared} />}
      {error ? <span className="field-error">{error}</span> : hint && <span className="muted">{hint}</span>}
    </div>
  );
}

export function ProjectSelect({ id, label, value, onChange }: { id: string; label: string; value: { id: string; label: string } | null; onChange: (v: { id: string; label: string } | null) => void }) {
  return (
    <div className="field">
      <Label htmlFor={id}>{label}</Label>
      <AsyncSelect className="is-search"
        inputId={id}
        cacheOptions
        defaultOptions
        isClearable
        placeholder={t.projectPick}
        loadOptions={async (q: string) => {
          const res = await api<{ projects: Array<{ id: string; name: string; clientName: string }> }>(`/api/projects?q=${encodeURIComponent(q)}`);
          return res.projects.map((x) => ({ value: x.id, label: projectChoice(x) }));
        }}
        value={(value ? { value: value.id, label: value.label } : null) as never}
        onChange={(opt) => {
          const sel = opt as { value: string; label: string } | null;
          onChange(sel ? { id: sel.value, label: sel.label } : null);
        }}
        {...menu}
      />
    </div>
  );
}

/** Bank account, cash, petty cash, or a new account typed in. */
export function PaidThroughField({ id, value, onChange, options, label, hint }: { id: string; value: string; onChange: (v: string) => void; options: string[]; label?: string; hint?: string | null }) {
  const opts = options.map((o) => ({ value: o, label: o }));
  return (
    <div className="field">
      <Label htmlFor={id}>{label ?? t.paidThrough}</Label>
      <CreatableSelect className="is-search"
        inputId={id}
        options={opts}
        value={value ? { value, label: value } : null}
        onChange={(o) => onChange((o as { value: string } | null)?.value ?? '')}
        onCreateOption={(v) => onChange(v.trim().slice(0, 60))}
        formatCreateLabel={(v) => `+ ${v}`}
        {...menu}
      />
      {hint !== null && <span className="muted">{hint ?? t.paidThroughHint}</span>}
    </div>
  );
}

/** Pick a date and say why (expected delivery, expected payment). */
export function DateNoteModal({ title, initial, onClose, onSave }: { title: string; initial: string; onClose: () => void; onSave: (date: string, note: string) => Promise<unknown> }) {
  const [date, setDate] = useState(initial);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="dn-date" label={title} type="date" value={date} onChange={setDate} required />
          <TextAreaField id="dn-note" label={t.dateNote} value={note} onChange={setNote} required />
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
              await onSave(date, note);
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

export interface HistoryItem {
  id: string;
  kind: 'event' | 'comment' | 'client';
  text: string;
  at: string;
  byName: string | null;
}

/** Comments & History: newest first, with a box to add a comment. */
export function HistoryPanel({ entity, entityId, items, onChange }: { entity: 'order' | 'bill' | 'credit' | 'expense' | 'invoice' | 'quotation'; entityId: string; items: HistoryItem[]; onChange: () => Promise<unknown> }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <Panel title={t.history}>
      <div className="stack-sm">
        <ErrorNotice error={error} />
        <TextAreaField id={`c-${entityId}`} label={t.addComment} value={text} onChange={setText} rows={2} />
        <span>
          <Button
            isLoading={busy}
            onClick={async (e) => {
              // Pressed with nothing written, it goes to the box.
              if (!text.trim()) return showMissing(e.currentTarget);
              setBusy(true);
              setError(null);
              try {
                await api('/api/purchase-comments', { method: 'POST', json: { entity, entityId, text } });
                setText('');
                await onChange();
              } catch (err) {
                setError(err as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t.post}
          </Button>
        </span>
        <ol className="history-list">
          {[...items].reverse().map((h) => (
            <li key={h.id} className={`history-item${h.kind === 'comment' ? ' is-comment' : h.kind === 'client' ? ' is-client' : ''}`}>
              <span className="history-text">{h.text}</span>
              <span className="muted">{[formatDateTime(h.at), h.byName].filter(Boolean).join(' · ')}</span>
            </li>
          ))}
        </ol>
      </div>
    </Panel>
  );
}

export const tdsKey = (section: string | null, rate: number | null) => (section && rate !== null ? `${section}:${Number(rate)}` : '');
export const nowIst = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const num = (s: string) => Number(String(s).replace(/,/g, '')) || 0;
