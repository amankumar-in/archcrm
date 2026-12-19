import Button from '@atlaskit/button/new';
import Form from '@atlaskit/form';
import { FormFooter } from '@atlaskit/form/form-footer';
import SectionMessage from '@atlaskit/section-message';
import { useState } from 'react';
import { ErrorNotice, PageHeader, Panel } from '../../components/common';
import { api } from '../../lib/api';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { FirmFields, toWorkspaceBody, useFirmTypes, type FirmValues } from '../auth/fields';
import { BackToSettings } from './SettingsHome';

export function FirmSettings() {
  const { workspace, can, refresh } = useSession();
  const firmTypes = useFirmTypes();
  const [error, setError] = useState<Error | null>(null);
  const [saved, setSaved] = useState(false);
  const editable = can('settings.workspace');

  if (!workspace) return null;
  const typeLabel = firmTypes.data?.firmTypes.find((f) => f.key === workspace.firmType)?.label ?? workspace.firmType;

  return (
    <>
      <BackToSettings />
      <PageHeader title={labels.settings.firm} />
      <Panel>
        {editable && firmTypes.data ? (
          <>
            <ErrorNotice error={error} />
            {saved && (
              <SectionMessage appearance="success">
                <p>{labels.common.saved}</p>
              </SectionMessage>
            )}
            <Form<FirmValues>
              noValidate
              onSubmit={async (values) => {
                setError(null);
                setSaved(false);
                try {
                  await api('/api/workspace', { method: 'PATCH', json: toWorkspaceBody(values) });
                  await refresh();
                  setSaved(true);
                } catch (e) {
                  setError(e as Error);
                }
              }}
            >
              {({ formProps, submitting }) => (
                <form {...formProps} className="form">
                  <FirmFields defaults={{ name: workspace.name, firmType: workspace.firmType, city: workspace.city }} />
                  <FormFooter align="start">
                    <Button type="submit" appearance="primary" isLoading={submitting}>
                      {labels.common.save}
                    </Button>
                  </FormFooter>
                </form>
              )}
            </Form>
          </>
        ) : (
          <dl className="details">
            <dt>{labels.auth.firmName}</dt>
            <dd>{workspace.name}</dd>
            <dt>{labels.auth.firmType}</dt>
            <dd>{typeLabel}</dd>
            <dt>{labels.auth.city}</dt>
            <dd>{workspace.city ?? '—'}</dd>
          </dl>
        )}
      </Panel>
    </>
  );
}
