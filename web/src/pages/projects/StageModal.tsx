// The one form for a stage, opened from the schedule list and from the timeline.
import { Checkbox } from '@atlaskit/checkbox';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, useConfirm } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import type { Stage } from '../../lib/projects';
import { labels } from '../../labels';
import Button from '../../ui/Button';
import { Picks } from '../../ui/Picks';

const t = labels.projects;

export function StageModal({ projectId, stage, stages, onClose }: { projectId: string; stage: Stage | null; stages: Stage[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [v, setV] = useState({
    name: stage?.name ?? '',
    status: stage?.status ?? ('not_started' as Stage['status']),
    plannedStart: stage?.plannedStart ?? '',
    plannedEnd: stage?.plannedEnd ?? '',
    actualStart: stage?.actualStart ?? '',
    actualEnd: stage?.actualEnd ?? '',
    dependsOnId: stage?.dependsOnId ?? '',
    shiftLinked: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [ask, confirmDialog] = useConfirm();
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ['project'] }), queryClient.invalidateQueries({ queryKey: ['projects'] })]);
  const followers = stage ? stages.filter((s) => s.dependsOnId === stage.id).length : 0;
  const save = async () => {
    setErrors({});
    setError(null);
    setBusy(true);
    try {
      const plan = { plannedStart: v.plannedStart || null, plannedEnd: v.plannedEnd || null };
      if (stage) {
        // Dates first: moving the stages that follow is worked out from the old finish date.
        await api(`/api/projects/${projectId}/stages/${stage.id}/schedule`, { method: 'PATCH', json: { ...plan, dependsOnId: v.dependsOnId || null, shiftLinked: v.shiftLinked } });
        await api(`/api/projects/${projectId}/stages/${stage.id}`, { method: 'PATCH', json: { ...plan, name: v.name, status: v.status, actualStart: v.actualStart || null, actualEnd: v.actualEnd || null } });
      } else await api(`/api/projects/${projectId}/stages`, { method: 'POST', json: { ...plan, name: v.name, status: v.status } });
      await refresh();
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
        <ModalTitle>{stage ? stage.name : t.addStage}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <TextField id="st-name" label={t.stageName} required value={v.name} onChange={(name) => setV({ ...v, name })} error={errors.name} />
          <Picks label={labels.common.statusLabel} value={v.status} onChange={(status) => setV({ ...v, status })} options={(['not_started', 'in_progress', 'done'] as const).map((key) => ({ key, label: t.stageStatus[key]! }))} />
          <div className="form-grid form-grid-pair">
            <TextField id="st-ps" label={t.plannedStart} type="date" value={v.plannedStart} onChange={(plannedStart) => setV({ ...v, plannedStart })} />
            <TextField id="st-pe" label={t.plannedEnd} type="date" value={v.plannedEnd} onChange={(plannedEnd) => setV({ ...v, plannedEnd })} error={errors.plannedEnd} />
          </div>
          {stage && v.status !== 'not_started' && (
            <div className="form-grid form-grid-pair">
              <TextField id="st-as" label={t.startedOn} type="date" value={v.actualStart} onChange={(actualStart) => setV({ ...v, actualStart })} />
              {v.status === 'done' && <TextField id="st-ae" label={t.finishedOn} type="date" value={v.actualEnd} onChange={(actualEnd) => setV({ ...v, actualEnd })} />}
            </div>
          )}
          {stage && (
            <SelectField id="st-dep" label={labels.ptools.dependsOn} options={[{ key: '', label: labels.ptools.noLink }, ...stages.filter((s) => s.id !== stage.id).map((s) => ({ key: s.id, label: s.name }))]} value={v.dependsOnId} onChange={(dependsOnId) => setV({ ...v, dependsOnId: dependsOnId ?? '' })} />
          )}
          {followers > 0 && <Checkbox label={labels.ptools.shiftLinked(followers)} isChecked={v.shiftLinked} onChange={(e) => setV({ ...v, shiftLinked: e.currentTarget.checked })} />}
        </div>
      </ModalBody>
      <ModalFooter>
        {stage && (
          <Button
            appearance="subtle"
            onClick={async () => {
              if (!(await ask({ title: t.deleteStage(stage.name), body: labels.common.cannotUndo, action: labels.common.delete, danger: true }))) return;
              await api(`/api/projects/${projectId}/stages/${stage.id}`, { method: 'DELETE' });
              await refresh();
              onClose();
            }}
          >
            {labels.common.delete}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} onClick={() => void save()}>{labels.common.save}</Button>
      </ModalFooter>
      {confirmDialog}
    </ModalDialog>
  );
}
