import Button, { IconButton } from '@atlaskit/button/new';
import { ErrorMessage, HelperMessage, Label } from '@atlaskit/form';
import AddIcon from '@atlaskit/icon/core/add';
import DeleteIcon from '@atlaskit/icon/core/delete';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, useConfirm } from '../../components/common';
import { Initials } from '../../components/Initials';
import { CreatePanel } from '../../components/CreatePanel';
import { DataTable, type Column } from '../../components/DataTable';
import { toast } from '../../components/Toast';
import { api, ApiError } from '../../lib/api';
import { useMembers } from '../../lib/leads';
import { labels } from '../../labels';

const t = labels.teams;
interface Team {
  id: string;
  name: string;
  leadId: string | null;
  members: string[];
}

/**
 * Settings > Teams (HubSpot teams): group people by office, region or service. A role whose record access is
 * "Their team's records" sees everything owned or created by anyone on the same team.
 */
export function TeamsSettings() {
  const q = useQuery({ queryKey: ['teams'], queryFn: () => api<{ teams: Team[] }>('/api/teams') });
  const members = (useMembers().data?.members ?? []).filter((m) => m.status === 'active');
  const nameOf = (id: string | null) => members.find((m) => m.userId === id)?.name ?? '';
  const queryClient = useQueryClient();
  const [confirm, confirmUi] = useConfirm();
  const [editing, setEditing] = useState<Team | 'new' | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['teams'] });
  const columns: Array<Column<Team>> = [
    { key: 'name', label: t.colName, fixed: true, render: (x) => <span className="cell-main">{x.name}</span>, value: (x) => x.name, filter: 'text' },
    { key: 'lead', label: t.colLead, render: (x) => (x.leadId ? <span className="cell-person"><Initials name={nameOf(x.leadId)} small title={false} />{nameOf(x.leadId)}</span> : '—'), value: (x) => nameOf(x.leadId) },
    { key: 'members', label: t.colMembers, render: (x) => x.members.map(nameOf).filter(Boolean).join(', ') || '—', value: (x) => x.members.length },
  ];
  return (
    <>
      <PageHeader crumbs={[{ label: labels.nav.settings, to: '/app/settings' }]} title={t.title} description={t.intro} actions={<Button appearance="primary" iconBefore={AddIcon} onClick={() => setEditing('new')}>{t.create}</Button>} />
      <DataTable
        id="teams"
        rows={q.data?.teams ?? []}
        columns={columns}
        rowKey={(x) => x.id}
        onRowClick={(x) => setEditing(x)}
        noun={t.count}
        empty={<p className="muted">{t.empty}</p>}
        rowActions={(x) => (
          <IconButton
            appearance="subtle"
            spacing="compact"
            icon={DeleteIcon}
            label={t.remove(x.name)}
            onClick={async () => {
              if (!(await confirm({ title: t.removeTitle(x.name), body: t.removeBody, action: t.removeAction, danger: true }))) return;
              await api(`/api/teams/${x.id}`, { method: 'DELETE' });
              await refresh();
            }}
          />
        )}
      />
      {confirmUi}
      {editing && <TeamPanel team={editing === 'new' ? null : editing} people={members} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

function TeamPanel({ team, people, onClose, onSaved }: { team: Team | null; people: Array<{ userId: string; name: string }>; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [name, setName] = useState(team?.name ?? '');
  const [leadId, setLeadId] = useState<string | null>(team?.leadId ?? null);
  const [list, setList] = useState<string[]>(team?.members ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = people.map((m) => ({ value: m.userId, label: m.name }));
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const json = { name, leadId, members: list };
      if (team) await api(`/api/teams/${team.id}`, { method: 'PUT', json });
      else await api('/api/teams', { method: 'POST', json });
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
    <CreatePanel title={team ? t.editTitle(team.name) : t.create} onClose={onClose}>
      {() => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="field">
            <Label htmlFor="team-name">{t.name}</Label>
            <Textfield id="team-name" autoFocus value={name} onChange={(e) => setName(e.currentTarget.value)} />
            <HelperMessage>{t.nameHelp}</HelperMessage>
          </div>
          <div className="field">
            <Label htmlFor="team-lead">{t.lead}</Label>
            <Select inputId="team-lead" isClearable options={options} value={options.find((o) => o.value === leadId) ?? null} onChange={(o) => setLeadId(o?.value ?? null)} placeholder={t.choose} />
          </div>
          <div className="field">
            <Label htmlFor="team-members">{t.members}</Label>
            <Select inputId="team-members" isMulti options={options} value={options.filter((o) => list.includes(o.value))} onChange={(l) => setList(l.map((o) => o.value))} placeholder={t.choose} />
            <HelperMessage>{t.membersHelp}</HelperMessage>
          </div>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="form-actions create-panel-foot">
            <Button type="submit" appearance="primary" isLoading={saving}>{team ? labels.common.save : t.createBtn}</Button>
            <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}
