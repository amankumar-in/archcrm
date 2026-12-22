import { useFields } from '../../lib/fields';
import Select from '@atlaskit/select';
import Button, { IconButton } from '@atlaskit/button/new';
import { DropdownItem, DropdownItemGroup } from '@atlaskit/dropdown-menu';
import { DropdownMenu } from '@atlaskit/dropdown-menu/dropdown-menu';
import AddIcon from '@atlaskit/icon/core/add';
import DeleteIcon from '@atlaskit/icon/core/delete';
import DragHandleIcon from '@atlaskit/icon/core/drag-handle-vertical';
import ShowMoreHorizontalIcon from '@atlaskit/icon/core/show-more-horizontal';
import Textfield from '@atlaskit/textfield';
import Toggle from '@atlaskit/toggle';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ErrorNotice, useConfirm } from '../../components/common';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import type { Pipeline } from '../../lib/deals';
import { useMembers } from '../../lib/leads';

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
}

/**
 * Pipedrive's pipeline editor (pipeline-deals.md 6.8): a full page with the pipeline name, the Deal probability switch,
 * Cancel and Save changes at the top, and the stages as cards side by side. Each card has its name, probability and
 * rotting days, a drag handle and Delete stage; hovering between two cards shows "+" to insert a stage there.
 * The ⋯ menu duplicates or deletes the pipeline. Booked (won) and lost stages stay last and are not deleted.
 */
export function PipelineEditor({ pipeline, onClose, onDeleted }: { pipeline: Pipeline; onClose: () => void; onDeleted: () => void }) {
  const queryClient = useQueryClient();
  const [askConfirm, confirmDialog] = useConfirm();
  const [name, setName] = useState(pipeline.name);
  const [withProbability, setWithProbability] = useState(pipeline.probabilityEnabled ?? true);
  const dealFields = useFields('deal');
  const requiredOptions = [
    { value: 'value', label: t.reqValue },
    { value: 'expectedCloseDate', label: t.reqClose },
    { value: 'ownerId', label: t.reqOwner },
    { value: 'notes', label: t.reqNotes },
    ...dealFields.map((f) => ({ value: f.key, label: f.label })),
  ];
  const [stages, setStages] = useState<Draft[]>(() => pipeline.stages.map((s) => ({ id: s.id, key: s.id, name: s.name, probability: s.probability, kind: s.kind as Kind, rottingDays: s.rottingDays ?? null, requiredFields: s.requiredFields ?? [], approverIds: s.approverIds ?? [] })));
  const [dragging, setDragging] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const changed = name !== pipeline.name || withProbability !== (pipeline.probabilityEnabled ?? true) || JSON.stringify(stages.map(({ key: _k, ...s }) => s)) !== JSON.stringify(pipeline.stages.map((s) => ({ id: s.id, name: s.name, probability: s.probability, kind: s.kind, rottingDays: s.rottingDays ?? null, requiredFields: s.requiredFields ?? [], approverIds: s.approverIds ?? [] })));
  const people = (useMembers().data?.members ?? []).filter((m) => m.status === 'active').map((m) => ({ value: m.userId, label: m.name }));

  const close = async () => {
    if (changed && !(await askConfirm({ title: t.discardTitle, body: t.discardBody, action: t.discard, danger: true }))) return;
    onClose();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('[role="alertdialog"], [role="dialog"] [role="dialog"]') && void close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const patch = (key: string, p: Partial<Draft>) => setStages((list) => list.map((s) => (s.key === key ? { ...s, ...p } : s)));
  const insertAt = (i: number) =>
    setStages((list) => {
      const next = [...list];
      // A new stage always defaults to 100% (Pipedrive), placed among the open stages.
      next.splice(i, 0, { key: `new-${Date.now()}`, name: t.newStage, probability: 100, kind: 'open', rottingDays: null, requiredFields: [], approverIds: [] });
      return next;
    });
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

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await api(`/api/pipelines/${pipeline.id}`, {
        method: 'PUT',
        json: { name: name.trim(), probabilityEnabled: withProbability, stages: stages.map(({ id, name: n, probability, kind, rottingDays, requiredFields, approverIds }) => ({ id, name: n.trim(), probability, kind, rottingDays, requiredFields, approverIds })) },
      });
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['deals'] }), queryClient.invalidateQueries({ queryKey: ['pipelines'] })]);
      toast(t.saved, { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setSaving(false);
    }
  };
  const duplicate = async () => {
    try {
      await api(`/api/pipelines/${pipeline.id}/duplicate`, { method: 'POST', quiet: true });
      await queryClient.invalidateQueries({ queryKey: ['pipelines'] });
      toast(t.duplicated(pipeline.name), { kind: 'success' });
    } catch (e) {
      setError(e as Error);
    }
  };
  const remove = async () => {
    if (!(await askConfirm({ title: t.deleteTitle(pipeline.name), body: t.deleteBody, action: t.deletePipeline, danger: true }))) return;
    try {
      await api(`/api/pipelines/${pipeline.id}`, { method: 'DELETE', quiet: true });
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['deals'] }), queryClient.invalidateQueries({ queryKey: ['pipelines'] })]);
      toast(t.deleted(pipeline.name));
      onDeleted();
    } catch (e) {
      setError(e as Error);
    }
  };

  /** Zoho CRM's approval process, per stage: a deal waits until one of these people approves it. */
  const approvers = (s: Draft) => (
    <label className="pe-field">
      <span>{t.approvers}</span>
      <Select
        isMulti
        spacing="compact"
        aria-label={t.approversOf(s.name)}
        placeholder={t.approversNone}
        options={people}
        value={people.filter((o) => s.approverIds.includes(o.value))}
        onChange={(list) => patch(s.key, { approverIds: list.map((o) => o.value) })}
      />
      {s.approverIds.length > 0 && <span className="muted">{t.approversHint}</span>}
    </label>
  );

  return createPortal(
    <div className="pe-page" role="dialog" aria-modal="true" aria-label={t.title}>
      <header className="pe-top">
        <div className="pe-name">
          <label htmlFor="pe-name">{t.pipelineName}</label>
          <Textfield id="pe-name" value={name} onChange={(e) => setName(e.currentTarget.value)} />
        </div>
        <label className="pe-prob" htmlFor="pe-prob">
          <Toggle id="pe-prob" isChecked={withProbability} onChange={() => setWithProbability((v) => !v)} label={t.dealProbability} />
          <span>{t.dealProbability}</span>
          <span className="pe-hint" title={t.probabilityHint}>{t.probabilityHintShort}</span>
        </label>
        <span className="spacer" />
        <Button appearance="subtle" onClick={() => void close()}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={saving} isDisabled={!name.trim() || stages.some((s) => !s.name.trim())} onClick={() => void save()}>
          {t.saveChanges}
        </Button>
        <DropdownMenu<HTMLButtonElement>
          placement="bottom-end"
          shouldRenderToParent
          trigger={({ triggerRef, isSelected: _s, testId: _t, ...props }) => <IconButton {...props} ref={triggerRef} icon={ShowMoreHorizontalIcon} label={t.more} />}
        >
          <DropdownItemGroup>
            <DropdownItem onClick={() => void duplicate()}>{t.duplicatePipeline}</DropdownItem>
            <DropdownItem onClick={() => void remove()}>{t.deletePipeline}</DropdownItem>
          </DropdownItemGroup>
        </DropdownMenu>
      </header>
      <ErrorNotice error={error} />
      <ol className="pe-stages" aria-label={t.stages}>
        {stages.map((s, i) => {
          const open = s.kind === 'open';
          return (
            <li
              key={s.key}
              className={['pe-stage', open ? '' : 'is-fixed', dragging === s.key ? 'is-dragging' : ''].filter(Boolean).join(' ')}
              onDragOver={(e) => {
                if (dragging && open) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging) moveTo(dragging, s.key);
                setDragging(null);
              }}
            >
              {/* Hovering the gap before a stage shows "+" to insert one there (open stages only). */}
              {open && (
                <button type="button" className="pe-insert" aria-label={t.insertBefore(s.name)} onClick={() => insertAt(i)}>
                  <AddIcon label="" size="small" color="currentColor" />
                </button>
              )}
              <div className="pe-card">
                <div className="pe-card-head">
                  <strong>{s.name || t.newStage}</strong>
                  {withProbability && <span className="pe-card-prob">{t.percent(s.kind === 'won' ? 100 : s.kind === 'lost' ? 0 : s.probability)}</span>}
                  {open && (
                    <span className="pe-handle" draggable onDragStart={() => setDragging(s.key)} onDragEnd={() => setDragging(null)} role="button" tabIndex={0} aria-label={t.dragStage(s.name)}>
                      <DragHandleIcon label="" size="small" color="currentColor" />
                    </span>
                  )}
                </div>
                <label className="pe-field">
                  <span>{t.name}</span>
                  <Textfield isCompact value={s.name} onChange={(e) => patch(s.key, { name: e.currentTarget.value })} />
                </label>
                {open ? (
                  <>
                    {withProbability && (
                      <label className="pe-field">
                        <span>{t.probability}</span>
                        <Textfield isCompact type="number" min={0} max={100} value={String(s.probability)} onChange={(e) => patch(s.key, { probability: Math.max(0, Math.min(100, Math.round(Number(e.currentTarget.value) || 0))) })} elemAfterInput={<span className="input-suffix">%</span>} />
                      </label>
                    )}
                    <label className="pe-field">
                      <span>{t.rotting}</span>
                      <Textfield isCompact type="number" min={1} max={365} placeholder={t.rottingOff} value={s.rottingDays ? String(s.rottingDays) : ''} onChange={(e) => patch(s.key, { rottingDays: Number(e.currentTarget.value) > 0 ? Math.min(365, Math.round(Number(e.currentTarget.value))) : null })} elemAfterInput={<span className="input-suffix">{t.days}</span>} />
                    </label>
                    {/* Stage rules (Pipedrive's required fields per stage): a deal can't enter until these are filled. */}
                    <label className="pe-field">
                      <span>{t.requiredFields}</span>
                      <Select
                        isMulti
                        spacing="compact"
                        aria-label={t.requiredFields}
                        placeholder={t.requiredNone}
                        options={requiredOptions}
                        value={requiredOptions.filter((o) => s.requiredFields.includes(o.value))}
                        onChange={(list) => patch(s.key, { requiredFields: list.map((o) => o.value) })}
                      />
                    </label>
                    {approvers(s)}
                    <Button appearance="subtle" spacing="compact" iconBefore={DeleteIcon} isDisabled={stages.filter((x) => x.kind === 'open').length <= 1} onClick={() => setStages((list) => list.filter((x) => x.key !== s.key))}>
                      {t.deleteStage}
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="pe-fixed-note">{s.kind === 'won' ? t.wonNote : t.lostNote}</p>
                    {approvers(s)}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {confirmDialog}
    </div>,
    document.body,
  );
}
