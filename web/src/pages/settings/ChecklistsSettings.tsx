import { useChanged } from '../../components/Unsaved';
import { BackToSettings } from './SettingsHome';
import Button, { IconButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { ErrorMessage, HelperMessage, Label } from '@atlaskit/form';
import { AddIcon } from '../../ui/icons';
import { ArrowDownIcon } from '../../ui/icons';
import { ArrowUpIcon } from '../../ui/icons';
import { DeleteIcon } from '../../ui/icons';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, useConfirm } from '../../components/common';
import { CreatePanel } from '../../components/CreatePanel';
import { DataTable, type Column } from '../../components/DataTable';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { useVisitOptions } from '../../lib/visits';
import { labels } from '../../labels';
import type { Checklist } from '../visits/VisitChecklists';

const t = labels.checklists;
type Item = Checklist['items'][number];
const types: Item['type'][] = ['check', 'number', 'text', 'choice', 'photo'];

/** Settings > Site checklists: the firm's own site-survey forms, offered on visits of the chosen purposes. */
export function ChecklistsSettings() {
  const q = useQuery({ queryKey: ['visit-checklists'], queryFn: () => api<{ checklists: Checklist[] }>('/api/visit-checklists') });
  const purposes = useVisitOptions().data?.purposes ?? [];
  const queryClient = useQueryClient();
  const [confirm, confirmUi] = useConfirm();
  const [editing, setEditing] = useState<Checklist | 'new' | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['visit-checklists'] });
  const columns: Array<Column<Checklist>> = [
    { key: 'name', label: t.colName, fixed: true, render: (c) => <span className="cell-main">{c.name}</span>, value: (c) => c.name, filter: 'text' },
    { key: 'purposes', label: t.colPurposes, render: (c) => (c.purposes.length ? c.purposes.map((p) => purposes.find((x) => x.key === p)?.label ?? p).join(', ') : t.everyVisit) },
    { key: 'items', label: t.colItems, align: 'end', render: (c) => String(c.items.length), value: (c) => c.items.length },
  ];
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} actions={<Button appearance="primary" onClick={() => setEditing('new')}>{t.create}</Button>} />
      <DataTable
        id="visit-checklists"
        rows={q.data?.checklists ?? []}
        columns={columns}
        rowKey={(c) => c.id}
        onRowClick={(c) => setEditing(c)}
        noun={t.count}
        empty={<p className="muted">{t.empty}</p>}
        rowActions={(c) => (
          <IconButton
            appearance="subtle"
            spacing="compact"
            icon={DeleteIcon}
            label={t.remove(c.name)}
            onClick={async () => {
              if (!(await confirm({ title: t.removeTitle(c.name), body: t.removeBody, action: t.removeAction, danger: true }))) return;
              await api(`/api/visit-checklists/${c.id}`, { method: 'DELETE' });
              await refresh();
            }}
          />
        )}
      />
      {confirmUi}
      {editing && <ChecklistPanel list={editing === 'new' ? null : editing} purposes={purposes} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

function ChecklistPanel({ list, purposes, onClose, onSaved }: { list: Checklist | null; purposes: Array<{ key: string; label: string }>; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [name, setName] = useState(list?.name ?? '');
  const [chosen, setChosen] = useState<string[]>(list?.purposes ?? []);
  const [items, setItems] = useState<Item[]>(() => list?.items ?? [{ id: `i${Date.now().toString(36)}`, label: '', type: 'check', required: false }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { changed } = useChanged([name, chosen, items]);
  const patch = (i: number, p: Partial<Item>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setItems(next);
  };
  const purposeOptions = purposes.map((p) => ({ value: p.key, label: p.label }));
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const json = { name, purposes: chosen, items: items.filter((i) => i.label.trim()) };
      if (list) await api(`/api/visit-checklists/${list.id}`, { method: 'PUT', json });
      else await api('/api/visit-checklists', { method: 'POST', json });
      await onSaved();
      toast(t.saved(name), { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.failed);
    } finally {
      setSaving(false);
    }
  };
  return (
    <CreatePanel title={list ? t.editTitle(list.name) : t.create} onClose={onClose} dirty={changed && !saving}>
      {(_round, _another, close) => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="field">
            <Label htmlFor="cl-name">{t.name}</Label>
            <Textfield id="cl-name" autoFocus value={name} placeholder={t.namePlaceholder} onChange={(e) => setName(e.currentTarget.value)} />
          </div>
          <div className="field">
            <Label htmlFor="cl-purposes">{t.purposes}</Label>
            <Select classNamePrefix="modal-select" inputId="cl-purposes" isMulti options={purposeOptions} value={purposeOptions.filter((o) => chosen.includes(o.value))} onChange={(l) => setChosen(l.map((o) => o.value))} placeholder={t.everyVisit} />
            <HelperMessage>{t.purposesHelp}</HelperMessage>
          </div>
          <fieldset className="fieldset fb">
            <legend className="field-legend">{t.items}</legend>
            {items.map((it, i) => (
              <div key={it.id} className="fb-q">
                <div className="auto-row">
                  <Textfield aria-label={t.itemLabel} placeholder={t.itemPlaceholder} value={it.label} onChange={(e) => patch(i, { label: e.currentTarget.value })} />
                  <Select classNamePrefix="modal-select" aria-label={t.itemType} options={types.map((k) => ({ value: k, label: t.types[k] }))} value={{ value: it.type, label: t.types[it.type] }} onChange={(o) => o && patch(i, { type: o.value })} />
                </div>
                <div className="auto-row">
                  {it.type === 'choice' && <Textfield aria-label={t.options} placeholder={t.optionsPlaceholder} value={(it.options ?? []).join(', ')} onChange={(e) => patch(i, { options: e.currentTarget.value.split(',').map((x) => x.trim()).filter(Boolean) })} />}
                  {it.type === 'number' && <Textfield aria-label={t.unit} placeholder={t.unitPlaceholder} value={it.unit ?? ''} onChange={(e) => patch(i, { unit: e.currentTarget.value || null })} />}
                  <Checkbox isChecked={it.required} onChange={(e) => patch(i, { required: e.currentTarget.checked })} label={t.required} />
                  <span className="quick-actions">
                    <IconButton appearance="subtle" spacing="compact" icon={ArrowUpIcon} label={t.up} onClick={() => move(i, -1)} />
                    <IconButton appearance="subtle" spacing="compact" icon={ArrowDownIcon} label={t.down} onClick={() => move(i, 1)} />
                    <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={t.removeItem} onClick={() => setItems(items.filter((_, j) => j !== i))} />
                  </span>
                </div>
              </div>
            ))}
            <div>
              <Button iconBefore={AddIcon} onClick={() => setItems([...items, { id: `i${Date.now().toString(36)}`, label: '', type: 'check', required: false }])}>{t.addItem}</Button>
            </div>
          </fieldset>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="form-actions create-panel-foot">
            <Button appearance="subtle" onClick={close}>{labels.common.cancel}</Button>
            <Button type="submit" appearance="primary" isLoading={saving}>{list ? labels.common.save : t.createBtn}</Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}
