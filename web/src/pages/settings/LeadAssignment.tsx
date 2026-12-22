import { useSession } from '../../session/SessionProvider';
import { PeopleField } from '../../components/People';
import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { RadioGroup } from '@atlaskit/radio';
import SectionMessage from '@atlaskit/section-message';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { MultiSelectField, SelectField, TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { useLeadOptions } from '../../lib/leads';
import type { AssignmentRule } from '../../lib/lead-sources';
import { labels } from '../../labels';
import { BackToSettings } from './SettingsHome';

const r = labels.capture.rules;

type Draft = AssignmentRule & { key: number; citiesText: string };

let nextKey = 1;
const toDraft = (rule: AssignmentRule): Draft => ({ ...rule, key: nextKey++, citiesText: rule.cities.join(', ') });

export function LeadAssignment() {
  const queryClient = useQueryClient();
  const options = useLeadOptions().data;
  const rules = useQuery({ queryKey: ['lead-assignment'], queryFn: () => api<{ rules: AssignmentRule[] }>('/api/lead-assignment') });
  const people = useQuery({ queryKey: ['lead-assignment-options'], queryFn: () => api<{ members: Array<{ id: string; name: string }> }>('/api/lead-assignment/options') });
  const [edited, setDrafts] = useState<Draft[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const initial = useMemo(() => rules.data?.rules.map(toDraft) ?? null, [rules.data]);
  const drafts = edited ?? initial;

  if (rules.isPending || people.isPending || !drafts) return <Loading />;
  if (rules.isError) return <ErrorNotice error={rules.error} />;
  // Only people who can work leads take turns.
  const able = (people.data?.members ?? []).map((m) => m.id);

  const change = (key: number, patch: Partial<Draft>) => {
    setSaved(false);
    setDrafts(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };
  const move = (index: number, by: number) => {
    const next = [...drafts];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    setSaved(false);
    setDrafts(next);
  };

  return (
    <>
      <BackToSettings />
      <PageHeader title={labels.capture.assignment} description={r.intro} />
      <ResponseLimit />
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          setError(null);
          setSaved(false);
          try {
            const res = await api<{ rules: AssignmentRule[] }>('/api/lead-assignment', {
              method: 'PUT',
              json: {
                rules: drafts.map(({ name, active, sources, services, method, userIds, citiesText }) => ({
                  name,
                  active,
                  sources,
                  services,
                  method,
                  userIds,
                  cities: citiesText.split(',').map((x) => x.trim()).filter(Boolean),
                })),
              },
            });
            setDrafts(res.rules.map(toDraft));
            await queryClient.invalidateQueries({ queryKey: ['lead-sources'] });
            setSaved(true);
          } catch (err) {
            setError(err as Error);
          } finally {
            setSaving(false);
          }
        }}
      >
        <ErrorNotice error={error} />
        {saved && <SectionMessage appearance="success"><p>{r.saved}</p></SectionMessage>}
        {drafts.length === 0 && <p className="muted">{r.none}</p>}
        {drafts.map((d, index) => (
          <Panel key={d.key} title={`${index + 1}. ${d.name || r.name}`}>
            <div className="form">
              <TextField id={`rule-name-${d.key}`} label={r.name} value={d.name} onChange={(v) => change(d.key, { name: v })} required />
              <MultiSelectField id={`rule-sources-${d.key}`} label={r.sources} value={d.sources} options={options?.sources ?? []} onChange={(v) => change(d.key, { sources: v })} />
              <TextField id={`rule-cities-${d.key}`} label={r.cities} value={d.citiesText} onChange={(v) => change(d.key, { citiesText: v })} hint={r.citiesHint} />
              <MultiSelectField id={`rule-services-${d.key}`} label={r.services} value={d.services} options={options?.services ?? []} onChange={(v) => change(d.key, { services: v })} />
              <fieldset className="fieldset">
                <legend className="field-legend">{r.method}</legend>
                <RadioGroup
                  name={`rule-method-${d.key}`}
                  value={d.method}
                  onChange={(e) => change(d.key, { method: e.currentTarget.value as Draft['method'] })}
                  options={[
                    { name: `rule-method-${d.key}`, value: 'round_robin', label: r.roundRobin },
                    { name: `rule-method-${d.key}`, value: 'single', label: r.single },
                  ]}
                />
              </fieldset>
              <PeopleField id={`rule-people-${d.key}`} label={r.people} required value={d.userIds} only={able} onChange={(v) => change(d.key, { userIds: d.method === 'single' ? v.slice(-1) : v })} />
              <Checkbox label={r.active} isChecked={d.active} onChange={(e) => change(d.key, { active: e.currentTarget.checked })} />
              <div className="form-actions">
                <Button appearance="subtle" isDisabled={index === 0} onClick={() => move(index, -1)}>
                  {r.moveUp}
                </Button>
                <Button appearance="subtle" isDisabled={index === drafts.length - 1} onClick={() => move(index, 1)}>
                  {r.moveDown}
                </Button>
                <Button appearance="subtle" onClick={() => setDrafts(drafts.filter((x) => x.key !== d.key))}>
                  {r.remove}
                </Button>
              </div>
            </div>
          </Panel>
        ))}
        <div className="form-actions form-actions-sticky">
          <Button
            onClick={() =>
              setDrafts([...drafts, toDraft({ name: drafts.length ? `Rule ${drafts.length + 1}` : 'All new leads', active: true, sources: [], cities: [], services: [], method: 'round_robin', userIds: [] })])
            }
          >
            {r.add}
          </Button>
          <Button type="submit" appearance="primary" isLoading={saving}>
            {labels.common.save}
          </Button>
        </div>
      </form>
    </>
  );
}

/** First-response time limit (LeadSquared's lead SLA): new leads not contacted in time are flagged and people are told. */
function ResponseLimit() {
  const { workspace, refresh } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const t = labels.capture;
  const value = workspace?.leadResponseMinutes == null ? 'off' : String(workspace.leadResponseMinutes);
  return (
    <Panel title={t.responseTitle}>
      <div className="form">
        <ErrorNotice error={error} />
        <p className="muted">{t.responseIntro}</p>
        <SelectField
          id="response-limit"
          label={t.responseLabel}
          options={Object.entries(t.responseOptions).map(([key, label]) => ({ key, label }))}
          value={value}
          onChange={async (v) => {
            if (busy) return;
            setBusy(true);
            setError(null);
            try {
              await api('/api/workspace', { method: 'PATCH', json: { leadResponseMinutes: !v || v === 'off' ? null : Number(v) } });
              await refresh();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>
    </Panel>
  );
}
