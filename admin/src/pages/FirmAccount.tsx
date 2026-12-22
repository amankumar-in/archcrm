import Button from '@atlaskit/button/new';
import Lozenge from '@atlaskit/lozenge';
import Select from '@atlaskit/select';
import TextArea from '@atlaskit/textarea';
import Textfield from '@atlaskit/textfield';
import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ApiError, formatDateTime } from '../api';

const plans = [
  { value: 'trial', label: 'Trial' },
  { value: 'standard', label: 'Standard' },
  { value: 'professional', label: 'Professional' },
  { value: 'premium', label: 'Premium' },
];
const featureNames: Record<string, string> = {
  customFields: 'Custom fields',
  automations: 'Automations',
  teams: 'Teams',
  formBuilder: 'Form builder',
  siteChecklists: 'Site checklists',
  clientPortal: 'Client portal',
  purchase: 'Purchase and bills',
  eInvoice: 'E-invoicing (IRN)',
};

export interface FirmAccountData {
  firm: { id: string; plan: string; seats: number | null; trialEndsAt: string | null; suspendedAt: string | null; suspendReason: string | null; features: Record<string, boolean>; billingStatus?: string; billingCycle?: string | null; currentPeriodEnd?: string | null };
  features: Record<string, boolean>;
}

interface AuditRow { id: string; action: string; adminEmail: string; detail: Record<string, unknown>; createdAt: string }
const endings: Record<string, string> = { exit: 'by Exit', time: 'time was up', admin_logout: 'admin logged out', replaced: 'another one was started' };
/** Support logins in words; other changes as they were sent. */
function Change({ row }: { row: AuditRow }) {
  if (!row.action.startsWith('support.')) return <><td>{row.action}</td><td><code>{JSON.stringify(row.detail)}</code></td></>;
  const d = row.detail as { member?: { name: string; email: string }; reason?: string; how?: string; minutes?: number };
  const who = d.member ? `${d.member.name} (${d.member.email})` : 'a former user';
  if (row.action === 'support.started') return <><td>Logged in as {who}</td><td>{d.reason}</td></>;
  return <><td>Stopped being logged in as {who}</td><td>After {d.minutes} min, {endings[d.how ?? ''] ?? d.how}</td></>;
}

/** The firm's ArchCRM account: plan, seats, trial, feature switches, pause and restore, and the change log. */
export function FirmAccount({ data }: { data: FirmAccountData }) {
  const queryClient = useQueryClient();
  const f = data.firm;
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const audit = useQuery({ queryKey: ['audit', f.id], queryFn: () => api<{ audit: AuditRow[] }>(`/api/platform/audit?workspaceId=${f.id}`) });
  const run = async (path: string, json?: unknown, method = 'POST') => {
    setError(null);
    try {
      await api(path, { method, json });
      await queryClient.invalidateQueries({ queryKey: ['firm', f.id] });
      await queryClient.invalidateQueries({ queryKey: ['audit', f.id] });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save.');
    }
  };
  const patch = (json: unknown) => run(`/api/platform/firms/${f.id}`, json, 'PATCH');
  return (
    <section className="stack">
      <h2 className="section-title">ArchCRM account</h2>
      {error && <p className="error-text">{error}</p>}
      <dl className="details">
        <dt>Status</dt>
        <dd>{f.suspendedAt ? <Lozenge appearance="removed">Paused</Lozenge> : <Lozenge appearance="success">Active</Lozenge>}{f.suspendReason ? ` ${f.suspendReason}` : ''}</dd>
        <dt>Billing</dt>
        <dd>{f.billingStatus ?? 'trialing'}{f.billingCycle ? `, ${f.billingCycle}` : ''}{f.currentPeriodEnd ? `, renews ${formatDateTime(f.currentPeriodEnd)}` : ''}</dd>
        <dt>Plan</dt>
        <dd className="inline-control">
          <Select aria-label="Plan" options={plans} value={plans.find((p) => p.value === f.plan) ?? null} onChange={(o) => o && void patch({ plan: o.value })} />
        </dd>
        <dt>Seats</dt>
        <dd className="inline-control">
          <Textfield aria-label="Seats" type="number" min={1} defaultValue={f.seats ?? ''} placeholder="Plan default" onBlur={(e) => void patch({ seats: e.currentTarget.value ? Number(e.currentTarget.value) : null })} />
        </dd>
        <dt>Trial ends</dt>
        <dd className="inline-control">
          <Textfield aria-label="Trial ends" type="date" defaultValue={f.trialEndsAt ? f.trialEndsAt.slice(0, 10) : ''} onBlur={(e) => void patch({ trialEndsAt: e.currentTarget.value ? new Date(`${e.currentTarget.value}T23:59:59+05:30`).toISOString() : null })} />
        </dd>
      </dl>
      <h3 className="section-title">Features</h3>
      <ul className="toggle-list">
        {Object.keys(featureNames).map((k) => (
          <li key={k}>
            <Toggle id={`feat-${k}`} label={featureNames[k]} isChecked={Boolean(data.features[k])} onChange={() => void patch({ features: { [k]: !data.features[k] } })} />
            <label htmlFor={`feat-${k}`}>{featureNames[k]}</label>
            {f.features[k] !== undefined && (
              <Button appearance="subtle" spacing="compact" onClick={() => void patch({ features: { [k]: null } })}>
                Use plan default
              </Button>
            )}
          </li>
        ))}
      </ul>
      <h3 className="section-title">{f.suspendedAt ? 'Restore the firm' : 'Pause the firm'}</h3>
      {f.suspendedAt ? (
        <div>
          <Button appearance="primary" onClick={() => void run(`/api/platform/firms/${f.id}/reinstate`)}>Restore access</Button>
        </div>
      ) : (
        <div className="stack">
          <p className="muted">Members can't open the firm while it is paused. Their data stays as it is.</p>
          <TextArea aria-label="Reason" placeholder="Why it is paused (shown in the log)" value={reason} onChange={(e) => setReason(e.currentTarget.value)} />
          <div>
            <Button appearance="danger" isDisabled={reason.trim().length < 3} onClick={() => void run(`/api/platform/firms/${f.id}/suspend`, { reason })}>Pause access</Button>
          </div>
        </div>
      )}
      <h3 className="section-title">Change log</h3>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>Details</th></tr></thead>
          <tbody>
            {(audit.data?.audit ?? []).map((a) => (
              <tr key={a.id}><td className="nowrap">{formatDateTime(a.createdAt)}</td><td>{a.adminEmail}</td><Change row={a} /></tr>
            ))}
            {audit.data?.audit.length === 0 && <tr><td colSpan={4} className="muted">No changes yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
