import { useUnsaved } from '../../components/Unsaved';
import { TextSelect } from '../../components/TextSelect';
import { Checkbox } from '@atlaskit/checkbox';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, useConfirm } from '../../components/common';
import { MultiSelectField, TextField } from '../../components/fields';
import { PeopleSelect } from '../../components/People';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import type { Pipeline } from '../../lib/deals';
import { useFields } from '../../lib/fields';
import Button, { IconButton } from '../../ui/Button';
import { AddIcon, ChevronDownIcon, ChevronUpIcon, CrossIcon, DragHandleVerticalIcon as DragHandleIcon } from '../../ui/icons';
import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';

const t = labels.pipelineEditor;
type Kind = 'open' | 'won' | 'lost';
interface Draft {
  id?: string;
  key: string;
  name: string;
  probability: number;
  kind: Kind;
  rottingDays: number | null;
  requiredFields: string[];
  approverIds: string[];
  /** Removed, with something still in it: the stage that takes it over. It goes when saved. */
  to?: string;
}

/**
 * A set of stages as a plain list, in the order a lead goes through them: type to rename, drag to reorder, × to remove, and
 * "Add stage" at the end. The first ones every lead starts in, and Booked and Lost, are there but fixed. What few firms
 * need (win chance, a limit of days, what must be filled in, approval) is behind "Rules" on each stage.
 */
export function PipelineEditor({ pipeline, copyFrom, first, others, onClose, onSaved, onDeleted }: { onSaved: (id: string) => void; /** Null: a new one, empty until someone types; nothing is stored before Save. */ pipeline: Pipeline | null; /** A new one can start from the stages of the set in view. */ copyFrom?: Pipeline; /** The names every lead starts with, whichever set it is in. */ first: string[]; /** The other pipelines: with any, this one's name matters, and they can take its leads. */ others: Array<{ id: string; name: string }>; onClose: () => void; onDeleted: () => void }) {
  const several = others.length > 0;
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const [name, setName] = useState(pipeline?.name ?? '');
  const [withProbability, setWithProbability] = useState(pipeline?.probabilityEnabled ?? true);
  const dealFields = useFields('deal');
  const use = useQuery({ queryKey: ['pipelines', pipeline?.id, 'use'], enabled: Boolean(pipeline), staleTime: 0, queryFn: () => api<{ early: number; stages: Array<{ id: string; leads: number; aside: number; automations: number }> }>(`/api/pipelines/${pipeline!.id}/use`) });
  const inStage = (s: Draft) => use.data?.stages.find((x) => x.id === s.id);
  const requiredOptions = [
    { key: 'value', label: t.reqValue },
    { key: 'expectedCloseDate', label: t.reqClose },
    { key: 'ownerId', label: t.reqOwner },
    { key: 'notes', label: t.reqNotes },
    ...dealFields.map((f) => ({ key: f.key, label: f.label })),
  ];
  const draftOf = (list: Pipeline['stages'], own: boolean): Draft[] => list.map((s) => ({ ...(own ? { id: s.id } : {}), key: s.id, name: s.name, probability: s.probability, kind: s.kind as Kind, rottingDays: s.rottingDays ?? null, requiredFields: s.requiredFields ?? [], approverIds: s.approverIds ?? [] }));
  const [stages, setStages] = useState<Draft[]>(() => (pipeline ? draftOf(pipeline.stages, true) : [
    { key: 'first', name: '', probability: 50, kind: 'open', rottingDays: null, requiredFields: [], approverIds: [] },
    ...draftOf((copyFrom?.stages ?? []).filter((s) => s.kind !== 'open'), false),
  ]));
  const [dragging, setDragging] = useState<string | null>(null);
  /** The stage whose rules are open, and the one just added, which takes the typing. */
  const [showing, setShowing] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [began] = useState(() => JSON.stringify([name, withProbability, stages]));
  const changed = JSON.stringify([name, withProbability, stages]) !== began;

  useUnsaved(changed && !saving);
  const close = async () => {
    if (changed && !(await askConfirm({ title: t.discardTitle, body: t.discardBody, action: t.discard, danger: true }))) return;
    onClose();
  };
  const patch = (key: string, p: Partial<Draft>) => setStages((list) => list.map((s) => (s.key === key ? { ...s, ...p } : s)));
  const add = () =>
    setStages((list) => {
      const i = list.findIndex((x) => x.kind !== 'open');
      const next = [...list];
      const key = `new-${Date.now()}`;
      // Its win chance starts where the stage before it is; nobody has to think of a number to add a step.
      next.splice(i, 0, { key, name: '', probability: list[i - 1]?.probability ?? 50, kind: 'open', rottingDays: null, requiredFields: [], approverIds: [] });
      setFresh(key);
      return next;
    });
  const shift = (key: string, by: -1 | 1) => {
    const i = stages.findIndex((x) => x.key === key);
    const to = stages[i + by];
    if (to) moveTo(key, to.key);
  };
  const moveTo = (from: string, to: string) =>
    setStages((list) => {
      const a = list.findIndex((s) => s.key === from);
      const b = list.findIndex((s) => s.key === to);
      if (a < 0 || b < 0 || list[b]!.kind !== 'open') return list;
      const next = [...list];
      const [item] = next.splice(a, 1);
      next.splice(b, 0, item!);
      return next;
    });

  /** An empty stage goes at once. One with leads stays in the list, saying which stage takes them, until it is saved. */
  const drop = (s: Draft) => {
    const u = inStage(s);
    const holds = Boolean(s.id && (!use.data || (u && u.leads + u.aside + u.automations > 0)));
    setShowing(null);
    setStages((list) => {
      const open = list.filter((x) => x.kind === 'open' && !x.to);
      const i = open.findIndex((x) => x.key === s.key);
      const to = (open[i - 1] ?? open[i + 1])?.key;
      if (!to) return list;
      return list.flatMap((x) => (x.key === s.key ? (holds ? [{ ...x, to }] : []) : [x.to === s.key ? { ...x, to } : x]));
    });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const kept = stages.filter((s) => !s.to);
      const moves = stages.flatMap((s) => (s.to && s.id ? [{ from: s.id, to: kept.findIndex((x) => x.key === s.to) }] : []));
      const json = { name: name.trim(), probabilityEnabled: withProbability, stages: kept.map(({ id, name: n, probability, kind, rottingDays, requiredFields, approverIds }) => ({ id, name: n.trim(), probability, kind, rottingDays, requiredFields, approverIds })), ...(moves.length ? { moves } : {}) };
      const id = pipeline ? (await api(`/api/pipelines/${pipeline.id}`, { method: 'PUT', json }), pipeline.id) : (await api<{ pipeline: { id: string } }>('/api/pipelines', { method: 'POST', json })).pipeline.id;
      await Promise.all(['deals', 'pipelines', 'lead-path'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
      toast(t.saved, { kind: 'success' });
      onClose();
      onSaved(id);
    } catch (e) {
      setError(e as Error);
    } finally {
      setSaving(false);
    }
  };
  const inside = (use.data?.stages ?? []).reduce((n, x) => n + x.leads + x.aside, use.data?.early ?? 0);
  const [deleting, setDeleting] = useState<{ to: string } | null>(null);
  const remove = async () => {
    if (!pipeline || !deleting) return;
    setSaving(true);
    try {
      await api(`/api/pipelines/${pipeline.id}${inside ? `?to=${deleting.to}` : ''}`, { method: 'DELETE', quiet: true });
      await Promise.all(['deals', 'pipelines', 'lead-path'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
      toast(t.deleted(pipeline.name));
      onDeleted();
    } catch (e) {
      setDeleting(null);
      setError(e as Error);
    } finally {
      setSaving(false);
    }
  };

  const openStages = stages.filter((x) => x.kind === 'open' && !x.to);
  const openCount = openStages.length;
  const rules = (s: Draft) => (
    <div className="se-rules">
      {s.kind === 'open' && (
        <div className="form-grid form-grid-pair">
          {withProbability && <TextField id={`p-${s.key}`} label={t.probability} inputMode="numeric" value={String(s.probability)} onChange={(x) => patch(s.key, { probability: Math.max(0, Math.min(100, Math.round(Number(x.replace(/\D/g, '')) || 0))) })} />}
          <TextField id={`d-${s.key}`} label={t.rotting} inputMode="numeric" value={s.rottingDays ? String(s.rottingDays) : ''} onChange={(x) => patch(s.key, { rottingDays: Number(x.replace(/\D/g, '')) > 0 ? Math.min(365, Number(x.replace(/\D/g, ''))) : null })} />
          <MultiSelectField id={`r-${s.key}`} label={t.requiredFields} placeholder={t.requiredNone} options={requiredOptions} value={s.requiredFields} onChange={(requiredFields) => patch(s.key, { requiredFields })} />
          <div className="field">
            <span className="field-label">{t.approvers}</span>
            <PeopleSelect label={t.approversOf(s.name)} placeholder={t.approversNone} extra={[{ value: 'manager', label: t.approverManager }]} value={s.approverIds} onChange={(approverIds) => patch(s.key, { approverIds })} />
          </div>
        </div>
      )}
      {s.kind !== 'open' && (
        <div className="form-grid form-grid-pair">
          <TextField id={`n-${s.key}`} label={t.name} value={s.name} onChange={(x) => patch(s.key, { name: x })} />
          <div className="field">
            <span className="field-label">{t.approvers}</span>
            <PeopleSelect label={t.approversOf(s.name)} placeholder={t.approversNone} extra={[{ value: 'manager', label: t.approverManager }]} value={s.approverIds} onChange={(approverIds) => patch(s.key, { approverIds })} />
          </div>
        </div>
      )}
      {s.kind === 'open' && (
        <span className="quick-actions">
          <Button spacing="compact" isDisabled={openStages[0]?.key === s.key} onClick={() => shift(s.key, -1)}>{t.moveUp}</Button>
          <Button spacing="compact" isDisabled={openStages[openCount - 1]?.key === s.key} onClick={() => shift(s.key, 1)}>{t.moveDown}</Button>
        </span>
      )}
    </div>
  );
  const rulesButton = (s: Draft) => (
    <Button spacing="compact" aria-expanded={showing === s.key} iconAfter={showing === s.key ? ChevronUpIcon : ChevronDownIcon} onClick={() => setShowing(showing === s.key ? null : s.key)}>{t.rules}</Button>
  );

  return (
    <Window onClose={() => void close()} width="medium">
      <ModalHeader>
        <ModalTitle>{!pipeline ? labels.pipelineView.newPipeline : several ? t.titleOf(pipeline.name) : t.title}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {(several || !pipeline) && <TextField id="pe-name" label={t.pipelineName} required value={name} onChange={setName} />}
          {!pipeline && copyFrom && openCount === 1 && !stages[0]?.name && <span><Button onClick={() => setStages(draftOf(copyFrom.stages, false))}>{t.copyFrom(copyFrom.name)}</Button></span>}
          <ol className="se-list" aria-label={t.stages}>
            {first.map((x) => <li key={x} className="se-row is-fixed"><span className="se-name">{x}</span></li>)}
            {stages.map((s) => (
              <li
                key={s.key}
                className={`se-item${dragging === s.key ? ' is-dragging' : ''}`}
                onDragOver={(e) => { if (dragging && s.kind === 'open') e.preventDefault(); }}
                onDrop={(e) => { e.preventDefault(); if (dragging) moveTo(dragging, s.key); setDragging(null); }}
              >
                {s.to ? (
                  <div className="se-row is-gone">
                    <span className="se-name"><s>{s.name}</s> <span>{t.goes(inStage(s))} <TextSelect label={t.goesTo(s.name)} value={s.to} onChange={(to) => patch(s.key, { to })} options={openStages.map((x) => ({ key: x.key, label: x.name || t.newStage }))} /></span></span>
                    <Button spacing="compact" onClick={() => patch(s.key, { to: undefined })}>{t.keepStage}</Button>
                  </div>
                ) : s.kind === 'open' ? (
                  <div className="se-row">
                    <span className="se-handle" draggable onDragStart={() => setDragging(s.key)} onDragEnd={() => setDragging(null)} role="button" tabIndex={0} aria-label={t.dragStage(s.name)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); shift(s.key, e.key === 'ArrowUp' ? -1 : 1); } }}>
                      <DragHandleIcon label="" size="small" color="currentColor" />
                    </span>
                    <span className="se-name"><Textfield isCompact aria-label={t.name} autoFocus={fresh === s.key} placeholder={t.newStage} value={s.name} onChange={(e) => patch(s.key, { name: e.currentTarget.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /></span>
                    {rulesButton(s)}
                    <IconButton appearance="subtle" icon={CrossIcon} label={t.removeStage(s.name)} isDisabled={openCount <= 1} onClick={() => drop(s)} />
                  </div>
                ) : (
                  <>
                    {s.kind === 'won' && <div className="se-row"><Button iconBefore={AddIcon} onClick={add}>{t.addStage}</Button></div>}
                    <div className="se-row is-fixed"><span className="se-name">{s.name}</span>{rulesButton(s)}</div>
                  </>
                )}
                {showing === s.key && !s.to && rules(s)}
              </li>
            ))}
          </ol>
          <Checkbox label={t.useChances} isChecked={withProbability} onChange={(e) => setWithProbability(e.currentTarget.checked)} />
        </div>
        {confirmDialog}
        {deleting && pipeline && (
          <Window width="small" onClose={() => setDeleting(null)}>
            <ModalHeader>
              <ModalTitle>{t.deleteTitle(pipeline.name)}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              {inside > 0 && <p className="strong">{t.deleteMoves(inside)} <TextSelect label={t.deleteTo} value={deleting.to} onChange={(to) => setDeleting({ to })} options={others.map((x) => ({ key: x.id, label: x.name }))} /></p>}
              <p>{t.deleteBody}</p>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setDeleting(null)}>{labels.common.cancel}</Button>
              <Button appearance="danger" isLoading={saving} onClick={() => void remove()}>{t.deletePipeline}</Button>
            </ModalFooter>
          </Window>
        )}
      </ModalBody>
      <ModalFooter>
        <span className="se-other">
          {several && pipeline && <Button appearance="subtle" onClick={() => setDeleting({ to: others[0]!.id })} isDisabled={!use.data}>{t.deletePipeline}</Button>}
        </span>
        <Button appearance="subtle" onClick={() => void close()}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={saving} isDisabled={!name.trim() || stages.some((s) => !s.name.trim())} onClick={() => void save()}>{labels.common.save}</Button>
      </ModalFooter>
    </Window>
  );
}
