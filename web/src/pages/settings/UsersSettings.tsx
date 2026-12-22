import Avatar from '@atlaskit/avatar';
import Button, { LinkButton } from '@atlaskit/button/new';
import Field from '@atlaskit/form/field';
import Form from '@atlaskit/form';
import Lozenge from '../../components/Lozenge';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { api } from '../../lib/api';
import type { Invitation, Member, Role } from '../../lib/types';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { BackToSettings } from './SettingsHome';

const s = labels.settings;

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

function InviteModal({ roles, onClose }: { roles: Role[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { role: myRole } = useSession();
  const [created, setCreated] = useState<Invitation | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const options = roles
    .filter((r) => r.key !== 'owner' || myRole?.key === 'owner')
    .map((r) => ({ label: r.name, value: r.id }));

  return (
    <ModalDialog onClose={onClose} width="small">
      <Form<{ email: string; role: { value: string } | null }>
        noValidate
        onSubmit={async (values) => {
          setError(null);
          try {
            const res = await api<{ invitation: Invitation }>('/api/invitations', {
              method: 'POST',
              json: { email: values.email.trim(), roleId: values.role?.value },
            });
            setCreated(res.invitation);
            await queryClient.invalidateQueries({ queryKey: ['invitations'] });
          } catch (e) {
            setError(e as Error);
          }
        }}
      >
        {({ formProps, submitting }) => (
          <form {...formProps}>
            <ModalHeader hasCloseButton>
              <ModalTitle>{s.inviteUser}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <div className="form">
                <ErrorNotice error={error} />
                {created ? (
                  <>
                    <p>{s.inviteHelp}</p>
                    <Textfield label={s.inviteLink} aria-label={s.inviteLink} value={inviteUrl(created.token)} isReadOnly />
                  </>
                ) : (
                  <>
                    <Field name="email" label={labels.auth.email} isRequired defaultValue=""
                      validate={(v) => (v && /.+@.+\..+/.test(v) ? undefined : 'Enter a valid email address.')}
                      component={({ fieldProps }) => <Textfield {...fieldProps} type="email" inputMode="email" />} />
                    <Field<{ label: string; value: string } | null> name="role" label={s.role} isRequired
                      defaultValue={options.find((o) => roles.find((r) => r.id === o.value)?.key === 'sales') ?? null}
                      validate={(v) => (v ? undefined : 'Choose a role.')}>
                      {({ fieldProps: { id, ...rest } }) => (
                        <Select inputId={id} {...rest} options={options} menuPlacement="auto" menuPosition="fixed" menuPortalTarget={document.body} classNamePrefix="modal-select" />
                      )}
                    </Field>
                    <p className="muted">{s.inviteHelp}</p>
                  </>
                )}
              </div>
            </ModalBody>
            <ModalFooter>
              {created ? (
                <>
                  <ShareWhatsApp token={created.token} />
                  <CopyLink token={created.token} />
                  <Button appearance="primary" onClick={onClose}>Done</Button>
                </>
              ) : (
                <>
                  <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
                  <Button appearance="primary" type="submit" isLoading={submitting}>{s.inviteUser}</Button>
                </>
              )}
            </ModalFooter>
          </form>
        )}
      </Form>
    </ModalDialog>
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

export function UsersSettings() {
  const { can, user } = useSession();
  const queryClient = useQueryClient();
  const manage = can('settings.users');
  const [inviting, setInviting] = useState(false);
  const [resetting, setResetting] = useState<Member | null>(null);

  const members = useQuery({ queryKey: ['members'], queryFn: () => api<{ members: Member[] }>('/api/members') });
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<{ roles: Role[] }>('/api/roles'), enabled: manage });
  const invites = useQuery({
    queryKey: ['invitations'],
    queryFn: () => api<{ invitations: Invitation[] }>('/api/invitations'),
    enabled: manage,
  });

  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; roleId?: string; status?: string }) =>
      api(`/api/members/${id}`, { method: 'PATCH', json: body }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const revoke = useMutation({
    mutationFn: (id: string) => api(`/api/invitations/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invitations'] }),
  });

  const roleOptions = (roles.data?.roles ?? []).map((r) => ({ label: r.name, value: r.id }));

  return (
    <>
      <BackToSettings />
      <PageHeader
        title={s.users}
        actions={manage && <Button appearance="primary" onClick={() => setInviting(true)}>{s.inviteUser}</Button>}
      />
      <ErrorNotice error={update.error ?? members.error} />
      <div className="stack">
        <Panel>
          {members.isPending ? (
            <Loading />
          ) : (
            <ul className="row-list row-list-members">
              {members.data?.members.map((m) => (
                <li key={m.id} className="row">
                  <Avatar name={m.name} src={m.image ?? undefined} size="medium" />
                  <div className="row-main">
                    <span className="row-title">
                      {m.name}
                      {m.userId === user?.id && <span className="muted">{` (${s.you})`}</span>}
                    </span>
                    <span className="row-sub">{m.email}</span>
                  </div>
                  <div className="row-meta">
                    {manage && roles.data ? (
                      <div className="row-select">
                        <Select
                          aria-label={`${s.role} for ${m.name}`}
                          options={roleOptions}
                          value={roleOptions.find((o) => o.value === m.roleId)}
                          onChange={(o) => o && update.mutate({ id: m.id, roleId: o.value })}
                          spacing="compact"
                          menuPlacement="auto"
                        />
                      </div>
                    ) : (
                      <span>{m.roleName}</span>
                    )}
                    {m.status === 'deactivated' && <Lozenge appearance="removed">{s.deactivated}</Lozenge>}
                    {manage && m.userId !== user?.id && (
                      <Button
                        appearance="subtle"
                        spacing="compact"
                        onClick={() => update.mutate({ id: m.id, status: m.status === 'active' ? 'deactivated' : 'active' })}
                      >
                        {m.status === 'active' ? s.deactivate : s.reactivate}
                      </Button>
                    )}
                    {manage && m.userId !== user?.id && m.status === 'active' && (
                      <Button appearance="subtle" spacing="compact" onClick={() => setResetting(m)}>
                        {s.resetPassword}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {manage && (invites.data?.invitations.length ?? 0) > 0 && (
          <Panel title={s.pendingInvites}>
            <ul className="row-list row-list-members">
              {invites.data!.invitations.map((inv) => (
                <li key={inv.id} className="row">
                  <div className="row-main">
                    <span className="row-title">{inv.email}</span>
                    <span className="row-sub">{`${inv.roleName}, expires ${new Date(inv.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}</span>
                  </div>
                  <div className="row-meta">
                    <ShareWhatsApp token={inv.token} />
                    <CopyLink token={inv.token} />
                    <Button appearance="subtle" onClick={() => revoke.mutate(inv.id)}>{s.revoke}</Button>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>

      <ModalTransition>
        {inviting && roles.data && <InviteModal roles={roles.data.roles} onClose={() => setInviting(false)} />}
        {resetting && <ResetPasswordModal member={resetting} onClose={() => setResetting(null)} />}
      </ModalTransition>
    </>
  );
}
