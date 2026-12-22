import { useSession } from '../../session/SessionProvider';
import { PeopleField } from '../../components/People';
import Button, { IconButton } from '../../ui/Button';
import { AddIcon, ArrowDownIcon, ArrowUpIcon } from '../../ui/icons';
import { Card } from '../../ui/Card';
import { Picks } from '../../ui/Picks';
import { TextSelect } from '../../components/TextSelect';
import { toast } from '../../components/Toast';
import { Checkbox } from '@atlaskit/checkbox';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { MultiSelectField, TextField } from '../../components/fields';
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
  // One rule is open at a time; the others are lines to read.
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const initial = useMemo(() => rules.data?.rules.map(toDraft) ?? null, [rules.data]);
  const drafts = edited ?? initial;

  if (rules.isPending || people.isPending || !drafts) return <Loading />;
  if (rules.isError) return <ErrorNotice error={rules.error} />;
  // Only people who can work leads take turns.
  const able = (people.data?.members ?? []).map((m) => m.id);

  const change = (key: number, patch: Partial<Draft>) => setDrafts(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const close = () => {
    setDrafts(null);
    setEditing(null);
    setError(null);
  };
  const save = async (next: Draft[]) => {
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ rules: AssignmentRule[] }>('/api/lead-assignment', {
        method: 'PUT',
        quiet: true,
        json: {
          rules: next.map(({ name, active, sources, services, method, userIds, citiesText }) => ({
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
      queryClient.setQueryData(['lead-assignment'], res);
      await queryClient.invalidateQueries({ queryKey: ['lead-sources'] });
      close();
      toast(r.saved, { kind: 'success' });
    } catch (err) {
      setError(err as Error);
    } finally {
      setSaving(false);
    }
  };
  const move = (index: number, by: number) => {
    const next = [...drafts];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    void save(next);
  };
  const nameOfPerson = (id: string) => people.data?.members.find((m) => m.id === id)?.name ?? '';
  const summary = (d: Draft) =>
    [
      d.sources.map((k) => options?.sources.find((x) => x.key === k)?.label ?? k).join(', '),
      d.citiesText,
      d.services.map((k) => options?.services.find((x) => x.key === k)?.label ?? k).join(', '),
    ]
      .filter(Boolean)
      .join(' · ') || r.anyLead;
  const add = () => {
    const rule = toDraft({ name: drafts.length ? r.ruleN(drafts.length + 1) : r.allNew, active: true, sources: [], cities: [], services: [], method: 'round_robin', userIds: [] });
    setDrafts([...drafts, rule]);
    setEditing(rule.key);
  };

  return (
    <>
      <BackToSettings />
      <PageHeader title={labels.capture.assignment} actions={editing === null && <Button appearance="primary" iconBefore={AddIcon} onClick={add}>{r.add}</Button>} />
      <div className="stack">
        <ResponseLimit />
        {editing === null && <ErrorNotice error={error} />}
        {drafts.length === 0 && <p className="muted">{r.none}</p>}
        {drafts.map((d, index) =>
          editing !== d.key ? (
            <Card
              key={d.key}
              title={`${index + 1}. ${d.name || r.name}`}
              actions={
                editing === null && (
                  <span className="hstack">
                    {index > 0 && <IconButton appearance="subtle" spacing="compact" icon={ArrowUpIcon} label={r.moveUp} onClick={() => move(index, -1)} />}
                    {index < drafts.length - 1 && <IconButton appearance="subtle" spacing="compact" icon={ArrowDownIcon} label={r.moveDown} onClick={() => move(index, 1)} />}
                    <Button
                      spacing="compact"
                      aria-label={`${labels.common.edit}: ${d.name}`}
                      onClick={() => {
                        setDrafts(drafts);
                        setEditing(d.key);
                      }}
                    >
                      {labels.common.edit}
                    </Button>
                  </span>
                )
              }
            >
              <p>
                {summary(d)} → {d.userIds.map(nameOfPerson).filter(Boolean).join(', ')}
              </p>
              {!d.active && <p className="muted">{r.off}</p>}
            </Card>
          ) : (
            <Card key={d.key} title={`${index + 1}. ${d.name || r.name}`}>
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save(drafts);
                }}
              >
                <ErrorNotice error={error} />
                <TextField id={`rule-name-${d.key}`} label={r.name} value={d.name} onChange={(v) => change(d.key, { name: v })} required />
                <MultiSelectField id={`rule-sources-${d.key}`} label={r.sources} value={d.sources} options={options?.sources ?? []} onChange={(v) => change(d.key, { sources: v })} />
                <TextField id={`rule-cities-${d.key}`} label={r.cities} value={d.citiesText} onChange={(v) => change(d.key, { citiesText: v })} hint={r.citiesHint} />
                <MultiSelectField id={`rule-services-${d.key}`} label={r.services} value={d.services} options={options?.services ?? []} onChange={(v) => change(d.key, { services: v })} />
                <div className="field" role="group" aria-label={r.method}>
                  <span className="field-label">{r.method}</span>
                  <Picks
                    label={r.method}
                    options={[{ key: 'round_robin', label: r.roundRobin }, { key: 'single', label: r.single }]}
                    value={d.method}
                    onChange={(k) => change(d.key, { method: k as Draft['method'], userIds: k === 'single' ? d.userIds.slice(-1) : d.userIds })}
                  />
                </div>
                <PeopleField id={`rule-people-${d.key}`} label={r.people} required value={d.userIds} only={able} onChange={(v) => change(d.key, { userIds: d.method === 'single' ? v.slice(-1) : v })} />
                <Checkbox label={r.active} isChecked={d.active} onChange={(e) => change(d.key, { active: e.currentTarget.checked })} />
                <div className="hstack">
                  <Button type="submit" appearance="primary" isLoading={saving}>{labels.common.save}</Button>
                  <Button appearance="subtle" onClick={close}>{labels.common.cancel}</Button>
                  {rules.data.rules.some((x) => x.name === d.name) && <Button appearance="subtle" onClick={() => void save(drafts.filter((x) => x.key !== d.key))}>{r.remove}</Button>}
                </div>
              </form>
            </Card>
          ),
        )}
      </div>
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
    <Card title={t.responseTitle}>
      <ErrorNotice error={error} />
      <dl className="lines firm-lines">
        <dt>{t.responseLabel}</dt>
        <dd>
          <TextSelect
            label={t.responseLabel}
            options={Object.entries(t.responseOptions).map(([key, label]) => ({ key, label }))}
            value={value}
            onChange={async (v) => {
              if (busy) return;
              setBusy(true);
              setError(null);
              try {
                await api('/api/workspace', { method: 'PATCH', quiet: true, json: { leadResponseMinutes: !v || v === 'off' ? null : Number(v) } });
                await refresh();
                toast(labels.common.saved, { kind: 'success' });
              } catch (e) {
                setError(e as Error);
              } finally {
                setBusy(false);
              }
            }}
          />
        </dd>
      </dl>
    </Card>
  );
}
