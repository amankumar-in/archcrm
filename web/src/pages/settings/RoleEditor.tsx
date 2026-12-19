import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { Label } from '@atlaskit/form';
import { RadioGroup } from '@atlaskit/radio';
import SectionMessage from '@atlaskit/section-message';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { api } from '../../lib/api';
import type { PermissionCatalog, Role } from '../../lib/types';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useRoles } from './RolesSettings';

const s = labels.settings;

type Draft = Pick<Role, 'name' | 'description' | 'recordAccess' | 'permissions'>;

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

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      if (isNew) await api('/api/roles', { method: 'POST', json: draft });
      else await api(`/api/roles/${id}`, { method: 'PATCH', json: draft });
      await queryClient.invalidateQueries();
      navigate('/app/settings/roles');
    } catch (e) {
      setError(e as Error);
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(s.deleteRoleConfirm(role?.name ?? ''))) return;
    setError(null);
    try {
      await api(`/api/roles/${id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      navigate('/app/settings/roles');
    } catch (e) {
      setError(e as Error);
    }
  };

  return (
    <>
      <button type="button" className="back-link" onClick={() => navigate('/app/settings/roles')}>
        {s.roles}
      </button>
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
          <div className="perm-grid" role="table" aria-label={s.modulePermissions}>
            <div className="perm-row perm-head" role="row">
              <span role="columnheader">Module</span>
              {catalog.actions.map((a) => (
                <span key={a} role="columnheader" className="perm-cell">{s.action[a] ?? a}</span>
              ))}
            </div>
            {catalog.modules.map((m) => (
              <div className="perm-row" role="row" key={m.key}>
                <span role="rowheader" className="perm-module">{m.label}</span>
                {catalog.actions.map((a) => (
                  <span role="cell" className="perm-cell" key={a}>
                    {m.actions.includes(a) && (
                      <Checkbox
                        aria-label={`${m.label}: ${s.action[a] ?? a}`}
                        isChecked={has(`${m.key}.${a}`)}
                        isDisabled={!editable}
                        onChange={(e) => toggle(`${m.key}.${a}`, e.currentTarget.checked)}
                      />
                    )}
                  </span>
                ))}
              </div>
            ))}
          </div>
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
            <Button appearance="primary" isLoading={saving} onClick={save} isDisabled={draft.name.trim().length < 2}>
              {labels.common.save}
            </Button>
            <Button appearance="subtle" onClick={() => navigate('/app/settings/roles')}>{labels.common.cancel}</Button>
            {!isNew && role && !role.isSystem && (
              <Button appearance="danger" onClick={remove}>{labels.common.delete}</Button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
