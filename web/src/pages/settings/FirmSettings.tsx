import Button from '../../ui/Button';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useBlocker } from 'react-router';
import { toast } from '../../components/Toast';
import { Card } from '../../ui/Card';
import { Picks } from '../../ui/Picks';
import { ErrorNotice, PageHeader, useConfirm } from '../../components/common';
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

type Part = 'about' | 'tax' | 'address' | 'bank' | 'contact';
const keysOf: Record<Part, Array<keyof Draft>> = {
  about: ['name', 'firmType'],
  tax: ['legalName', 'gstin', 'pan', 'gstRates', 'dealValueIncludesGst'],
  address: ['addressLine', 'city', 'state', 'pincode'],
  bank: ['bankAccountName', 'bankAccountNumber', 'bankIfsc', 'bankName', 'bankBranch', 'upiId'],
  contact: ['phone', 'email', 'website', 'googleReviewUrl'],
};

/** What the organization's papers say about it, to read; one part at a time opens to be changed, with its own Save. */
function FirmForm({ workspace }: { workspace: Workspace }) {
  const { can, refresh } = useSession();
  const meta = useFirmTypes().data;
  const editable = can('settings.workspace');
  const now = useMemo(() => fromWorkspace(workspace), [workspace]);
  const [open, setOpen] = useState<Part | null>(null);
  const [draft, setDraft] = useState<Draft>(now);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  const dirty = open !== null && keysOf[open].some((k) => draft[k] !== now[k]) && !saving;
  const [confirm, confirmDialog] = useConfirm();
  // Warn before leaving with unsaved changes: in-app links and closing or reloading the tab.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  const start = async (part: Part | null) => {
    if (dirty && !(await confirm({ title: labels.common.unsavedTitle, body: labels.common.unsavedBody, action: labels.common.discard }))) return;
    setDraft(now);
    setErrors({});
    setError(null);
    setOpen(part);
  };
  const set = (key: keyof Draft) => (value: string | null) => {
    setDraft((d) => ({ ...d, [key]: value ?? '' }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };
  const firmTypes = (meta?.firmTypes ?? []).map((t) => ({ key: t.key, label: t.label }));
  const states = (meta?.states ?? []).map((s) => ({ key: s.key, label: s.label }));

  const save = async () => {
    if (!open) return;
    setSaving(true);
    setError(null);
    setErrors({});
    try {
      // Only this part is sent, so a mistake in one never stops another from being saved.
      const body: Record<string, unknown> = Object.fromEntries(keysOf[open].map((k) => [k, draft[k].trim() === '' && k !== 'name' && k !== 'firmType' ? null : draft[k]]));
      if (open === 'tax') {
        body.gstRates = draft.gstRates ? draft.gstRates.split(',').map(Number) : [];
        body.dealValueIncludesGst = draft.dealValueIncludesGst === 'true';
      }
      await api('/api/workspace', { method: 'PATCH', quiet: true, json: body });
      await refresh();
      toast(labels.common.saved, { kind: 'success' });
      setOpen(null);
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
  const rates = now.gstRates.split(',').filter(Boolean).map((r) => `${r}%`).join(', ');
  const chosen = draft.gstRates ? draft.gstRates.split(',').map(Number) : [];

  const part = (key: Part, title: string, rows: Array<[string, string | undefined]>, form: ReactNode, top?: ReactNode) => (
    <Card title={title} actions={editable && open !== key && <Button spacing="compact" aria-label={`${labels.common.edit}: ${title}`} onClick={() => void start(key)}>{labels.common.edit}</Button>}>
      {top}
      {open === key ? (
        <form
          className="stack-sm"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          {form}
          <div className="hstack">
            <Button type="submit" appearance="primary" isLoading={saving}>{labels.common.save}</Button>
            <Button appearance="subtle" onClick={() => void start(null)}>{labels.common.cancel}</Button>
          </div>
        </form>
      ) : (
        <dl className="lines firm-lines">
          {rows.map(([label, value]) => (
            <Fragment key={label}>
              <dt>{label}</dt>
              <dd>{value ? <span className="prewrap-inline">{value}</span> : <span className="muted">{f.notAdded}</span>}</dd>
            </Fragment>
          ))}
        </dl>
      )}
    </Card>
  );

  return (
    <>
      <BackToSettings />
      <PageHeader title={labels.settings.firm} />
      {confirmDialog}
      <div className="stack">
        {part(
          'about',
          f.sectionFirm,
          [[labels.auth.firmName, now.name], [labels.auth.firmType, firmTypes.find((x) => x.key === now.firmType)?.label]],
          <div className="form-grid">
            {field('name', labels.auth.firmName, { required: true })}
            <SelectField id="firm-type" label={labels.auth.firmType} required options={firmTypes} value={draft.firmType || null} onChange={set('firmType')} error={errors.firmType} />
          </div>,
          <FirmLogo hasLogo={Boolean(workspace.logoKey)} editable={editable} onChange={refresh} />,
        )}
        {part(
          'tax',
          f.sectionTax,
          [[f.gstin, now.gstin], [f.pan, now.pan], [f.legalName, now.legalName || now.name], [f.gstRates, rates], [f.dealValues, now.dealValueIncludesGst === 'true' ? f.withGst : f.beforeGst]],
          <>
            <div className="form-grid">
              {field('gstin', f.gstin)}
              {field('pan', f.pan)}
              {field('legalName', f.legalName, { hint: f.legalNameHint })}
            </div>
            <div className="field" role="group" aria-label={f.gstRates}>
              <span className="field-label">{f.gstRates}</span>
              <Picks
                label={f.gstRates}
                options={allGstRates.map((r) => ({ key: String(r), label: `${r}%` }))}
                value={chosen.map(String)}
                onChange={(k) => set('gstRates')((chosen.includes(Number(k)) ? chosen.filter((x) => x !== Number(k)) : [...chosen, Number(k)]).sort((a, b) => a - b).join(','))}
              />
              {errors.gstRates && <p className="field-error">{errors.gstRates}</p>}
            </div>
            <div className="field" role="group" aria-label={f.dealValues}>
              <span className="field-label">{f.dealValues}</span>
              <Picks label={f.dealValues} options={[{ key: 'false', label: f.beforeGst }, { key: 'true', label: f.withGst }]} value={draft.dealValueIncludesGst} onChange={set('dealValueIncludesGst')} />
            </div>
          </>,
        )}
        {part(
          'address',
          f.sectionAddress,
          [[f.address, now.addressLine], [labels.auth.city, [now.city, now.pincode].filter(Boolean).join(' ')], [f.state, states.find((x) => x.key === now.state)?.label]],
          <>
            <TextAreaField id="firm-address" label={f.address} rows={1} value={draft.addressLine} onChange={set('addressLine')} error={errors.addressLine} />
            <div className="form-grid">
              {field('city', labels.auth.city)}
              <SelectField id="firm-state" label={f.state} options={states} value={draft.state || null} onChange={set('state')} error={errors.state} clearable hint={f.stateHint} />
              {field('pincode', f.pincode, { inputMode: 'numeric' })}
            </div>
          </>,
        )}
        {part(
          'bank',
          f.sectionBank,
          [[f.bankAccountName, now.bankAccountName], [f.bankAccountNumber, now.bankAccountNumber], [f.bankIfsc, now.bankIfsc], [f.bankName, [now.bankName, now.bankBranch].filter(Boolean).join(', ')], [f.upiId, now.upiId]],
          <div className="form-grid">
            {field('bankAccountName', f.bankAccountName)}
            {field('bankAccountNumber', f.bankAccountNumber, { inputMode: 'numeric' })}
            {field('bankIfsc', f.bankIfsc)}
            {field('bankName', f.bankName)}
            {field('bankBranch', f.bankBranch)}
            {field('upiId', f.upiId)}
          </div>,
        )}
        {part(
          'contact',
          f.sectionContact,
          [[f.phone, now.phone], [f.email, now.email], [f.website, now.website], [f.googleReviewUrl, now.googleReviewUrl]],
          <div className="form-grid">
            {field('phone', f.phone, { type: 'tel', inputMode: 'tel' })}
            {field('email', f.email, { type: 'email', inputMode: 'email' })}
            {field('website', f.website)}
            {field('googleReviewUrl', f.googleReviewUrl, { hint: f.googleReviewHint })}
          </div>,
        )}
      </div>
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

/** How quotations and invoices are numbered, printed, approved, chased and paid. */
export function MoneySettings() {
  return (
    <>
      <BackToSettings />
      <PageHeader title={labels.settings.moneyRules} />
      <div className="stack">
        <QuoteSettingsPanel />
        <InvoiceSettingsPanel />
        <PurchaseApprovalSetting />
        <ReminderSettingsPanel />
        <PayuSettingsPanel />
      </div>
    </>
  );
}
