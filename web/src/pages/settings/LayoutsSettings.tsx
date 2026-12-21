import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField } from '../../components/fields';
import { RecordTabs } from '../../components/Record';
import { toast } from '../../components/Toast';
import { api } from '../../lib/api';
import { useAllFields } from '../../lib/fields';
import type { LayoutObject } from '../../lib/layouts';
import { labels } from '../../labels';

const t = labels.layouts;
const objects: LayoutObject[] = ['lead', 'contact', 'deal', 'project'];

/** Settings, Page layouts (Salesforce page layouts per profile): per record kind and role, the fields on the page. */
export function LayoutsSettings() {
  const [object, setObject] = useState<LayoutObject>('lead');
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<{ roles: Array<{ id: string; key: string; name: string }> }>('/api/roles') });
  const [roleKey, setRoleKey] = useState<string | null>(null);
  const role = roleKey ?? roles.data?.roles.find((r) => r.key !== 'owner')?.key ?? roles.data?.roles[0]?.key ?? null;
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={t.title} description={t.intro} />
      <RecordTabs label={t.title} tabs={objects.map((k) => ({ key: k, label: t.objects[k] ?? k }))} active={object} onChange={setObject} />
      <ErrorNotice error={roles.error} />
      {roles.isPending || !role ? (
        <Loading />
      ) : (
        <div className="stack">
          <div className="form-grid">
            <SelectField id="layout-role" label={t.role} options={(roles.data?.roles ?? []).map((r) => ({ key: r.key, label: r.name }))} value={role} onChange={(k) => setRoleKey(k)} />
          </div>
          <LayoutEditor key={`${object}-${role}`} object={object} roleKey={role} roleName={roles.data?.roles.find((r) => r.key === role)?.name ?? role} />
        </div>
      )}
    </>
  );
}

function LayoutEditor({ object, roleKey, roleName }: { object: LayoutObject; roleKey: string; roleName: string }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['layouts', object], queryFn: () => api<{ layouts: Array<{ roleKey: string; hidden: string[] }> }>(`/api/layouts?object=${object}`) });
  const custom = (useAllFields().data?.fields ?? []).filter((f) => f.object === object);
  const saved = q.data?.layouts.find((l) => l.roleKey === roleKey)?.hidden;
  const [hidden, setHidden] = useState<string[] | null>(null);
  const current = new Set(hidden ?? saved ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  if (q.isPending) return <Loading />;
  const toggle = (key: string, show: boolean) => {
    const next = new Set(current);
    if (show) next.delete(key);
    else next.add(key);
    setHidden([...next]);
  };
  const standard = Object.entries(t.fields[object] ?? {});
  return (
    <>
      <ErrorNotice error={error ?? q.error} />
      <Panel title={t.standard}>
        <div className="stack-sm">
          {standard.map(([key, label]) => (
            <Checkbox key={key} label={label} isChecked={!current.has(key)} onChange={(e) => toggle(key, e.currentTarget.checked)} />
          ))}
        </div>
      </Panel>
      {custom.length > 0 && (
        <Panel title={t.custom}>
          <div className="stack-sm">
            {custom.map((f) => (
              <Checkbox key={f.key} label={f.label} isChecked={!current.has(f.key)} onChange={(e) => toggle(f.key, e.currentTarget.checked)} />
            ))}
          </div>
        </Panel>
      )}
      <span>
        <Button
          appearance="primary"
          isLoading={busy}
          isDisabled={hidden === null}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/layouts/${object}/${roleKey}`, { method: 'PUT', json: { hidden: [...current] } });
              await Promise.all([queryClient.invalidateQueries({ queryKey: ['layouts', object] }), queryClient.invalidateQueries({ queryKey: ['layouts-mine'] })]);
              setHidden(null);
              toast(t.saved(roleName), { kind: 'success' });
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {labels.common.save}
        </Button>
      </span>
    </>
  );
}
