import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorNotice, Loading, PageHeader, useConfirm } from '../../components/common';
import { CreatePanel } from '../../components/CreatePanel';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import Lozenge from '../../components/Lozenge';
import { toast } from '../../components/Toast';
import { labels } from '../../labels';
import { api, ApiError } from '../../lib/api';
import { useBranches, type Branch } from '../../lib/branches';
import { useSession } from '../../session/SessionProvider';
import { useFirmTypes } from '../auth/fields';
import { BackToSettings } from './SettingsHome';

const t = labels.branches;
const f = labels.firm;

function BranchPanel({ branch, onClose }: { branch: Branch | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { workspace } = useSession();
  const [confirm, confirmUi] = useConfirm();
  const states = (useFirmTypes().data?.states ?? []).map((s) => ({ key: s.key, label: s.label }));
  const [v, setV] = useState({ name: branch?.name ?? '', code: branch?.code ?? '', addressLine: branch?.addressLine ?? '', city: branch?.city ?? '', state: branch?.state ?? '', pincode: branch?.pincode ?? '', phone: branch?.phone ?? '', email: branch?.email ?? '', gstin: branch?.gstin ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const main = branch?.isPrimary;
  const send = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    setErrors({});
    try {
      await work();
      await queryClient.invalidateQueries();
      toast(done, { kind: 'success' });
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      else setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const set = (key: keyof typeof v) => (x: string | null) => {
    setV((cur) => ({ ...cur, [key]: x ?? '' }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };
  const field = (key: keyof typeof v, label: string, extra: Partial<React.ComponentProps<typeof TextField>> = {}) => (
    <TextField id={`br-${key}`} label={label} value={v[key]} onChange={(x) => set(key)(x)} error={errors[key]} {...extra} />
  );
  const elsewhere = v.state && workspace?.state && v.state !== workspace.state;
  return (
    <CreatePanel title={branch ? branch.name : t.add} onClose={onClose}>
      {() => (
        <form
          className="stack create-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void send(() => api(branch ? `/api/branches/${branch.id}` : '/api/branches', { method: branch ? 'PATCH' : 'POST', json: main ? { name: v.name } : v }), t.saved(v.name));
          }}
        >
          <ErrorNotice error={error} />
          {field('name', t.name, { required: true, hint: main ? t.mainHint : t.nameHint })}
          {!main && (
            <>
              {field('code', t.code, { required: true, hint: t.codeHint((v.code || 'BLR').toUpperCase()) })}
              <TextAreaField id="br-address" label={f.address} value={v.addressLine} onChange={set('addressLine')} error={errors.addressLine} rows={2} />
              {field('city', labels.auth.city)}
              <SelectField id="br-state" label={f.state} required options={states} value={v.state || null} onChange={set('state')} error={errors.state} />
              {field('pincode', f.pincode, { inputMode: 'numeric' })}
              {field('gstin', f.gstin, { hint: elsewhere ? t.gstinOther : t.gstinSame })}
              {field('phone', f.phone, { type: 'tel', inputMode: 'tel' })}
              {field('email', f.email, { type: 'email', inputMode: 'email' })}
            </>
          )}
          {branch && !main && (
            <div className="quick-actions">
              {branch.closedAt ? (
                <Button onClick={() => void send(() => api(`/api/branches/${branch.id}`, { method: 'PATCH', json: { closed: false } }), t.reopened(branch.name))}>{t.reopen}</Button>
              ) : (
                <Button
                  onClick={async () => {
                    if (await confirm({ title: t.closeTitle(branch.name), body: t.closeBody, action: t.close })) void send(() => api(`/api/branches/${branch.id}`, { method: 'PATCH', json: { closed: true } }), t.closedDone(branch.name));
                  }}
                >
                  {t.close}
                </Button>
              )}
              <Button
                appearance="subtle"
                onClick={async () => {
                  if (await confirm({ title: t.removeTitle(branch.name), body: t.removeBody, action: labels.common.delete, danger: true })) void send(() => api(`/api/branches/${branch.id}`, { method: 'DELETE' }), t.removed(branch.name));
                }}
              >
                {labels.common.delete}
              </Button>
            </div>
          )}
          <div className="form-actions create-panel-foot">
            <Button type="submit" appearance="primary" isLoading={busy}>{labels.common.save}</Button>
            <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
          </div>
          {confirmUi}
        </form>
      )}
    </CreatePanel>
  );
}

/** Settings > Branches (Zoho Books' Locations): each office with its own address, GSTIN and invoice numbers. */
export function BranchesSettings() {
  const { can, workspace } = useSession();
  const { branches, loading, error } = useBranches();
  const [open, setOpen] = useState<Branch | 'new' | null>(null);
  const manage = can('settings.workspace');
  const states = useFirmTypes().data?.states ?? [];
  const place = (b: Branch) => [b.addressLine, b.city, states.find((s) => s.key === b.state)?.label, b.pincode].filter(Boolean).join(', ');
  return (
    <>
      <BackToSettings />
      <PageHeader title={t.title} description={t.intro} actions={manage && <Button appearance="primary" onClick={() => setOpen('new')}>{t.add}</Button>} />
      <ErrorNotice error={error} />
      {loading ? (
        <Loading />
      ) : !branches.length ? (
        <SectionMessage title={t.emptyTitle}>
          <p>{t.empty}</p>
        </SectionMessage>
      ) : (
        <ul className="people-cards">
          {branches.map((b) => {
            const body = (
              <>
                <span className="person-opt-text">
                  <span className="person-opt-name">{b.name}</span>
                  <span className="person-opt-sub">{place(b) || t.noAddress}</span>
                  <span className="person-opt-sub">{[b.printsGstin ? `GSTIN ${b.printsGstin}` : t.noGstin, t.numbers(b.isPrimary ? null : b.code), labels.people.people(b.people)].join(' · ')}</span>
                </span>
                {b.closedAt ? <Lozenge appearance="default">{t.isClosed}</Lozenge> : !b.printsGstin && workspace?.gstin ? <Lozenge appearance="moved">{t.needsGstin}</Lozenge> : null}
              </>
            );
            return <li key={b.id}>{manage ? <button type="button" className="people-card" onClick={() => setOpen(b)}>{body}</button> : <span className="people-card">{body}</span>}</li>;
          })}
        </ul>
      )}
      {open && <BranchPanel key={open === 'new' ? 'new' : open.id} branch={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
    </>
  );
}
