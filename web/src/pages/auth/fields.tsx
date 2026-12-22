import Button from '../../ui/Button';
import { authClient } from '../../lib/auth-client';
import { IconButton } from '../../ui/Button';
import Field from '@atlaskit/form/field';
import { EyeOpenIcon as EyeIcon } from '../../ui/icons';
import { EyeOpenStrikethroughIcon as EyeOffIcon } from '../../ui/icons';
import { useState } from 'react';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { FirmType } from '../../lib/types';
import { labels } from '../../labels';

const a = labels.auth;

export function useFirmTypes() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: () => api<{ firmTypes: FirmType[]; states: Array<{ key: string; label: string; code: string }>; emailEnabled: boolean; googleEnabled?: boolean; smsEnabled?: boolean; aiEnabled?: boolean }>('/api/meta'),
    staleTime: Infinity,
  });
}

const required = (message: string) => (value?: string) => (value && value.trim() ? undefined : message);

/** Firm name, type and city: used when signing up and when creating another firm. */
export function FirmFields({ defaults }: { defaults?: { name?: string; firmType?: string; city?: string | null } }) {
  const firmTypes = useFirmTypes().data?.firmTypes ?? [];
  const options = firmTypes.map((f) => ({ label: f.label, value: f.key }));
  return (
    <>
      <Field name="firmName" label={a.firmName} isRequired defaultValue={defaults?.name ?? ''} validate={required('Enter your organization name.')}
        component={({ fieldProps }) => <Textfield {...fieldProps} autoComplete="organization" />} />
      <Field<{ label: string; value: string } | null>
        name="firmType"
        label={a.firmType}
        isRequired
        defaultValue={options.find((o) => o.value === defaults?.firmType) ?? null}
        validate={(value) => (value ? undefined : 'Choose the type of firm.')}
      >
        {({ fieldProps: { id, ...rest } }) => (
          <Select inputId={id} {...rest} options={options} placeholder="Choose one" menuPlacement="auto" />
        )}
      </Field>
      <Field name="city" label={`${a.city} (${labels.common.optional})`} defaultValue={defaults?.city ?? ''}
        component={({ fieldProps }) => <Textfield {...fieldProps} autoComplete="address-level2" />} />
    </>
  );
}

export interface FirmValues {
  firmName: string;
  firmType: { value: string } | null;
  city: string;
}

export const toWorkspaceBody = (v: FirmValues) => ({
  name: v.firmName.trim(),
  firmType: v.firmType?.value ?? 'other',
  city: v.city?.trim() || null,
});

/** A password box with a show or hide button, as HubSpot's and Salesforce's sign-in forms have. */
export function PasswordInput(props: React.ComponentProps<typeof Textfield>) {
  const [shown, setShown] = useState(false);
  return (
    <Textfield
      {...props}
      type={shown ? 'text' : 'password'}
      elemAfterInput={
        <span className="password-toggle">
          <IconButton
            appearance="subtle"
            spacing="compact"
            icon={shown ? EyeOffIcon : EyeIcon}
            label={shown ? a.hidePassword : a.showPassword}
            onClick={() => setShown((s) => !s)}
          />
        </span>
      }
    />
  );
}

/** Sign in or up with Google (one button, as Atlassian and HubSpot show it above the e-mail form). */
export function GoogleButton({ next = '/app' }: { next?: string }) {
  const enabled = useFirmTypes().data?.googleEnabled;
  if (!enabled) return null;
  return (
    <div className="auth-google">
      <Button
        shouldFitContainer
        onClick={() => void authClient.signIn.social({ provider: 'google', callbackURL: `${window.location.origin}${next}`, errorCallbackURL: `${window.location.origin}/login?error=google` })}
      >
        {labels.auth.google}
      </Button>
      <span className="auth-or">{labels.auth.or}</span>
    </div>
  );
}
