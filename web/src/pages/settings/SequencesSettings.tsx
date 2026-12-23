import { useChanged } from '../../components/Unsaved';
import { BackToSettings } from './SettingsHome';
import Button, { IconButton } from '../../ui/Button';
import { AddIcon } from '../../ui/icons';
import { DeleteIcon } from '../../ui/icons';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, PageHeader, useConfirm } from '../../components/common';
import { CreatePanel } from '../../components/CreatePanel';
import { DataTable, type Column } from '../../components/DataTable';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { useMessageTemplates } from '../../lib/messages';
import { useSequences, type Sequence, type SequenceStep } from '../../lib/sequences';
import { labels } from '../../labels';

const t = labels.sequences;
const OWN = '';

/** Settings > Sequences: timed follow-ups a lead can be put through (HubSpot sequences). */
export function SequencesSettings() {
  const q = useSequences();
  const queryClient = useQueryClient();
  const [confirm, confirmUi] = useConfirm();
  const [editing, setEditing] = useState<Sequence | 'new' | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['sequences'] });
  const columns: Array<Column<Sequence>> = [
    { key: 'name', label: t.colName, fixed: true, render: (s) => <span className="cell-main">{s.name}</span>, value: (s) => s.name, filter: 'text' },
    { key: 'steps', label: t.colSteps, render: (s) => s.steps.map((x) => `${t.day} ${x.day}: ${t.kinds[x.kind]}`).join(', ') },
    { key: 'active', label: t.colActive, align: 'end', render: (s) => String(s.active), value: (s) => s.active },
  ];
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} actions={<Button appearance="primary" onClick={() => setEditing('new')}>{t.create}</Button>} />
      <ErrorNotice error={q.error} />
      <DataTable
        id="sequences"
        rows={q.data?.sequences ?? []}
        columns={columns}
        rowKey={(s) => s.id}
        onRowClick={(s) => setEditing(s)}
        noun={(n) => `${n} ${t.count}`}
        empty={<p className="muted">{t.empty}</p>}
        rowActions={(s) => (
          <IconButton
            appearance="subtle"
            spacing="compact"
            icon={DeleteIcon}
            label={t.remove(s.name)}
            onClick={async () => {
              if (!(await confirm({ title: t.removeTitle(s.name), body: t.removeBody, action: t.removeAction, danger: true }))) return;
              await api(`/api/sequences/${s.id}`, { method: 'DELETE' });
              await refresh();
            }}
          />
        )}
      />
      {confirmUi}
      {editing && <SequencePanel seq={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

function SequencePanel({ seq, onClose, onSaved }: { seq: Sequence | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const templates = useMessageTemplates().data?.templates ?? [];
  const [name, setName] = useState(seq?.name ?? '');
  const [steps, setSteps] = useState<SequenceStep[]>(() => seq?.steps ?? [{ day: 0, kind: 'email', templateId: null, subject: '', body: '' }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const { changed } = useChanged([name, steps]);
  const patch = (i: number, p: Partial<SequenceStep>) => setSteps(steps.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const json = { name, steps: steps.map((x) => ({ ...x, templateId: x.templateId || null })) };
      if (seq) await api(`/api/sequences/${seq.id}`, { method: 'PUT', json });
      else await api('/api/sequences', { method: 'POST', json });
      await onSaved();
      toast(t.saved(name), { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e : new Error(t.failed));
    } finally {
      setSaving(false);
    }
  };
  return (
    <CreatePanel title={seq ? t.editTitle(seq.name) : t.create} onClose={onClose} dirty={changed && !saving}>
      {(_round, _another, close) => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          <TextField id="seq-name" label={t.name} value={name} hint={t.namePlaceholder} onChange={setName} />
          {steps.map((s, i) => {
            const channel = s.kind === 'email' ? 'email' : 'whatsapp';
            const choices = templates.filter((x) => x.channel === channel);
            return (
              <fieldset key={i} className="fieldset">
                <legend>{t.stepN(i + 1)}</legend>
                <TextField id={`seq-day-${i}`} label={t.day} inputMode="numeric" value={String(s.day)} hint={i === 0 ? t.dayHint : undefined} onChange={(v) => patch(i, { day: Math.max(0, Math.min(365, Number(v.replace(/\D/g, '')) || 0)) })} />
                <SelectField id={`seq-kind-${i}`} label={t.kind} options={Object.entries(t.kinds).map(([key, label]) => ({ key, label }))} value={s.kind} onChange={(kind) => patch(i, { kind: (kind as SequenceStep['kind']) ?? 'email', templateId: null })} />
                {s.kind !== 'call' && s.kind !== 'task' && (
                  <SelectField id={`seq-tpl-${i}`} label={t.message} options={[{ key: OWN, label: t.ownText }, ...choices.map((x) => ({ key: x.id, label: x.name }))]} value={s.templateId ?? OWN} onChange={(v) => patch(i, { templateId: v || null })} />
                )}
                {!s.templateId && s.kind === 'email' && <TextField id={`seq-subject-${i}`} label={t.subject} value={s.subject ?? ''} onChange={(subject) => patch(i, { subject })} />}
                {!s.templateId && <TextAreaField id={`seq-body-${i}`} label={t.body} rows={4} value={s.body ?? ''} onChange={(body) => patch(i, { body })} />}
                {steps.length > 1 && (
                  <span>
                    <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={t.removeStep(i + 1)} onClick={() => setSteps(steps.filter((_, j) => j !== i))} />
                  </span>
                )}
              </fieldset>
            );
          })}
          <span>
            <Button iconBefore={AddIcon} onClick={() => setSteps([...steps, { day: (steps[steps.length - 1]?.day ?? 0) + 2, kind: 'whatsapp', templateId: null, body: '' }])}>
              {t.addStep}
            </Button>
          </span>
          <div className="form-actions create-panel-foot">
            <Button appearance="subtle" onClick={close}>
              {labels.common.cancel}
            </Button>
            <Button appearance="primary" type="submit" isLoading={saving} isDisabled={!name.trim()}>
              {labels.common.save}
            </Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}
