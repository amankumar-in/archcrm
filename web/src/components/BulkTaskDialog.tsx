import Button from '@atlaskit/button/new';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useState } from 'react';
import { labels } from '../labels';
import { api } from '../lib/api';
import { useMembers } from '../lib/leads';
import { useSession } from '../session/SessionProvider';
import { SelectField, TextAreaField, TextField } from './fields';
import { toast } from './Toast';

const t = labels.bulkTasks;

/** Days ahead for the due-date shortcuts, as HubSpot's task dialog offers (Today, Tomorrow, In 3 business days, In 1 week). */
const DUE_PRESETS = [0, 1, 3, 7] as const;
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function addBusinessDays(n: number) {
  const d = new Date();
  if (n <= 1) d.setDate(d.getDate() + n);
  else for (let left = n; left > 0; ) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) left -= 1; // Indian firms work Saturdays; Sunday is the day off.
  }
  return d;
}

/**
 * HubSpot's bulk "Create tasks": one task for each selected record, all with the same title, due date, priority and owner.
 * Each task links back to its lead or contact so it shows on that record.
 */
export function BulkTaskDialog({ targets, noun, onClose }: { targets: Array<{ leadId: string } | { contactId: string } | { dealId: string }>; noun: string; onClose: (saved: boolean) => void }) {
  const { user } = useSession();
  const members = useMembers().data?.members ?? [];
  const [title, setTitle] = useState('');
  const [preset, setPreset] = useState<string>('1');
  const [day, setDay] = useState(dayKey(addBusinessDays(1)));
  const [time, setTime] = useState('10:00');
  const [priority, setPriority] = useState('normal');
  const [assignedTo, setAssignedTo] = useState<string | null>(user?.id ?? null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!title.trim()) return setError(t.titleNeeded);
    setSaving(true);
    try {
      const dueAt = preset === 'none' ? null : new Date(`${day}T${time}:00`).toISOString();
      const res = await api<{ created: number }>('/api/tasks/bulk', { method: 'POST', quiet: true, json: { title, notes, dueAt, priority, assignedTo, targets } });
      toast(t.created(res.created), { kind: 'success' });
      onClose(true);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <ModalDialog onClose={() => onClose(false)} width="medium">
      <ModalHeader>
        <ModalTitle>{t.title(targets.length, noun)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="bulk-task">
          <p className="bulk-task-lead">{t.lead(targets.length, noun)}</p>
          <TextField id="bt-title" label={t.taskTitle} required value={title} error={error || undefined} onChange={(v) => { setTitle(v); setError(''); }} hint={t.titleHint} />
          <div className="bulk-task-row">
            <SelectField
              id="bt-due"
              label={t.due}
              value={preset}
              options={[...DUE_PRESETS.map((n) => ({ key: String(n), label: t.duePresets[n] ?? '' })), { key: 'custom', label: t.dueCustom }, { key: 'none', label: t.dueNone }]}
              onChange={(v) => {
                const k = v ?? '1';
                setPreset(k);
                if (k !== 'custom' && k !== 'none') setDay(dayKey(addBusinessDays(Number(k))));
              }}
            />
            {preset !== 'none' && <TextField id="bt-day" label={t.date} type="date" value={day} onChange={(v) => { if (v) { setDay(v); setPreset('custom'); } }} />}
            {preset !== 'none' && <TextField id="bt-time" label={t.time} type="time" value={time} onChange={(v) => v && setTime(v)} />}
          </div>
          <div className="bulk-task-row">
            <SelectField id="bt-priority" label={t.priority} value={priority} options={Object.entries(t.priorities).map(([key, label]) => ({ key, label }))} onChange={(v) => setPriority(v ?? 'normal')} />
            <SelectField id="bt-owner" label={t.assignedTo} value={assignedTo} options={members.map((m) => ({ key: m.userId, label: m.name }))} onChange={setAssignedTo} />
          </div>
          <TextAreaField id="bt-notes" label={t.notes} value={notes} onChange={setNotes} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={() => onClose(false)}>
          {labels.common.cancel}
        </Button>
        <Button appearance="primary" isLoading={saving} onClick={() => void save()}>
          {t.create(targets.length)}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
