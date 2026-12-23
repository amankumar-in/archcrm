import { useChanged, useUnsaved } from '../../components/Unsaved';
import Avatar from '@atlaskit/avatar';
import Button, { IconButton, LinkButton } from '../../ui/Button';
import { ErrorMessage } from '@atlaskit/form';
import { AddIcon } from '../../ui/icons';
import { DeleteIcon } from '../../ui/icons';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '../../ui/Window';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { BranchField } from '../../components/Branch';
import { CreatePanel } from '../../components/CreatePanel';
import { DataTable, type Column } from '../../components/DataTable';
import { SelectField, TextField, Wrap } from '../../components/fields';
import { Initials } from '../../components/Initials';
import Lozenge from '../../components/Lozenge';
import { PeopleField, PersonField } from '../../components/People';
import { Tabs } from '../../ui/Tabs';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { useBranches } from '../../lib/branches';
import { under, usePeople, type OrgTeam } from '../../lib/people';
import type { Invitation, Member, Role } from '../../lib/types';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';
import { BackToSettings } from './SettingsHome';

const s = labels.settings;
const t = labels.teams;

const inviteUrl = (token: string) => `${window.location.origin}/invite/${token}`;

function ShareWhatsApp({ token }: { token: string }) {
  const { workspace } = useSession();
  const text = s.inviteMessage(workspace?.name ?? 'our organization', inviteUrl(token));
  return (
    <LinkButton href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank">
      {s.shareWhatsApp}
    </LinkButton>
  );
}

function CopyLink({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      onClick={async () => {
        await navigator.clipboard.writeText(inviteUrl(token));
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? labels.common.copied : labels.common.copy}
    </Button>
  );
}


/** Choose teams from the tree, each shown under the team above it. */
function TeamsPick({ id, label, value, onChange, hint, multi = true, except = [] }: { id: string; label: string; value: string[]; onChange: (v: string[]) => void; hint?: string; multi?: boolean; except?: string[] }) {
  const { groups } = usePeople();
  const options = groups.filter((g) => g.team && !except.includes(g.team.id)).map((g) => ({ value: g.team!.id, label: g.path }));
  const common = { inputId: id, spacing: 'compact' as const, options, placeholder: t.none, menuPlacement: 'auto' as const, menuPosition: 'fixed' as const, menuPortalTarget: document.body, classNamePrefix: 'modal-select', isClearable: true };
  return (
    <Wrap id={id} label={label} hint={hint}>
      {multi ? (
        <Select {...common} isMulti value={options.filter((o) => value.includes(o.value))} onChange={(l) => onChange(l.map((o) => o.value))} />
      ) : (
        <Select {...common} value={options.find((o) => value.includes(o.value)) ?? null} onChange={(o) => onChange(o ? [o.value] : [])} />
      )}
    </Wrap>
  );
}

function InvitePanel({ roles, onClose }: { roles: Role[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { role: myRole, has } = useSession();
  const { teams } = usePeople();
  const { branches } = useBranches();
  const [created, setCreated] = useState<(Invitation & { emailed: boolean }) | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const options = roles.filter((r) => r.key !== 'owner' || myRole?.key === 'owner').map((r) => ({ key: r.id, label: r.name }));
  const [v, setV] = useState({ email: '', roleId: roles.find((r) => r.key === 'sales')?.id ?? options[0]?.key ?? '', managerId: null as string | null, branchId: null as string | null, teamIds: [] as string[] });
  const { changed } = useChanged(v);
  const badEmail = Boolean(error) && !/.+@.+\..+/.test(v.email);
  return (
    <CreatePanel title={s.inviteUser} onClose={onClose} dirty={changed && !busy && !created}>
      {(_round, _another, close) =>
        created ? (
          <div className="stack create-form">
            <p>{created.emailed ? t.invited(created.email) : s.inviteHelp}</p>
            <Textfield aria-label={s.inviteLink} value={inviteUrl(created.token)} isReadOnly />
            <div className="form-actions create-panel-foot">
              <Button appearance="primary" onClick={onClose}>{t.done}</Button>
              <CopyLink token={created.token} />
              <ShareWhatsApp token={created.token} />
            </div>
          </div>
        ) : (
          <form
            className="stack create-form"
            noValidate
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError(null);
              try {
                if (!/.+@.+\..+/.test(v.email)) throw new Error(t.badEmail);
                const res = await api<{ invitation: Invitation; emailed: boolean }>('/api/invitations', { method: 'POST', json: { ...v, email: v.email.trim() } });
                setCreated({ ...res.invitation, emailed: res.emailed });
                await queryClient.invalidateQueries({ queryKey: ['invitations'] });
              } catch (err) {
                setError(err as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {!badEmail && <ErrorNotice error={error} />}
            <TextField id="inv-email" label={labels.auth.email} type="email" inputMode="email" required value={v.email} onChange={(email) => setV({ ...v, email })} error={badEmail ? t.badEmail : undefined} />
            <SelectField id="inv-role" label={s.role} required options={options} value={v.roleId} onChange={(roleId) => setV({ ...v, roleId: roleId ?? '' })} hint={roles.find((r) => r.id === v.roleId)?.description} />
            {has('teams') && teams.length > 0 && <TeamsPick id="inv-teams" label={t.colTeams} value={v.teamIds} onChange={(teamIds) => setV({ ...v, teamIds })} />}
            <BranchField id="inv-branch" value={v.branchId ?? branches.find((b) => b.isPrimary)?.id} onChange={(branchId) => setV({ ...v, branchId })} />
            <PersonField id="inv-manager" label={t.reportsTo} hint={t.reportsToHelp} clearable placeholder={t.teamLeadDefault} value={v.managerId} onChange={(managerId) => setV({ ...v, managerId })} />
            <div className="form-actions create-panel-foot">
              <Button appearance="subtle" onClick={close}>{labels.common.cancel}</Button>
              <Button appearance="primary" type="submit" isLoading={busy}>{s.inviteUser}</Button>
            </div>
          </form>
        )
      }
    </CreatePanel>
  );
}

function ResetPasswordModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const [password, setPassword] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const loginUrl = `${window.location.origin}/login`;
  return (
    <ModalDialog onClose={onClose} width="small">
      <ModalHeader>
        <ModalTitle>{password ? s.resetDone(member.name) : s.resetPassword}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          {password ? (
            <>
              <Textfield aria-label={labels.auth.password} value={password} isReadOnly />
              <p className="muted">{s.resetHelp}</p>
            </>
          ) : (
            <p>{s.resetConfirm(member.name)}</p>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        {password ? (
          <>
            <LinkButton href={`https://wa.me/?text=${encodeURIComponent(s.resetMessage(password, loginUrl))}`} target="_blank">{s.shareWhatsApp}</LinkButton>
            <Button appearance="primary" onClick={onClose}>Done</Button>
          </>
        ) : (
          <>
            <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
            <Button
              appearance="warning"
              isLoading={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  const res = await api<{ temporaryPassword: string }>(`/api/members/${member.id}/reset-password`, { method: 'POST' });
                  setPassword(res.temporaryPassword);
                } catch (e) {
                  setError(e as Error);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {s.resetPassword}
            </Button>
          </>
        )}
      </ModalFooter>
    </ModalDialog>
  );
}

/** One person: role, teams and who they report to, with password reset and leaving. */
function PersonPanel({ member, roles, onClose, onReset, onLeave }: { member: Member; roles: Role[]; onClose: () => void; onReset: () => void; onLeave: () => void }) {
  const queryClient = useQueryClient();
  const { user, has } = useSession();
  const { members, teams, nameOf } = usePeople();
  const [v, setV] = useState({ roleId: member.roleId, managerId: member.setManagerId, branchId: member.branchId, teamIds: member.teamIds });
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const { changed } = useChanged(v);
  const self = member.userId === user?.id;
  const people = under(members, member.userId).length;
  const send = async (json: Record<string, unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/members/${member.id}`, { method: 'PATCH', json });
      await queryClient.invalidateQueries();
      toast(done, { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <CreatePanel title={member.name} onClose={onClose} dirty={changed && !busy}>
      {(_round, _another, close) => (
        <form
          className="stack create-form"
          onSubmit={(e) => {
            e.preventDefault();
            void send({ roleId: v.roleId, managerId: v.managerId, ...(v.branchId ? { branchId: v.branchId } : {}), ...(has('teams') ? { teamIds: v.teamIds } : {}) }, t.saved(member.name));
          }}
        >
          <div className="org-person">
            <Avatar name={member.name} src={member.image ?? undefined} size="large" />
            <span className="org-person-text">
              <span>{member.email}</span>
              {people > 0 && <span className="muted">{t.looksAfter(people)}</span>}
            </span>
          </div>
          <ErrorNotice error={error} />
          <SelectField id="mem-role" label={s.role} options={roles.map((r) => ({ key: r.id, label: r.name }))} value={v.roleId} onChange={(roleId) => roleId && setV({ ...v, roleId })} hint={roles.find((r) => r.id === v.roleId)?.description} />
          {has('teams') && teams.length > 0 && <TeamsPick id="mem-teams" label={t.colTeams} value={v.teamIds} onChange={(teamIds) => setV({ ...v, teamIds })} />}
          <BranchField id="mem-branch" value={v.branchId} onChange={(branchId) => setV({ ...v, branchId })} />
          <PersonField
            id="mem-manager"
            label={t.reportsTo}
            hint={t.reportsToHelp}
            clearable
            placeholder={member.managerId && !member.setManagerId ? t.teamLeadIs(nameOf(member.managerId)) : t.teamLeadDefault}
            except={[member.userId, ...under(members, member.userId)]}
            value={v.managerId}
            onChange={(managerId) => setV({ ...v, managerId })}
          />
          {!self && (
            <div className="quick-actions">
              {member.status === 'active' ? (
                <>
                  <Button onClick={onReset}>{s.resetPassword}</Button>
                  <Button onClick={onLeave}>{s.deactivate}</Button>
                </>
              ) : (
                <Button isLoading={busy} onClick={() => void send({ status: 'active' }, t.back(member.name))}>{s.reactivate}</Button>
              )}
            </div>
          )}
          <div className="form-actions create-panel-foot">
            <Button appearance="subtle" onClick={close}>{labels.common.cancel}</Button>
            <Button type="submit" appearance="primary" isLoading={busy}>{labels.common.save}</Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}

/** When someone leaves, their open work and the people under them go to someone else, their manager to begin with. */
function LeaveModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const [handTo, setHandTo] = useState<string | null>(member.managerId ?? user?.id ?? null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const { changed } = useChanged(handTo);
  const unsaved = useUnsaved(changed && !busy);
  const cancel = () => void unsaved.leave(onClose);
  return (
    <ModalDialog onClose={cancel} width="small">
      <ModalHeader>
        <ModalTitle>{t.leaveTitle(member.name)}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="form">
          <ErrorNotice error={error} />
          <p>{t.leaveBody}</p>
          <PersonField id="leave-to" label={t.handTo} hint={t.handToHelp} clearable placeholder={t.handToNobody} except={[member.userId]} value={handTo} onChange={setHandTo} />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={cancel}>{labels.common.cancel}</Button>
        <Button
          appearance="danger"
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await api(`/api/members/${member.id}`, { method: 'PATCH', json: { status: 'deactivated', handTo } });
              await queryClient.invalidateQueries();
              toast(t.left(member.name), { kind: 'success' });
              onClose();
            } catch (e) {
              setError(e as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {s.deactivate}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}

function TeamPanel({ team, onClose }: { team: OrgTeam | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { teams, members } = usePeople();
  const [v, setV] = useState({ name: team?.name ?? '', parentId: team?.parentId ?? null, leadId: team?.leadId ?? null, members: team?.members.filter((id) => members.find((m) => m.userId === id)?.status === 'active') ?? [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { changed } = useChanged(v);
  // A team can't sit under itself or a team below it.
  const below = team ? [team.id] : [];
  for (let i = 0; i < below.length; i++) teams.filter((x) => x.parentId === below[i]).forEach((x) => below.push(x.id));
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      if (team) await api(`/api/teams/${team.id}`, { method: 'PUT', json: v });
      else await api('/api/teams', { method: 'POST', json: v });
      await queryClient.invalidateQueries();
      toast(t.saved(v.name), { kind: 'success' });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <CreatePanel title={team ? t.editTitle(team.name) : t.create} onClose={onClose} dirty={changed && !saving}>
      {(_round, _another, close) => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <TextField id="team-name" label={t.name} hint={t.nameHelp} required value={v.name} onChange={(name) => setV({ ...v, name })} />
          {teams.length > (team ? 1 : 0) && <TeamsPick id="team-parent" label={t.parent} hint={t.parentHelp} multi={false} except={below} value={v.parentId ? [v.parentId] : []} onChange={(x) => setV({ ...v, parentId: x[0] ?? null })} />}
          <PersonField id="team-lead" label={t.lead} hint={t.leadHelp} clearable value={v.leadId} onChange={(leadId) => setV({ ...v, leadId })} />
          <PeopleField id="team-members" label={t.members} hint={t.membersHelp} value={v.members} onChange={(list) => setV({ ...v, members: list })} />
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="form-actions create-panel-foot">
            <Button appearance="subtle" onClick={close}>{labels.common.cancel}</Button>
            <Button type="submit" appearance="primary" isLoading={saving}>{team ? labels.common.save : t.createBtn}</Button>
          </div>
        </form>
      )}
    </CreatePanel>
  );
}

/** Teams as a tree: a team's lead and people, with the teams under it indented below. */
function TeamsTree({ manage, onEdit }: { manage: boolean; onEdit: (team: OrgTeam) => void }) {
  const queryClient = useQueryClient();
  const { teams, find, expand } = usePeople();
  const [confirm, confirmUi] = useConfirm();
  const level = (parentId: string | null) => teams.filter((x) => (x.parentId && teams.some((y) => y.id === x.parentId) ? x.parentId : null) === parentId).sort((a, b) => a.name.localeCompare(b.name, 'en-IN'));
  const draw = (parentId: string | null) => {
    const list = level(parentId);
    if (!list.length) return null;
    return (
      <ul className={parentId ? 'team-tree is-sub' : 'team-tree'}>
        {list.map((x) => {
          const lead = find(x.leadId);
          const people = x.members.map(find).filter((m): m is Member => m?.status === 'active');
          const all = expand(`team:${x.id}`).filter((id) => find(id)?.status === 'active').length;
          return (
            <li key={x.id}>
              <div className="team-row">
                <span className="team-row-main">
                  {manage ? (
                    <button type="button" className="team-name" onClick={() => onEdit(x)}>{x.name}</button>
                  ) : (
                    <span className="team-name">{x.name}</span>
                  )}
                  <span className="muted">{[lead ? t.ledBy(lead.name) : t.noLead, labels.people.people(all)].join(' · ')}</span>
                </span>
                <span className="team-faces">
                  {people.slice(0, 6).map((m) => <Initials key={m.userId} name={m.name} image={m.image} small />)}
                  {people.length > 6 && <span className="muted">{`+${people.length - 6}`}</span>}
                </span>
                {manage && (
                  <IconButton
                    appearance="subtle"
                    icon={DeleteIcon}
                    label={t.remove(x.name)}
                    onClick={async () => {
                      if (!(await confirm({ title: t.removeTitle(x.name), body: t.removeBody, action: t.removeAction, danger: true }))) return;
                      await api(`/api/teams/${x.id}`, { method: 'DELETE' });
                      await queryClient.invalidateQueries();
                    }}
                  />
                )}
              </div>
              {draw(x.id)}
            </li>
          );
        })}
      </ul>
    );
  };
  return (
    <>
      {teams.length ? draw(null) : <p className="muted">{t.empty}</p>}
      {confirmUi}
    </>
  );
}

/** Who reports to whom, from the top down. */
function OrgChart({ onOpen }: { onOpen?: (m: Member) => void }) {
  const { members, teams } = usePeople();
  const active = members.filter((m) => m.status === 'active');
  const byName = (a: Member, b: Member) => a.name.localeCompare(b.name, 'en-IN');
  const draw = (list: Member[]) => (
    <ul>
      {[...list].sort(byName).map((m) => {
        const people = active.filter((x) => x.managerId === m.userId);
        const card = (
          <>
            <Initials name={m.name} image={m.image} title={false} />
            <span className="org-card-text">
              <span className="org-card-name">{m.name}</span>
              <span className="muted">{m.roleName}</span>
              {m.teamIds.length > 0 && <span className="muted">{m.teamIds.map((id) => teams.find((x) => x.id === id)?.name).filter(Boolean).join(', ')}</span>}
            </span>
          </>
        );
        return (
          <li key={m.userId}>
            {onOpen ? <button type="button" className="org-card" onClick={() => onOpen(m)}>{card}</button> : <span className="org-card">{card}</span>}
            {people.length > 0 && draw(people)}
          </li>
        );
      })}
    </ul>
  );
  const heads = active.filter((m) => !m.managerId || !active.some((x) => x.userId === m.managerId));
  const apart = heads.filter((m) => !active.some((x) => x.managerId === m.userId));
  const trees = heads.filter((m) => !apart.includes(m));
  return (
    <div className="stack">
      {trees.length > 0 && <div className="org-chart">{draw(trees)}</div>}
      {apart.length > 0 && (
        <Panel title={trees.length ? t.apart : undefined}>
          {!trees.length && <p className="muted">{t.chartEmpty}</p>}
          <div className="org-apart">{draw(apart)}</div>
        </Panel>
      )}
    </div>
  );
}

type Tab = 'users' | 'teams' | 'chart';

/** Settings > Users and teams (HubSpot's Users & Teams): people, the teams they are on, and who reports to whom. */
export function UsersSettings() {
  const { can, has, user } = useSession();
  const isMobile = useIsMobile();
  const manage = can('settings.users');
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = asked === 'chart' || (asked === 'teams' && has('teams')) ? asked : 'users';
  const queryClient = useQueryClient();
  const [inviting, setInviting] = useState(false);
  const [open, setOpen] = useState<Member | null>(null);
  const [resetting, setResetting] = useState<Member | null>(null);
  const [leaving, setLeaving] = useState<Member | null>(null);
  const [team, setTeam] = useState<OrgTeam | 'new' | null>(null);
  const { members, teams, nameOf, loading, error } = usePeople();
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<{ roles: Role[] }>('/api/roles'), enabled: manage });
  const invites = useQuery({ queryKey: ['invitations'], queryFn: () => api<{ invitations: Invitation[] }>('/api/invitations'), enabled: manage });
  const { several, nameOf: branchName } = useBranches();
  const teamsOf = (m: Member) => m.teamIds.map((id) => teams.find((x) => x.id === id)?.name).filter(Boolean).join(', ');
  const status = (m: Member) => (m.status === 'active' ? s.active : s.deactivated);
  const columns: Array<Column<Member>> = [
    {
      key: 'name',
      label: s.name,
      fixed: true,
      value: (m) => m.name,
      filter: 'text',
      render: (m) => (
        <span className="cell-person">
          <Initials name={m.name} image={m.image} small title={false} />
          <span className="person-opt-text">
            <span className="cell-main">{m.userId === user?.id ? `${m.name} (${s.you})` : m.name}</span>
            <span className="person-opt-sub">{m.email}</span>
          </span>
        </span>
      ),
    },
    { key: 'role', label: s.role, value: (m) => m.roleName, filter: [...new Set(members.map((m) => m.roleName))].sort().map((x) => ({ value: x, label: x })), render: (m) => m.roleName },
    { key: 'manager', label: t.reportsTo, value: (m) => nameOf(m.managerId), filter: 'people', render: (m) => nameOf(m.managerId) },
    ...(has('teams') ? [{ key: 'teams', label: t.colTeams, value: teamsOf, filter: teams.map((x) => ({ value: x.name, label: x.name })), render: (m: Member) => teamsOf(m) }] : []),
    { key: 'status', label: s.status, value: status, filter: [s.active, s.deactivated].map((x) => ({ value: x, label: x })), render: (m) => <Lozenge appearance={m.status === 'active' ? 'success' : 'default'}>{status(m)}</Lozenge> },
  ];
  const pending = invites.data?.invitations ?? [];
  return (
    <>
      <BackToSettings />
      <PageHeader
        title={s.users}
        actions={
          manage && (
            <span className="quick-actions">
              {tab === 'teams' && <Button iconBefore={AddIcon} onClick={() => setTeam('new')}>{t.create}</Button>}
              <Button appearance="primary" onClick={() => setInviting(true)}>{s.inviteUser}</Button>
            </span>
          )
        }
      />
      <Tabs<Tab>
        label={s.users}
        value={tab}
        onChange={(k) => setParams(k === 'users' ? {} : { tab: k }, { replace: true })}
        tabs={[
          { key: 'users', label: t.tabUsers, count: members.filter((m) => m.status === 'active').length },
          ...(has('teams') ? [{ key: 'teams' as const, label: t.title, count: teams.length }] : []),
          { key: 'chart', label: t.chart },
        ]}
      />
      <ErrorNotice error={error} />
      {loading ? (
        <Loading />
      ) : tab === 'teams' ? (
        <TeamsTree manage={manage} onEdit={setTeam} />
      ) : tab === 'chart' ? (
        <OrgChart onOpen={manage ? setOpen : undefined} />
      ) : (
        <div className="stack">
          {pending.length > 0 && (
            <Panel title={s.pendingInvites}>
              <ul className="row-list row-list-members">
                {pending.map((inv) => (
                  <li key={inv.id} className="row">
                    <div className="row-main">
                      <span className="row-title">{inv.email}</span>
                      <span className="row-sub">{`${inv.roleName}, expires ${new Date(inv.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}</span>
                    </div>
                    <div className="row-meta">
                      <ShareWhatsApp token={inv.token} />
                      <CopyLink token={inv.token} />
                      <Button
                        onClick={async () => {
                          await api(`/api/invitations/${inv.id}`, { method: 'DELETE' });
                          await queryClient.invalidateQueries({ queryKey: ['invitations'] });
                        }}
                      >
                        {s.revoke}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {isMobile ? (
            <ul className="people-cards">
              {members.map((m) => {
                const body = (
                  <>
                    <Initials name={m.name} image={m.image} title={false} />
                    <span className="person-opt-text">
                      <span className="person-opt-name">{m.userId === user?.id ? `${m.name} (${s.you})` : m.name}</span>
                      <span className="person-opt-sub">{[m.roleName, nameOf(m.managerId) && t.reports(nameOf(m.managerId)), teamsOf(m), several && branchName(m.branchId)].filter(Boolean).join(' · ')}</span>
                    </span>
                    {m.status !== 'active' && <Lozenge appearance="default">{s.deactivated}</Lozenge>}
                  </>
                );
                return <li key={m.id}>{manage ? <button type="button" className="people-card" onClick={() => setOpen(m)}>{body}</button> : <span className="people-card">{body}</span>}</li>;
              })}
            </ul>
          ) : (
            <DataTable id="users" rows={members} columns={columns} rowKey={(m) => m.id} onRowClick={manage ? setOpen : undefined} noun={t.userCount} exportName="users" quick={['role', 'manager', ...(has('teams') ? ['teams'] : [])]} />
          )}
        </div>
      )}
      {inviting && roles.data && <InvitePanel roles={roles.data.roles} onClose={() => setInviting(false)} />}
      {open && roles.data && <PersonPanel key={open.id} member={open} roles={roles.data.roles} onClose={() => setOpen(null)} onReset={() => { setResetting(open); setOpen(null); }} onLeave={() => { setLeaving(open); setOpen(null); }} />}
      {team && <TeamPanel team={team === 'new' ? null : team} onClose={() => setTeam(null)} />}
      <ModalTransition>
        {resetting && <ResetPasswordModal member={resetting} onClose={() => setResetting(null)} />}
        {leaving && <LeaveModal member={leaving} onClose={() => setLeaving(null)} />}
      </ModalTransition>
    </>
  );
}
