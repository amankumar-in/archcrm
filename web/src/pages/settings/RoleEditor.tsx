import { useChanged, useUnsaved } from '../../components/Unsaved';
import Button from '../../ui/Button';
import { BackLink } from '../../ui/BackLink';
import { Checkbox } from '@atlaskit/checkbox';
import { Label } from '@atlaskit/form';
import { RadioGroup } from '@atlaskit/radio';
import SectionMessage from '@atlaskit/section-message';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import { useQueryClient } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { TextSelect } from '../../components/TextSelect';
import { Picks } from '../../ui/Picks';
import { useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { api } from '../../lib/api';
import type { PermissionCatalog, Role } from '../../lib/types';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useRoles } from './RolesSettings';

const s = labels.settings;

type Draft = Pick<Role, 'name' | 'description' | 'recordAccess' | 'permissions'>;

// Nearly every role fits one of these; the four actions stay for the odd one that doesn't.
const wanted: Record<string, string[]> = { none: [], view: ['view'], edit: ['view', 'create', 'edit'], full: ['view', 'create', 'edit', 'delete'] };
const levels = (actions: string[]) => (Object.keys(s.levels) as Array<keyof typeof s.levels>).filter((k) => (actions.length === 1 ? k === 'none' || k === 'view' : true)).map((key) => ({ key: key as string, label: s.levels[key] }));
function levelOf(on: string[], actions: string[]) {
  return ['none', 'view', 'edit', 'full'].find((k) => { const want = actions.filter((x) => wanted[k]!.includes(x)); return want.length === on.length && want.every((x) => on.includes(x)); }) ?? 'custom';
}

export function RoleEditor() {
  const { id } = useParams();
  const roles = useRoles();
  if (roles.isPending) return <Loading />;
  if (!roles.data) return <ErrorNotice error={roles.error} />;
  const role = roles.data.roles.find((r) => r.id === id);
  if (id !== 'new' && !role) return <ErrorNotice error={new Error('Role not found.')} />;
  // Keyed by role so the form resets when moving between roles.
  return <RoleForm key={id} role={role} catalog={roles.data.catalog} />;
}

function RoleForm({ role, catalog }: { role?: Role; catalog: PermissionCatalog }) {
  const isNew = !role;
  const id = role?.id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [draft, setDraft] = useState<Draft>(() =>
    role
      ? { name: role.name, description: role.description, recordAccess: role.recordAccess, permissions: role.permissions }
      : { name: '', description: '', recordAccess: 'own', permissions: [] },
  );
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  const { changed } = useChanged(draft);
  const unsaved = useUnsaved(changed && !saving);
  const locked = role?.key === 'owner';
  const editable = can('settings.roles') && !locked;
  const has = (p: string) => draft.permissions.includes(p);
  // View is the base permission: Create, Edit and Delete need it, and removing View removes them.
  const toggle = (p: string, on: boolean) => {
    const [mod, action] = p.split('.');
    let next = on ? [...draft.permissions, p] : draft.permissions.filter((x) => x !== p);
    if (on && action !== 'view' && catalog.modules.some((m) => m.key === mod)) next.push(`${mod}.view`);
    if (!on && action === 'view') next = next.filter((x) => !x.startsWith(`${mod}.`));
    setDraft({ ...draft, permissions: [...new Set(next)] });
  };

  /** Modules whose actions are being chosen one by one. */
  const [each, setEach] = useState<string[]>([]);
  const setLevel = (m: PermissionCatalog['modules'][number], level: string) => {
    if (level === 'custom') return setEach([...each, m.key]);
    setEach(each.filter((x) => x !== m.key));
    const rest = draft.permissions.filter((x) => !x.startsWith(`${m.key}.`));
    setDraft({ ...draft, permissions: [...rest, ...m.actions.filter((x) => wanted[level]!.includes(x)).map((x) => `${m.key}.${x}`)] });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      if (isNew) await api('/api/roles', { method: 'POST', json: draft });
      else await api(`/api/roles/${id}`, { method: 'PATCH', json: draft });
      await queryClient.invalidateQueries();
      unsaved.release();
      navigate('/app/settings/roles');
    } catch (e) {
      setError(e as Error);
      setSaving(false);
    }
  };

  const [confirm, confirmDialog] = useConfirm();
  const remove = async () => {
    if (!(await confirm({ title: s.deleteRoleConfirm(role?.name ?? ''), action: labels.common.delete, danger: true }))) return;
    setError(null);
    try {
      await api(`/api/roles/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      unsaved.release();
      navigate('/app/settings/roles');
    } catch (e) {
      setError(e as Error);
    }
  };

  return (
    <>
      {confirmDialog}
      <div><BackLink to="/app/settings/roles">{s.roles}</BackLink></div>
      <PageHeader title={role ? role.name : s.newRole} />
      <div className="stack">
        {locked && (
          <SectionMessage appearance="information">
            <p>{s.ownerLocked}</p>
          </SectionMessage>
        )}
        {!can('settings.roles') && (
          <SectionMessage appearance="information">
            <p>{s.noPermission}</p>
          </SectionMessage>
        )}
        <ErrorNotice error={error} />

        <Panel>
          <div className="form">
            <div>
              <Label htmlFor="role-name">
                {s.roleName}
                <span className="required" aria-hidden="true"> *</span>
              </Label>
              <Textfield id="role-name" value={draft.name} isDisabled={!editable}
                onChange={(e) => setDraft({ ...draft, name: e.currentTarget.value })} />
            </div>
            <div>
              <Label htmlFor="role-description">{s.description}</Label>
              <TextArea id="role-description" value={draft.description} isDisabled={!editable} minimumRows={2} resize="vertical"
                onChange={(e) => setDraft({ ...draft, description: e.currentTarget.value })} />
            </div>
          </div>
        </Panel>

        <Panel title={s.recordAccess}>
          <p className="muted">{s.recordAccessHelp}</p>
          <RadioGroup
            name="record-access"
            isDisabled={!editable}
            value={draft.recordAccess}
            onChange={(e) => setDraft({ ...draft, recordAccess: e.currentTarget.value as Draft['recordAccess'] })}
            options={catalog.recordAccess.map((r) => ({ name: 'record-access', value: r.key, label: `${r.label}: ${r.description}` }))}
          />
        </Panel>

        <Panel title={s.modulePermissions}>
          <dl className="lines role-lines">
            {catalog.modules.map((m) => {
              const on = m.actions.filter((x) => has(`${m.key}.${x}`));
              const level = levelOf(on, m.actions);
              const custom = level === 'custom' || each.includes(m.key);
              return (
                <Fragment key={m.key}>
                  <dt>{m.label}</dt>
                  <dd>
                    {editable ? (
                      <TextSelect label={m.label} value={custom ? 'custom' : level} options={levels(m.actions)} onChange={(x) => setLevel(m, x)} />
                    ) : (
                      levels(m.actions).find((x) => x.key === level)?.label
                    )}
                    {custom && editable && (
                      <Picks label={m.label} options={m.actions.map((x) => ({ key: x, label: s.action[x] ?? x }))} value={on} onChange={(x) => toggle(`${m.key}.${x}`, !has(`${m.key}.${x}`))} />
                    )}
                  </dd>
                </Fragment>
              );
            })}
          </dl>
        </Panel>

        <Panel title={s.otherPermissions}>
          <div className="checkbox-list">
            {catalog.admin.map((p) => (
              <Checkbox key={p.key} label={p.label} isChecked={has(p.key)} isDisabled={!editable}
                onChange={(e) => toggle(p.key, e.currentTarget.checked)} />
            ))}
          </div>
        </Panel>

        {editable && (
          <div className="form-actions">
            <Button appearance="subtle" onClick={() => navigate('/app/settings/roles')}>{labels.common.cancel}</Button>
            <Button appearance="primary" isLoading={saving} onClick={save} isDisabled={draft.name.trim().length < 2}>
              {labels.common.save}
            </Button>
            {!isNew && role && !role.isSystem && (
              <Button appearance="danger" onClick={remove}>{labels.common.delete}</Button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
