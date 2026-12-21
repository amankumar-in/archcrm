import { Checkbox } from '@atlaskit/checkbox';
import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import { ErrorNotice, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { API_URL } from '../../config';
import { activeWorkspace, api, ApiError } from '../../lib/api';
import type { Workspace } from '../../lib/types';
import { allGstRates, defaultGstRates } from '../../lib/quote-math';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { PurchaseApprovalSetting } from '../purchase/ApprovalSetting';
import { InvoiceSettingsPanel, PayuSettingsPanel, ReminderSettingsPanel } from '../invoices/InvoiceMore';
import { QuoteSettingsPanel } from '../quotations/QuoteExtras';
import { useFirmTypes } from '../auth/fields';
import { BackToSettings } from './SettingsHome';

const f = labels.firm;

type Draft = Record<
  | 'name' | 'firmType' | 'city' | 'legalName' | 'gstin' | 'pan' | 'addressLine' | 'state' | 'pincode' | 'phone' | 'email' | 'website' | 'googleReviewUrl'
  | 'bankAccountName' | 'bankAccountNumber' | 'bankIfsc' | 'bankName' | 'bankBranch' | 'upiId' | 'gstRates' | 'dealValueIncludesGst',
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
  googleReviewUrl: w.googleReviewUrl ?? '',
  bankAccountName: w.bankAccountName ?? '',
  bankAccountNumber: w.bankAccountNumber ?? '',
  bankIfsc: w.bankIfsc ?? '',
  bankName: w.bankName ?? '',
  bankBranch: w.bankBranch ?? '',
  upiId: w.upiId ?? '',
  dealValueIncludesGst: w.dealValueIncludesGst ? 'true' : 'false',
  gstRates: (w.gstRates?.length ? w.gstRates.map(Number) : defaultGstRates).sort((a, b) => a - b).join(','),
});

function FirmLogo({ hasLogo, editable, onChange }: { hasLogo: boolean; editable: boolean; onChange: () => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  return (
    <div className="firm-logo">
      <div className="firm-logo-preview">
        {hasLogo ? <img src={`${API_URL}/api/workspace/logo?ws=${activeWorkspace.get() ?? ''}&v=${version}`} alt={f.logo} /> : <span className="muted">{f.logo}</span>}
      </div>
      <div className="firm-logo-actions">
        <p className="muted">{f.logoHint}</p>
        {editable && (
          <div className="form-actions">
            <input
              ref={input}
              className="visually-hidden"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (!file) return;
                setBusy(true);
                setError(null);
                const form = new FormData();
                form.append('file', file);
                const ws = activeWorkspace.get();
                const res = await fetch(`${API_URL}/api/workspace/logo`, { method: 'POST', body: form, credentials: 'include', headers: ws ? { 'x-workspace-id': ws } : {} });
                if (!res.ok) setError((await res.json().catch(() => null))?.message ?? labels.common.errorGeneric);
                else {
                  setVersion((n) => n + 1);
                  await onChange();
                }
                setBusy(false);
              }}
            />
            <Button onClick={() => input.current?.click()} isLoading={busy}>{hasLogo ? f.replaceLogo : f.uploadLogo}</Button>
            {hasLogo && (
              <Button
                appearance="subtle"
                onClick={async () => {
                  await api('/api/workspace/logo', { method: 'DELETE' });
                  await onChange();
                }}
              >
                {f.removeLogo}
              </Button>
            )}
          </div>
        )}
        {error && <p className="text-danger">{error}</p>}
      </div>
    </div>
  );
}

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

  const initial = useMemo(() => JSON.stringify(fromWorkspace(workspace)), [workspace]);
  const dirty = JSON.stringify(draft) !== initial && !saving;
  // Warn before leaving with unsaved changes: in-app links and closing or reloading the tab.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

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
      const body: Record<string, unknown> = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim() === '' && k !== 'name' && k !== 'firmType' ? null : v]));
      body.gstRates = draft.gstRates ? draft.gstRates.split(',').map(Number) : [];
      body.dealValueIncludesGst = draft.dealValueIncludesGst === 'true';
      const res = await api<{ workspace: Workspace }>('/api/workspace', { method: 'PATCH', json: body });
      // Show the saved values (the server tidies GSTIN, phone and so on), so nothing reads as unsaved.
      setDraft(fromWorkspace(res.workspace));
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
              <FirmLogo hasLogo={Boolean(workspace.logoKey)} editable={editable} onChange={refresh} />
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
              <fieldset className="fieldset gst-rates">
                <legend className="field-legend">{f.gstRates}</legend>
                <p className="muted">{labels.quotes.gstRatesHint}</p>
                <div className="gst-rate-list">
                  {allGstRates.map((rate) => {
                    const chosen = draft.gstRates ? draft.gstRates.split(',').map(Number) : [];
                    return (
                      <Checkbox
                        key={rate}
                        label={`${rate}%`}
                        isChecked={chosen.includes(rate)}
                        onChange={(e) => {
                          const next = e.currentTarget.checked ? [...chosen, rate] : chosen.filter((x) => x !== rate);
                          set('gstRates')(next.sort((a, b) => a - b).join(','));
                        }}
                      />
                    );
                  })}
                </div>
                {errors.gstRates && <p className="field-error">{errors.gstRates}</p>}
              </fieldset>
              <div className="gst-rates">
                <Checkbox
                  label={f.dealValueIncludesGst}
                  isChecked={draft.dealValueIncludesGst === 'true'}
                  onChange={(e) => set('dealValueIncludesGst')(e.currentTarget.checked ? 'true' : 'false')}
                />
                <p className="muted">{f.dealValueHint}</p>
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
            <Panel title={f.sectionBank}>
              <p className="muted">{f.bankHint}</p>
              <div className="form-grid">
                {field('bankAccountName', f.bankAccountName)}
                {field('bankAccountNumber', f.bankAccountNumber, { inputMode: 'numeric' })}
                {field('bankIfsc', f.bankIfsc)}
                {field('bankName', f.bankName)}
                {field('bankBranch', f.bankBranch)}
                {field('upiId', f.upiId)}
              </div>
            </Panel>
            <Panel title={f.sectionContact}>
              <div className="form-grid">
                {field('phone', f.phone, { type: 'tel', inputMode: 'tel' })}
                {field('email', f.email, { type: 'email', inputMode: 'email' })}
                {field('website', f.website)}
                {field('googleReviewUrl', f.googleReviewUrl, { hint: f.googleReviewHint })}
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
      <QuoteSettingsPanel />
      <InvoiceSettingsPanel />
      <ReminderSettingsPanel />
      <PayuSettingsPanel />
      <PurchaseApprovalSetting />
      <ModalTransition>
        {blocker.state === 'blocked' && (
          <ModalDialog onClose={() => blocker.reset()} width="small">
            <ModalHeader>
              <ModalTitle>{labels.common.unsavedTitle}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <p>{labels.common.unsavedBody}</p>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => blocker.proceed()}>{labels.common.discard}</Button>
              <Button appearance="primary" onClick={() => blocker.reset()}>{labels.common.keepEditing}</Button>
            </ModalFooter>
          </ModalDialog>
        )}
      </ModalTransition>
    </>
  );
}
