import { useChanged, useUnsaved } from '../../components/Unsaved';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import { MultiSelectField, TextField } from '../../components/fields';
import { PeopleField, PeopleSelect } from '../../components/People';
import { TextSelect } from '../../components/TextSelect';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import type { AssignmentRule } from '../../lib/lead-sources';
import { useLeadOptions } from '../../lib/leads';
import { useSession } from '../../session/SessionProvider';
import Button, { IconButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { AddIcon, ArrowDownIcon, ArrowUpIcon, EditIcon } from '../../ui/icons';
import Window, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { BackToSettings } from './SettingsHome';

const r = labels.capture.rules;
type Rule = Omit<AssignmentRule, 'id'>;

const forAll = (x: Rule) => !x.sources.length && !x.cities.length && !x.services.length;
const BLANK: Rule = { name: '', active: true, sources: [], cities: [], services: [], method: 'round_robin', userIds: [] };

/**
 * Who gets a new lead: one line for all of them, chosen where it stands, and above it a line for each kind of lead that
 * goes to someone else. With several people on a line they take turns.
 */
export function LeadAssignment() {
  const queryClient = useQueryClient();
  const options = useLeadOptions().data;
  const rules = useQuery({ queryKey: ['lead-assignment'], queryFn: () => api<{ rules: AssignmentRule[] }>('/api/lead-assignment') });
  const people = useQuery({ queryKey: ['lead-assignment-options'], queryFn: () => api<{ members: Array<{ id: string; name: string }> }>('/api/lead-assignment/options') });
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  if (rules.isPending || people.isPending) return <Loading />;
  if (rules.isError) return <ErrorNotice error={rules.error} />;

  const all: Rule[] = rules.data.rules;
  const rest = all.find((x) => x.active && forAll(x));
  // Read from the top, so the line for everyone else comes last.
  const some = all.filter((x) => x !== rest);
  const names = (ids: string[]) => ids.map((id) => people.data?.members.find((m) => m.id === id)?.name).filter(Boolean).join(', ');
  const which = (x: Rule) =>
    [x.sources.map((k) => options?.sources.find((o) => o.key === k)?.label ?? k).join(', '), x.cities.join(', '), x.services.map((k) => options?.services.find((o) => o.key === k)?.label ?? k).join(', ')].filter(Boolean).join(' · ') || r.allNew;

  const save = async (next: Rule[]) => {
    setError(null);
    try {
      const res = await api<{ rules: AssignmentRule[] }>('/api/lead-assignment', {
        method: 'PUT',
        quiet: true,
        json: { rules: next.map((x) => ({ name: which(x).slice(0, 80), active: x.active, sources: x.sources, cities: x.cities, services: x.services, userIds: x.userIds, method: x.userIds.length > 1 ? 'round_robin' : 'single' })) },
      });
      queryClient.setQueryData(['lead-assignment'], res);
      await queryClient.invalidateQueries({ queryKey: ['lead-sources'] });
      toast(r.saved, { kind: 'success' });
      return true;
    } catch (e) {
      setError(e as Error);
      return false;
    }
  };
  /** The line whose window is open; gone the moment it is removed. */
  const opened = editing === 'new' ? BLANK : editing === null ? undefined : some[editing];
  const withRest = (list: Rule[], everyone = rest) => [...list, ...(everyone ? [everyone] : [])];
  const move = (i: number, by: number) => {
    const next = [...some];
    const [x] = next.splice(i, 1);
    next.splice(i + by, 0, x!);
    void save(withRest(next));
  };

  return (
    <>
      <BackToSettings />
      <PageHeader title={labels.capture.assignment} />
      <div className="stack">
        <Card title={r.title}>
          <p className="muted">{r.about}</p>
          <ErrorNotice error={editing === null ? error : null} />
          <ul className="row-list who-gets">
            {some.map((x, i) => (
              <li key={`${i}-${x.name}`}>
                <span className="who-which">{which(x)}</span>
                <span className="who-people">
                  {names(x.userIds)}
                  {x.userIds.length > 1 && <span className="muted">{r.turns}</span>}
                  {!x.active && <Button spacing="compact" onClick={() => void save(withRest(some.map((y) => (y === x ? { ...x, active: true } : y))))}>{r.turnOn}</Button>}
                </span>
                <span className="hstack">
                  {i > 0 && <IconButton spacing="compact" icon={ArrowUpIcon} label={r.moveUp} onClick={() => move(i, -1)} />}
                  {i < some.length - 1 && <IconButton spacing="compact" icon={ArrowDownIcon} label={r.moveDown} onClick={() => move(i, 1)} />}
                  <IconButton spacing="compact" icon={EditIcon} label={`${labels.common.edit}: ${which(x)}`} onClick={() => setEditing(i)} />
                </span>
              </li>
            ))}
            <li>
              <span className="who-which">{some.some((x) => x.active) ? r.others : r.allNew}</span>
              <span className="who-people who-pick">
                <PeopleSelect
                  label={some.some((x) => x.active) ? r.others : r.allNew}
                  placeholder={r.nobody}
                  value={rest?.userIds ?? []}
                  only={people.data?.members.map((m) => m.id)}
                  onChange={(userIds) => void save(userIds.length ? withRest(some, { ...(rest ?? BLANK), userIds }) : some)}
                />
                {(rest?.userIds.length ?? 0) > 1 && <span className="muted">{r.turns}</span>}
              </span>
            </li>
          </ul>
          <div>
            <Button iconBefore={AddIcon} onClick={() => setEditing('new')}>{r.add}</Button>
          </div>
        </Card>
        <ResponseLimit />
      </div>
      {opened && (
        <RuleWindow
          rule={opened}
          error={error}
          able={people.data?.members.map((m) => m.id) ?? []}
          onClose={() => {
            setError(null);
            setEditing(null);
          }}
          onSave={async (x) => (await save(withRest(editing === 'new' ? [...some, x] : some.map((y, i) => (i === editing ? x : y))))) && setEditing(null)}
          onRemove={editing === 'new' ? undefined : async () => (await save(withRest(some.filter((_, i) => i !== editing)))) && setEditing(null)}
        />
      )}
    </>
  );
}

/** Which leads, and who gets them. */
function RuleWindow({ rule, able, error, onClose, onSave, onRemove }: { rule: Rule; able: string[]; error: Error | null; onClose: () => void; onSave: (x: Rule) => Promise<unknown>; onRemove?: () => Promise<unknown> }) {
  const options = useLeadOptions().data;
  const [v, setV] = useState(rule);
  const [cities, setCities] = useState(rule.cities.join(', '));
  const [busy, setBusy] = useState(false);
  const next = { ...v, cities: cities.split(',').map((x) => x.trim()).filter(Boolean) };
  const { changed } = useChanged([v, cities]);
  const unsaved = useUnsaved(changed && !busy);
  const cancel = () => void unsaved.leave(onClose);
  const run = async (what: () => Promise<unknown>) => {
    setBusy(true);
    await what();
    setBusy(false);
  };
  return (
    <Window onClose={cancel}>
      <ModalHeader>
        <ModalTitle>{onRemove ? r.edit : r.add}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p className="muted">{r.whichHint}</p>
          <MultiSelectField id="rule-sources" label={r.sources} placeholder={r.any} value={v.sources} options={options?.sources ?? []} onChange={(sources) => setV({ ...v, sources })} />
          <TextField id="rule-cities" label={r.cities} placeholder={r.anyCity} value={cities} onChange={setCities} hint={r.citiesHint} />
          <MultiSelectField id="rule-services" label={r.services} placeholder={r.any} value={v.services} options={options?.offered.services ?? []} onChange={(services) => setV({ ...v, services })} />
          <PeopleField id="rule-people" label={r.people} required value={v.userIds} only={able} onChange={(userIds) => setV({ ...v, userIds })} hint={v.userIds.length > 1 ? r.turns : undefined} />
        </div>
      </ModalBody>
      <ModalFooter>
        {onRemove && <span className="se-other"><Button appearance="subtle" isDisabled={busy} onClick={() => void run(onRemove)}>{r.remove}</Button></span>}
        <Button appearance="subtle" onClick={cancel}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} isDisabled={forAll(next) || !next.userIds.length} onClick={() => void run(() => onSave(next))}>{labels.common.save}</Button>
      </ModalFooter>
    </Window>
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
      {value !== 'off' && <p className="muted">{t.responseIntro}</p>}
    </Card>
  );
}
