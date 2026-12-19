import Button from '@atlaskit/button/new';
import Form from '@atlaskit/form';
import { FormFooter } from '@atlaskit/form/form-footer';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice } from '../../components/common';
import { activeWorkspace, api } from '../../lib/api';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { AuthLayout } from './AuthLayout';
import { FirmFields, toWorkspaceBody, type FirmValues } from './fields';

const a = labels.auth;

/** Shown to a signed-in user who does not belong to any firm yet. */
export function CreateWorkspace() {
  const navigate = useNavigate();
  const { refresh, signOut } = useSession();
  const [error, setError] = useState<Error | null>(null);

  return (
    <AuthLayout
      title={a.createWorkspaceTitle}
      intro={a.createWorkspaceIntro}
      footer={
        <Button appearance="subtle" onClick={async () => { await signOut(); navigate('/login'); }}>
          {a.signOut}
        </Button>
      }
    >
      <ErrorNotice error={error} />
      <Form<FirmValues>
        noValidate
        onSubmit={async (values) => {
          setError(null);
          try {
            const created = await api<{ workspace: { id: string } }>('/api/workspaces', { method: 'POST', json: toWorkspaceBody(values) });
            activeWorkspace.set(created.workspace.id);
            await refresh();
            navigate('/app', { replace: true });
          } catch (e) {
            setError(e as Error);
          }
        }}
      >
        {({ formProps, submitting }) => (
          <form {...formProps} className="form">
            <FirmFields />
            <FormFooter align="start">
              <Button type="submit" appearance="primary" isLoading={submitting} shouldFitContainer>
                {a.createWorkspace}
              </Button>
            </FormFooter>
          </form>
        )}
      </Form>
    </AuthLayout>
  );
}
