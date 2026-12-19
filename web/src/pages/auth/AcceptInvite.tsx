import Button from '@atlaskit/button/new';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { activeWorkspace, api } from '../../lib/api';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { AuthLayout } from './AuthLayout';
import { useInvite } from './SignUp';

const a = labels.auth;

/** Invite link target. Signed-out visitors go to sign-up with the invite attached. */
export function AcceptInvite() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const session = useSession();
  const invite = useInvite(token);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  if (session.status === 'loading' || invite.isPending) return <Loading />;
  if (session.status === 'signed-out') return <Navigate to={`/signup?invite=${encodeURIComponent(token)}`} replace />;

  const data = invite.data;
  const valid = data?.status === 'pending';
  const wrongEmail = valid && session.user && session.user.email.toLowerCase() !== data.email;

  return (
    <AuthLayout
      title={valid ? a.inviteTitle(data.workspaceName) : a.signUpTitle}
      intro={valid ? a.inviteIntro(data.roleName, data.email) : undefined}
    >
      {!valid && <ErrorNotice error={new Error(a.inviteInvalid)} />}
      {wrongEmail && <ErrorNotice error={new Error(a.wrongEmail(data.email))} />}
      <ErrorNotice error={error} />
      {valid && !wrongEmail && (
        <Button
          appearance="primary"
          shouldFitContainer
          isLoading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const res = await api<{ workspaceId: string }>(`/api/invitations/by-token/${encodeURIComponent(token)}/accept`, { method: 'POST' });
              activeWorkspace.set(res.workspaceId);
              await session.refresh();
              navigate('/app', { replace: true });
            } catch (e) {
              setError(e as Error);
              setBusy(false);
            }
          }}
        >
          {a.acceptInvite}
        </Button>
      )}
      {(wrongEmail || !valid) && (
        <Button
          appearance="subtle"
          shouldFitContainer
          onClick={async () => {
            await session.signOut();
            navigate(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
          }}
        >
          {a.signOut}
        </Button>
      )}
    </AuthLayout>
  );
}
