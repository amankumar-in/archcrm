import { useChanged } from '../../components/Unsaved';
import { TextField } from '../../components/fields';
import { useRoles } from './RolesSettings';
import Button, { IconButton } from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import { ErrorMessage, HelperMessage, Label } from '@atlaskit/form';
import { AddIcon } from '../../ui/icons';
import { ArrowDownIcon } from '../../ui/icons';
import { ArrowUpIcon } from '../../ui/icons';
import { DeleteIcon } from '../../ui/icons';
import Lozenge from '../../components/Lozenge';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { BackToSettings } from './SettingsHome';
import { PageHeader, useConfirm } from '../../components/common';
import { CreatePanel } from '../../components/CreatePanel';
import { DataTable, type Column } from '../../components/DataTable';
import { Picks } from '../../ui/Picks';
import { Tabs } from '../../ui/Tabs';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { useFields, fieldObjects, fieldTypes, isCustomObject, useAllFields, type CustomField, type FieldObject, type FieldType } from '../../lib/fields';
import { linkTargets, useCustomObjects, type CustomObject } from '../../lib/custom-objects';

/** A record kind's name: built-in, or the firm's own object's label. */
const objectName = (k: FieldObject, own: CustomObject[]) => (isCustomObject(k) ? (own.find((o) => o.key === k)?.label ?? k) : t.objects[k]);
import { labels } from '../../labels';

const t = labels.fields;

/**
 * Settings > Fields (HubSpot's Properties, Salesforce's Fields & Relationships): each firm adds its own fields to
 * leads, contacts, deals, projects, tasks and site visits. They then show on the record, in the create panel when
 * chosen, as list columns and filters, and in import and export.
 */
export function FieldsSettings() {
  const [params, setParams] = useSearchParams();
  const own = useCustomObjects().data?.objects ?? [];
  const objects: FieldObject[] = [...fieldObjects.filter((o) => o !== 'deal'), ...own.map((o) => o.key)];
  const asked = params.get('object') ?? '';
  const object = (objects.includes(asked as FieldObject) || isCustomObject(asked) ? asked : 'lead') as FieldObject;
  const all = useAllFields();
  const queryClient = useQueryClient();
  const [confirm, confirmUi] = useConfirm();
  const [editing, setEditing] = useState<CustomField | 'new' | null>(null);
  const under = (f: CustomField) => (f.object === 'deal' ? 'lead' : f.object);
  const fields = (all.data?.fields ?? []).filter((f) => under(f) === object);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['custom-fields'] });
  const move = async (f: CustomField, by: number) => {
    const ids = fields.filter((x) => x.object === f.object).map((x) => x.id);
    const i = ids.indexOf(f.id);
    const j = i + by;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    await api('/api/custom-fields/reorder', { method: 'POST', json: { ids } });
    await refresh();
  };
  const columns: Array<Column<CustomField>> = [
    { key: 'label', label: t.colLabel, fixed: true, render: (f) => <span className="cell-main">{f.label}</span>, value: (f) => f.label, filter: 'text' },
    { key: 'type', label: t.colType, render: (f) => (f.type === 'link' && f.linkObject ? t.linkTo(objectName(f.linkObject as FieldObject, own)) : t.types[f.type]), value: (f) => t.types[f.type], filter: fieldTypes.map((k) => ({ value: t.types[k], label: t.types[k] })) },
    ...(object === 'lead' ? [{ key: 'when', label: t.whenLabel, value: (f: CustomField) => t.when[f.object as 'lead'], render: (f: CustomField) => t.when[f.object as 'lead'] }] : []),
    { key: 'group', label: t.colGroup, render: (f) => f.groupName, value: (f) => f.groupName },
    { key: 'rules', label: t.colRules, render: (f) => <span className="quick-actions">{f.required && <Lozenge appearance="moved">{t.required}</Lozenge>}{(f.showOnCreate || f.required) && <Lozenge>{t.onCreate}</Lozenge>}</span> },
    { key: 'key', label: t.colKey, hidden: true, render: (f) => <code>{f.key}</code>, value: (f) => f.key },
  ];
  return (
    <>
      <BackToSettings />
      <PageHeader
        title={t.title}
        actions={<Button appearance="primary" onClick={() => setEditing('new')}>{t.create}</Button>}
      />
      <Tabs
        label={t.objectsLabel}
        tabs={objects.map((k) => ({ key: k, label: objectName(k, own), count: (all.data?.fields ?? []).filter((f) => under(f) === k).length }))}
        value={object}
        onChange={(k) => setParams({ object: k }, { replace: true })}
      />
      <DataTable
        id={`fields-${object}`}
        rows={fields}
        columns={columns}
        rowKey={(f) => f.id}
        onRowClick={(f) => setEditing(f)}
        noun={(n) => t.count(n)}
        empty={<p className="muted">{t.empty(objectName(object, own))}</p>}
        rowActions={(f) => (
          <span className="quick-actions">
            <IconButton appearance="subtle" spacing="compact" icon={ArrowUpIcon} label={t.moveUp} onClick={() => void move(f, -1)} />
            <IconButton appearance="subtle" spacing="compact" icon={ArrowDownIcon} label={t.moveDown} onClick={() => void move(f, 1)} />
            <IconButton
              appearance="subtle"
              spacing="compact"
              icon={DeleteIcon}
              label={t.archive(f.label)}
              onClick={async () => {
                if (!(await confirm({ title: t.archiveTitle(f.label), body: t.archiveBody, action: t.archiveConfirm, danger: true }))) return;
                await api(`/api/custom-fields/${f.id}`, { method: 'DELETE' });
                await refresh();
                toast(t.archived(f.label), { kind: 'success', actions: [{ label: t.undo, run: async () => { await api(`/api/custom-fields/${f.id}`, { method: 'PATCH', json: { restore: true } }); await refresh(); } }] });
              }}
            />
          </span>
        )}
      />
      {confirmUi}
      {editing && <FieldPanel object={object} field={editing === 'new' ? null : editing} groups={[...new Set(fields.map((f) => f.groupName))]} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

/** Create or edit one field in the shared create panel (HubSpot's Create property). */
function FieldPanel({ object: tab, field, groups, onClose, onSaved }: { object: FieldObject; field: CustomField | null; groups: string[]; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const own = useCustomObjects().data?.objects ?? [];
  const [object, setObject] = useState<FieldObject>((field?.object as FieldObject | undefined) ?? tab);
  const [label, setLabel] = useState(field?.label ?? '');
  const [type, setType] = useState<FieldType>(field?.type ?? 'text');
  const [options, setOptions] = useState<Array<{ key?: string; label: string }>>(field?.options ?? [{ label: '' }, { label: '' }]);
  const [groupName, setGroupName] = useState(field?.groupName ?? 'Details');
  const [description, setDescription] = useState(field?.description ?? '');
  const [required, setRequired] = useState(field?.required ?? false);
  const [showOnCreate, setShowOnCreate] = useState(field?.showOnCreate ?? false);
  const [linkObject, setLinkObject] = useState(field?.linkObject ?? 'contact');
  const targets = [...linkTargets.filter((k) => k !== 'deal' || linkObject === 'deal'), ...own.map((o) => o.key)].map((k) => ({ value: k as string, label: objectName(k as FieldObject, own) }));
  const [formula, setFormula] = useState(field?.formula ?? '');
  const [formulaFormat, setFormulaFormat] = useState<'number' | 'currency'>(field?.formulaFormat ?? 'number');
  const [hiddenFrom, setHiddenFrom] = useState<string[]>(field?.hiddenFromRoles ?? []);
  const roles = (useRoles().data?.roles ?? []).filter((r) => r.key !== 'owner');
  const [dependsOn, setDependsOn] = useState<{ field: string; map: Record<string, string[]> } | null>(field?.dependsOn ?? null);
  const siblings = useFields(object).filter((x) => x.key !== field?.key);
  const numberFields = siblings.filter((x) => x.type === 'number' || x.type === 'currency' || x.type === 'formula');
  const selectFields = siblings.filter((x) => x.type === 'select');
  const parent = selectFields.find((x) => x.key === dependsOn?.field);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasOptions = type === 'select' || type === 'multi_select';
  const { changed, restart } = useChanged([object, label, type, options, groupName, description, required, showOnCreate, linkObject, formula, formulaFormat, hiddenFrom, dependsOn]);
  const save = async (another: boolean, reset: () => void) => {
    setSaving(true);
    setError(null);
    try {
      const json = {
        label,
        type,
        options: hasOptions ? options.filter((o) => o.label.trim()) : undefined,
        groupName,
        description: description || null,
        required: type === 'formula' ? false : required,
        showOnCreate: type === 'formula' ? false : showOnCreate,
        formula: type === 'formula' ? formula : null,
        formulaFormat: type === 'formula' ? formulaFormat : null,
        linkObject: type === 'link' ? linkObject : null,
        dependsOn: type === 'select' ? dependsOn : null,
        hiddenFromRoles: hiddenFrom,
      };
      if (field) await api(`/api/custom-fields/${field.id}`, { method: 'PATCH', json });
      else await api('/api/custom-fields', { method: 'POST', json: { ...json, object } });
      await onSaved();
      toast(field ? t.updated(label) : t.created(label, objectName(object, own)), { kind: 'success' });
      if (another) reset();
      else onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.saveFailed);
    } finally {
      setSaving(false);
    }
  };
  return (
    <CreatePanel title={field ? t.editTitle(field.label) : t.createTitle(objectName(object, own))} onClose={onClose} dirty={changed && !saving}>
      {(_round, another, close) => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save(false, () => undefined);
          }}
        >
          <div className="field">
            <Label htmlFor="cf-label">{t.label}</Label>
            <Textfield id="cf-label" value={label} autoFocus isInvalid={Boolean(error && !label.trim())} onChange={(e) => setLabel(e.currentTarget.value)} />
            <HelperMessage>{t.labelHelp}</HelperMessage>
          </div>
          {tab === 'lead' && !field && (
            <div className="field">
              <span className="field-legend">{t.whenLabel}</span>
              <Picks label={t.whenLabel} value={object as 'lead' | 'deal'} options={(['lead', 'deal'] as const).map((k) => ({ key: k, label: t.when[k] }))} onChange={setObject} />
            </div>
          )}
          <div className="field">
            <Label htmlFor="cf-type">{t.type}</Label>
            <Select classNamePrefix="modal-select" inputId="cf-type" options={fieldTypes.map((k) => ({ value: k, label: t.types[k] }))} value={{ value: type, label: t.types[type] }} onChange={(o) => o && setType(o.value)} />
            <HelperMessage>{t.typeHelp[type]}</HelperMessage>
          </div>
          {hasOptions && (
            <fieldset className="field cf-options">
              <legend>{t.options}</legend>
              {options.map((o, i) => (
                <span key={i} className="cf-option">
                  <Textfield aria-label={t.optionN(i + 1)} value={o.label} onChange={(e) => setOptions(options.map((x, j) => (j === i ? { ...x, label: e.currentTarget.value } : x)))} />
                  <IconButton appearance="subtle" spacing="compact" icon={DeleteIcon} label={t.removeOption} onClick={() => setOptions(options.filter((_, j) => j !== i))} />
                </span>
              ))}
              <Button iconBefore={AddIcon} onClick={() => setOptions([...options, { label: '' }])}>{t.addOption}</Button>
            </fieldset>
          )}
          {type === 'link' && (
            <div className="field">
              <Label htmlFor="cf-link">{t.linkObject}</Label>
              <Select classNamePrefix="modal-select" inputId="cf-link" options={targets} value={targets.find((x) => x.value === linkObject) ?? null} onChange={(o) => o && setLinkObject(o.value)} />
              <HelperMessage>{t.linkObjectHelp}</HelperMessage>
            </div>
          )}
          {type === 'formula' && (
            <>
              <div className="field">
                <Label htmlFor="cf-formula">{t.formula}</Label>
                <Textfield id="cf-formula" value={formula} placeholder="{carpet_area} * {rate_per_sq_ft}" onChange={(e) => setFormula(e.currentTarget.value)} />
                <HelperMessage>{t.formulaHelp(numberFields.map((x) => `{${x.key}}`).join(', '))}</HelperMessage>
              </div>
              <div className="field">
                <Label htmlFor="cf-formula-format">{t.formulaFormat}</Label>
                <Select classNamePrefix="modal-select" inputId="cf-formula-format" options={Object.entries(t.formulaFormats).map(([value, l]) => ({ value, label: l }))} value={{ value: formulaFormat, label: t.formulaFormats[formulaFormat]! }} onChange={(o) => o && setFormulaFormat(o.value as 'number' | 'currency')} />
              </div>
            </>
          )}
          {type === 'select' && selectFields.length > 0 && (
            <fieldset className="field cf-options">
              <legend>{t.dependsOn}</legend>
              <Select classNamePrefix="modal-select"
                inputId="cf-depends"
                aria-label={t.dependsOn}
                options={[{ value: '', label: t.dependsNone }, ...selectFields.map((x) => ({ value: x.key, label: x.label }))]}
                value={parent ? { value: parent.key, label: parent.label } : { value: '', label: t.dependsNone }}
                onChange={(o) => setDependsOn(o?.value ? { field: o.value, map: {} } : null)}
              />
              {parent && (
                <>
                  <HelperMessage>{t.dependsHelp}</HelperMessage>
                  {parent.options.map((po) => (
                    <div key={po.key} className="field">
                      <Label htmlFor={`cf-dep-${po.key}`}>{t.dependsFor(po.label)}</Label>
                      <Select classNamePrefix="modal-select"
                        inputId={`cf-dep-${po.key}`}
                        isMulti
                        options={options.filter((o) => o.label.trim()).map((o) => ({ value: o.key ?? o.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''), label: o.label }))}
                        value={(dependsOn?.map[po.key] ?? []).map((k) => ({ value: k, label: options.find((o) => (o.key ?? o.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')) === k)?.label ?? k }))}
                        onChange={(list) => setDependsOn({ field: parent.key, map: { ...(dependsOn?.map ?? {}), [po.key]: list.map((x) => x.value) } })}
                      />
                    </div>
                  ))}
                </>
              )}
            </fieldset>
          )}
          <TextField id="cf-group" label={t.group} hint={t.groupHelp} value={groupName} onChange={setGroupName} suggestions={groups} autoComplete="off" />
          <div className="field">
            <Label htmlFor="cf-hidden">{t.hiddenFrom}</Label>
            <Select classNamePrefix="modal-select"
              inputId="cf-hidden"
              isMulti
              placeholder={t.hiddenNone}
              options={roles.map((r) => ({ value: r.key, label: r.name }))}
              value={roles.filter((r) => hiddenFrom.includes(r.key)).map((r) => ({ value: r.key, label: r.name }))}
              onChange={(list) => setHiddenFrom(list.map((x) => x.value))}
            />
            <HelperMessage>{t.hiddenFromHelp}</HelperMessage>
          </div>
          <div className="field">
            <Label htmlFor="cf-desc">{t.description}</Label>
            <Textfield id="cf-desc" value={description} onChange={(e) => setDescription(e.currentTarget.value)} />
          </div>
          {type !== 'formula' && (
            <>
              <Checkbox isChecked={required} onChange={(e) => setRequired(e.currentTarget.checked)} label={t.requiredLabel} />
              <Checkbox isChecked={showOnCreate || required} isDisabled={required} onChange={(e) => setShowOnCreate(e.currentTarget.checked)} label={t.onCreateLabel} />
            </>
          )}
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="form-actions create-panel-foot">
            <Button type="submit" appearance="primary" isLoading={saving}>{field ? labels.common.save : t.createBtn}</Button>
            {!field && (
              <Button
                isDisabled={saving}
                onClick={() =>
                  void save(true, () => {
                    setLabel('');
                    setOptions([{ label: '' }, { label: '' }]);
                    setDescription('');
                    setRequired(false);
                    setShowOnCreate(false);
                    restart();
                    another();
                  })
                }
              >
                {t.createAnother}
              </Button>
            )}
            <Button appearance="subtle" onClick={close}>{labels.common.cancel}</Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}
