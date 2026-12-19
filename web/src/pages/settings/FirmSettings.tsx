import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { useState } from 'react';
import { ErrorNotice, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import type { Workspace } from '../../lib/types';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { BackToSettings } from './SettingsHome';

const f = labels.firm;

type Draft = Record<
  'name' | 'firmType' | 'city' | 'legalName' | 'gstin' | 'pan' | 'addressLine' | 'state' | 'pincode' | 'phone' | 'email' | 'website',
  string
>;

const fromWorkspace = (w: Workspace): Draft => ({
  name: w.name,
  firmType: w.firmType,
  city: w.city ?? '',
  legalName: w.legalName ?? '',
  gstin: w.gstin ?? '',
  pan: w.pan ?? '',
  addressLine: w.addressLine ?? '',
  state: w.state ?? '',
  pincode: w.pincode ?? '',
  phone: w.phone ?? '',
  email: w.email ?? '',
  website: w.website ?? '',
});

export function FirmSettings() {
  const { workspace } = useSession();
  if (!workspace) return null;
  return <FirmForm key={workspace.id} workspace={workspace} />;
}

function FirmForm({ workspace }: { workspace: Workspace }) {
  const { can, refresh } = useSession();
  const meta = useFirmTypes().data;
  const editable = can('settings.workspace');
  const [draft, setDraft] = useState<Draft>(() => fromWorkspace(workspace));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof Draft) => (value: string | null) => {
    setDraft((d) => ({ ...d, [key]: value ?? '' }));
    setSaved(false);
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };

  const firmTypes = (meta?.firmTypes ?? []).map((t) => ({ key: t.key, label: t.label }));
  const states = (meta?.states ?? []).map((s) => ({ key: s.key, label: s.label }));

  const save = async () => {
    setSaving(true);
    setError(null);
    setErrors({});
    try {
      const body = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim() === '' && k !== 'name' && k !== 'firmType' ? null : v]));
      await api('/api/workspace', { method: 'PATCH', json: body });
      await refresh();
      setSaved(true);
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      else setError(e as Error);
    } finally {
      setSaving(false);
    }
  };

  const field = (key: keyof Draft, label: string, extra: Partial<React.ComponentProps<typeof TextField>> = {}) => (
    <TextField id={`firm-${key}`} label={label} value={draft[key]} onChange={set(key)} error={errors[key]} {...extra} />
  );

  return (
    <>
      <BackToSettings />
      <PageHeader title={labels.settings.firm} description={f.intro} />
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {!editable && (
          <SectionMessage appearance="information">
            <p>{labels.settings.noPermission}</p>
          </SectionMessage>
        )}
        <ErrorNotice error={error} />
        {saved && (
          <SectionMessage appearance="success">
            <p>{labels.common.saved}</p>
          </SectionMessage>
        )}
        <fieldset className="fieldset" disabled={!editable}>
          <div className="stack">
            <Panel title={f.sectionFirm}>
              <div className="form-grid">
                {field('name', labels.auth.firmName, { required: true })}
                <SelectField id="firm-type" label={labels.auth.firmType} required options={firmTypes} value={draft.firmType || null} onChange={set('firmType')} error={errors.firmType} />
              </div>
            </Panel>
            <Panel title={f.sectionTax}>
              <div className="form-grid">
                {field('legalName', f.legalName, { hint: f.legalNameHint })}
                {field('gstin', f.gstin, { hint: f.gstinHint })}
                {field('pan', f.pan)}
              </div>
            </Panel>
            <Panel title={f.sectionAddress}>
              <TextAreaField id="firm-address" label={f.address} value={draft.addressLine} onChange={set('addressLine')} error={errors.addressLine} />
              <div className="form-grid">
                {field('city', labels.auth.city)}
                <SelectField id="firm-state" label={f.state} options={states} value={draft.state || null} onChange={set('state')} error={errors.state} clearable hint={f.stateHint} />
                {field('pincode', f.pincode, { inputMode: 'numeric' })}
              </div>
            </Panel>
            <Panel title={f.sectionContact}>
              <div className="form-grid">
                {field('phone', f.phone, { type: 'tel', inputMode: 'tel' })}
                {field('email', f.email, { type: 'email', inputMode: 'email' })}
                {field('website', f.website)}
              </div>
            </Panel>
          </div>
        </fieldset>
        {editable && (
          <div className="form-actions form-actions-sticky">
            <Button type="submit" appearance="primary" isLoading={saving}>
              {labels.common.save}
            </Button>
          </div>
        )}
      </form>
    </>
  );
}
