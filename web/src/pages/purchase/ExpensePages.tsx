// Expenses (Zoho Books Expenses, phone-first for site petty cash): list with Unbilled / Not billable / Invoiced views,
// and one dialog to record an expense with its cost head, project, GST in the amount, paid-through account and a
// receipt photo straight from the phone camera.
import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { DataTable } from '../../components/DataTable';
import { ViewPicker } from '../../components/ViewPicker';
import { ErrorNotice, Loading, PageHeader, Panel, useConfirm } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { activeWorkspace, api } from '../../lib/api';
import { API_URL } from '../../config';
import { formatDate } from '../../lib/leads';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { costHeads, modeOptions, PurchaseTabs } from './BillPages';
import { CashPanel, useCash } from './CashPanel';
import { nowIst, num, PaidThroughField, ProjectSelect, VendorSelect } from './pickers';

const t = labels.pay;
const expenseNumber = (n: number) => `EXP-${String(n).padStart(4, '0')}`;
const statusLook: Record<string, 'default' | 'moved' | 'success'> = { unbilled: 'moved', non_billable: 'default', invoiced: 'success' };

export interface ExpenseRow {
  id: string;
  number: number;
  date: string;
  projectId: string | null;
  projectName: string | null;
  costCode: string;
  description: string;
  vendorId: string | null;
  vendorName: string | null;
  vendorGstin: string | null;
  invoiceNumber: string | null;
  amount: number;
  gstRate: number;
  itcEligible: boolean;
  reverseCharge: boolean;
  mode: string;
  paidThrough: string;
  reference: string | null;
  billable: boolean;
  hasReceipt: boolean;
  paidByName: string | null;
  status: string;
  approval: 'approved' | 'pending' | 'rejected';
  rejectReason: string | null;
  holderId: string | null;
  holderName: string | null;
}

export function ExpensesList({ projectId }: { projectId?: string }) {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const queryClient = useQueryClient();
  const view = projectId ? 'all' : (params.get('view') ?? 'all');
  const [picked, setEditing] = useState<ExpenseRow | 'new' | null>(null);
  const q = useQuery({
    queryKey: ['expenses', view, projectId ?? ''],
    queryFn: () => api<{ expenses: ExpenseRow[]; total: number; paidThrough: string[]; canApprove: boolean; approvalLimit: number | null }>(`/api/expenses?view=${view}${projectId ? `&projectId=${projectId}` : ''}`),
  });
  // A notification links straight to one expense.
  const openId = projectId ? null : params.get('open');
  const editing = picked ?? (openId ? (q.data?.expenses.find((e) => e.id === openId) ?? null) : null);
  const closeModal = () => {
    setEditing(null);
    if (openId) setParams(view === 'all' ? {} : { view }, { replace: true });
  };
  const limit = q.data?.approvalLimit;
  const table = (
    <>
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : (
          <DataTable
            id={projectId ? 'project-expenses' : 'expenses'}
            noun={(n) => `${n} ${n === 1 ? 'expense' : 'expenses'}`}
            rows={q.data?.expenses ?? []}
            rowKey={(e) => e.id}
            onRowClick={(e) => setEditing(e)}
            exportName="expenses"
            toolbar={
              <>
                {!projectId && <ViewPicker label={t.expenses} views={Object.keys(t.expenseViews).map((key) => ({ key, label: t.expenseViews[key] ?? key }))} active={view} onChange={(k) => setParams(k === 'all' ? {} : { view: k })} />}
                {q.data && <span className="muted">{t.totalShown(inr2(q.data.total))}</span>}
              </>
            }
            empty={<EmptyState header={t.noExpenses} description={t.noExpensesBody} />}
            columns={[
              { key: 'date', label: t.colDate, value: (e) => e.date, filter: 'date', render: (e) => formatDate(e.date) },
              { key: 'number', label: '#', fixed: true, value: (e) => expenseNumber(e.number), render: (e) => expenseNumber(e.number) },
              {
                key: 'what',
                label: t.spentOn,
                value: (e) => e.description,
                render: (e) => (
                  <span className="cell-stack">
                    <span className="strong">{e.description}</span>
                    <span className="muted">{[e.costCode, e.vendorName].filter(Boolean).join(' · ')}</span>
                  </span>
                ),
              },
              ...(projectId ? [] : [{ key: 'project', label: t.project, value: (e: ExpenseRow) => e.projectName, render: (e: ExpenseRow) => e.projectName ?? '—' }]),
              { key: 'through', label: t.colPaidThrough, value: (e) => e.paidThrough, render: (e) => e.paidThrough },
              { key: 'holder', label: labels.cash.colHolder, hidden: true, value: (e) => e.holderName, render: (e) => e.holderName ?? '—' },
              { key: 'by', label: t.colPaidBy, hidden: true, value: (e) => e.paidByName, render: (e) => e.paidByName ?? '—' },
              { key: 'status', label: t.colStatus, value: (e) => (e.approval === 'approved' ? t.expenseStatus[e.status] : t.expenseViews[e.approval]), render: (e) => e.approval !== 'approved' ? <Lozenge appearance={e.approval === 'pending' ? 'inprogress' : 'removed'}>{t.expenseViews[e.approval]}</Lozenge> : <Lozenge appearance={statusLook[e.status] ?? 'default'}>{t.expenseStatus[e.status]}</Lozenge> },
              { key: 'receipt', label: t.receipt, value: (e) => (e.hasReceipt ? t.yes : ''), render: (e) => (e.hasReceipt ? <a href={`${API_URL}/api/expenses/${e.id}/receipt?ws=${activeWorkspace.get() ?? ''}`} target="_blank" rel="noopener noreferrer" onClick={(ev) => ev.stopPropagation()}>{t.viewReceipt}</a> : '—') },
              { key: 'amount', label: t.colAmount, align: 'end', value: (e) => e.amount, filter: 'number', render: (e) => <span className="strong">{inr2(e.amount)}</span> },
            ]}
          />
        )}
      </div>
      {editing && <ExpenseModal key={editing === 'new' ? 'new' : editing.id} canApprove={q.data?.canApprove ?? false} expense={editing === 'new' ? null : editing} projectId={projectId} paidThrough={q.data?.paidThrough ?? ['Petty cash', 'Cash', 'Bank account']} onClose={closeModal} onDone={() => Promise.all([queryClient.invalidateQueries({ queryKey: ['cash-advances'] }), queryClient.invalidateQueries({ queryKey: ['expenses'] }), queryClient.invalidateQueries({ queryKey: ['recurring-expenses'] })])} />}
    </>
  );
  if (projectId)
    return (
      <div className="stack-sm">
        {can('purchase.create') && (
          <span>
            <Button onClick={() => setEditing('new')}>{t.newExpense}</Button>
          </span>
        )}
        {table}
      </div>
    );
  return (
    <>
      <PageHeader crumbs={[{ label: labels.purchase.module, to: '/app/purchase' }]} title={t.expenses} description={t.expensesIntro} actions={can('purchase.create') && <Button appearance="primary" onClick={() => setEditing('new')}>{t.newExpense}</Button>} />
      <PurchaseTabs active="expenses" />
      <div className="stack">
      <CashPanel paidThrough={q.data?.paidThrough ?? ['Petty cash', 'Cash', 'Bank account']} />
      {can('costs.view') && <RecurringExpenses />}
      {limit != null && <p className="muted">{limit > 0 ? labels.cash.holdNote(inr2(limit)) : labels.cash.holdAll}</p>}
      <div>{table}</div>
      </div>
    </>
  );
}

interface Recurring {
  id: string;
  every: number;
  unit: 'week' | 'month' | 'year';
  nextOn: string | null;
  status: 'active' | 'stopped' | 'expired';
  template: { description: string; amount: number; costCode: string };
}

/** The firm's repeating expenses above the list (Zoho's Recurring Expenses), each with stop and restart. */
function RecurringExpenses() {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [error, setError] = useState<Error | null>(null);
  const q = useQuery({ queryKey: ['recurring-expenses'], queryFn: () => api<{ recurring: Recurring[] }>('/api/recurring-expenses') });
  const rows = q.data?.recurring ?? [];
  if (!rows.length) return null;
  return (
    <Panel title={t.recurringTitle}>
      <ErrorNotice error={error} />
      <ul className="tool-list">
        {rows.map((r) => (
          <li key={r.id} className="tool-row">
            <span className="tool-main">
              <span className="strong">{`${r.template.description} · ${inr2(r.template.amount)}`}</span>
              <span className="muted">{[t.recurringEvery(r.every, r.unit), r.template.costCode, r.status === 'active' && r.nextOn ? t.recurringNext(formatDate(r.nextOn)) : t.recurringStopped].join(' · ')}</span>
            </span>
            {can('purchase.edit') && (
              <Button
                onClick={async () => {
                  setError(null);
                  try {
                    await api(`/api/recurring-expenses/${r.id}/action`, { method: 'POST', json: { action: r.status === 'active' ? 'stop' : 'resume' } });
                    await queryClient.invalidateQueries({ queryKey: ['recurring-expenses'] });
                  } catch (err) {
                    setError(err as Error);
                  }
                }}
              >
                {r.status === 'active' ? t.recurringStop : t.recurringResume}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ExpenseModal({ expense, projectId, canApprove = false, paidThrough, onClose, onDone }: { expense: ExpenseRow | null; projectId?: string; canApprove?: boolean; paidThrough: string[]; onClose: () => void; onDone: () => Promise<unknown> }) {
  const cash = useCash().data;
  const [reason, setReason] = useState<string | null>(null);
  const { workspace, can } = useSession();
  const [askConfirm, confirmDialog] = useConfirm();
  const e = expense;
  const [v, setV] = useState({
    date: e?.date ?? nowIst(),
    description: e?.description ?? '',
    costCode: e?.costCode ?? 'Labour',
    project: e?.projectId ? { id: e.projectId, label: e.projectName ?? '' } : null,
    amount: e ? String(e.amount) : '',
    gstRate: e ? String(Number(e.gstRate)) : '0',
    vendor: e?.vendorId ? { id: e.vendorId, label: e.vendorName ?? '' } : null,
    invoiceNumber: e?.invoiceNumber ?? '',
    mode: e?.mode ?? 'cash',
    paidThrough: e?.paidThrough ?? paidThrough.find((p) => /petty/i.test(p)) ?? paidThrough[0] ?? '',
    reference: e?.reference ?? '',
    billable: e?.billable ?? false,
    itcEligible: e?.itcEligible ?? false,
    reverseCharge: e?.reverseCharge ?? false,
    // Undefined until chosen: then a person who holds the organization's cash is taken to spend from it.
    holder: (e ? (e.holderId ?? 'firm') : undefined) as string | undefined,
    repeat: false,
    repeatEvery: '1-month',
    repeatEnds: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const gstOptions = [{ key: '0', label: t.gstNone }, ...(workspace?.gstRates ?? [5, 18, 40]).filter((g) => g > 0).map((g) => ({ key: String(g), label: `${g}%` }))];
  const holder = v.holder ?? (cash && !can('costs.view') && cash.people.some((p) => p.id === cash.me && p.balance > 0) ? cash.me : 'firm');
  const c = labels.cash;
  const holders = [
    { key: 'firm', label: c.firm },
    ...(cash ? [{ key: cash.me, label: c.me }] : []),
    ...(cash?.members ?? []).filter((m) => m.id !== cash?.me).map((m) => ({ key: m.id, label: c.person2(m.name) })),
    ...(e?.holderId && e.holderId !== cash?.me && !cash?.members.some((m) => m.id === e.holderId) ? [{ key: e.holderId, label: c.person2(e.holderName ?? '') }] : []),
  ];
  const decide = async (decision: 'approve' | 'reject') => {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/expenses/${e!.id}/approval`, { method: 'POST', json: { decision, reason } });
      await onDone();
      onClose();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };
  const locked = Boolean(e && e.status === 'invoiced');
  return (
    <ModalDialog onClose={onClose} width="medium" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{e ? `${t.editExpense} ${expenseNumber(e.number)}` : t.newExpense}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <fieldset className="fieldset form" disabled={locked}>
          <ErrorNotice error={error} />
          {e?.approval === 'rejected' && e.rejectReason && <p className="text-warning">{c.rejectedNote(e.rejectReason)}</p>}
          {e?.approval === 'pending' && <p className="muted">{c.waiting}</p>}
          {reason !== null && <TextField id="ex-reject" label={c.rejectReason} required value={reason} onChange={setReason} />}
          <TextField id="ex-what" label={t.spentOn} required value={v.description} onChange={(description) => setV({ ...v, description })} />
          <div className="form-grid form-grid-pair">
            <TextField id="ex-amt" label={t.amountIncl} required inputMode="decimal" value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
            <TextField id="ex-date" label={t.colDate} type="date" required value={v.date} onChange={(date) => setV({ ...v, date })} />
            <SelectField id="ex-head" label={t.costHead} options={costHeads.map((c) => ({ key: c, label: c }))} value={v.costCode} onChange={(costCode) => setV({ ...v, costCode: costCode ?? 'Other' })} />
            {!projectId && <ProjectSelect id="ex-project" label={t.project} value={v.project} onChange={(project) => setV({ ...v, project })} />}
            <SelectField id="ex-mode" label={t.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'cash' })} />
            <SelectField id="ex-holder" label={c.paidFrom} options={holders} value={holder} onChange={(k) => setV({ ...v, holder: k ?? 'firm' })} hint={holder !== 'firm' ? c.paidFromHint : undefined} />
            {holder === 'firm' && <PaidThroughField id="ex-through" value={v.paidThrough} onChange={(x) => setV({ ...v, paidThrough: x })} options={paidThrough} />}
            <SelectField id="ex-gst" label={t.gstIn} options={gstOptions} value={v.gstRate} onChange={(gstRate) => setV({ ...v, gstRate: gstRate ?? '0' })} />
            {can('costs.view') && <VendorSelect id="ex-vendor" label={t.vendorOptional} value={v.vendor} onChange={(x) => setV({ ...v, vendor: x ? { id: x.id, label: x.label } : null })} />}
            <TextField id="ex-inv" label={t.invoiceNo} value={v.invoiceNumber} onChange={(invoiceNumber) => setV({ ...v, invoiceNumber })} />
            <TextField id="ex-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
          </div>
          {!e && (
            <>
              <Checkbox label={t.repeatExpense} isChecked={v.repeat} onChange={(ev) => setV({ ...v, repeat: ev.currentTarget.checked })} />
              {v.repeat && (
                <>
                  <div className="form-grid form-grid-pair">
                    <SelectField id="ex-repeat" label={t.repeatEvery} options={[...t.repeatOptions]} value={v.repeatEvery} onChange={(repeatEvery) => setV({ ...v, repeatEvery: repeatEvery ?? '1-month' })} />
                    <TextField id="ex-repeat-end" label={t.repeatEnds} type="date" value={v.repeatEnds} onChange={(repeatEnds) => setV({ ...v, repeatEnds })} />
                  </div>
                  <span className="muted">{t.repeatHint}</span>
                </>
              )}
            </>
          )}
          <Checkbox label={t.billable} isChecked={v.billable} onChange={(ev) => setV({ ...v, billable: ev.currentTarget.checked })} />
          <span className="muted">{t.billableHint}</span>
          {v.gstRate !== '0' && (
            <>
              <Checkbox label={t.itcEligible} isChecked={v.itcEligible} onChange={(ev) => setV({ ...v, itcEligible: ev.currentTarget.checked })} />
              <Checkbox label={t.reverseCharge} isChecked={v.reverseCharge} onChange={(ev) => setV({ ...v, reverseCharge: ev.currentTarget.checked })} />
            </>
          )}
          <div className="field">
            <span className="field-legend">{t.receipt}</span>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" capture="environment" className="visually-hidden" aria-label={t.addReceipt} onChange={(ev) => setFile(ev.currentTarget.files?.[0] ?? null)} />
            <span className="quick-actions">
              <Button onClick={() => fileRef.current?.click()}>{e?.hasReceipt || file ? t.replaceReceipt : t.addReceipt}</Button>
              {file ? <span className="muted">{file.name}</span> : e?.hasReceipt ? <a href={`${API_URL}/api/expenses/${e.id}/receipt?ws=${activeWorkspace.get() ?? ''}`} target="_blank" rel="noopener noreferrer">{t.viewReceipt}</a> : <span className="muted">{t.receiptHint}</span>}
            </span>
          </div>
        </fieldset>
      </ModalBody>
      <ModalFooter>
        {e && can('purchase.delete') && !locked && (
          <Button
            appearance="subtle"
            onClick={async () => {
              if (!(await askConfirm({ title: `${t.deleteExpense}?`, body: labels.common.cannotUndo, action: labels.common.delete, danger: true }))) return;
              await api(`/api/expenses/${e.id}`, { method: 'DELETE' });
              await onDone();
              onClose();
            }}
          >
            {t.deleteExpense}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        {e?.approval === 'pending' && canApprove && (
          <>
            <Button isDisabled={busy || reason === ''} onClick={() => (reason === null ? setReason('') : void decide('reject'))}>{c.reject}</Button>
            {reason === null && <Button appearance="primary" isLoading={busy} onClick={() => void decide('approve')}>{c.approve}</Button>}
          </>
        )}
        {!locked && reason === null && (
          <Button
            appearance={e?.approval === 'pending' && canApprove ? 'default' : 'primary'}
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                const json = {
                  date: v.date,
                  projectId: projectId ?? v.project?.id ?? null,
                  costCode: v.costCode,
                  description: v.description,
                  vendorId: v.vendor?.id ?? null,
                  vendorName: v.vendor?.label ?? null,
                  invoiceNumber: v.invoiceNumber || null,
                  amount: num(v.amount),
                  gstRate: Number(v.gstRate),
                  itcEligible: v.gstRate !== '0' && v.itcEligible,
                  reverseCharge: v.gstRate !== '0' && v.reverseCharge,
                  mode: v.mode,
                  paidThrough: v.paidThrough,
                  holderId: holder === 'firm' ? null : holder,
                  reference: v.reference || null,
                  billable: v.billable,
                };
                const [every, unit] = v.repeatEvery.split('-');
                const repeat = v.repeat ? { every: Number(every), unit, endsOn: v.repeatEnds || null } : null;
                const id = e ? (await api<{ expense: { id: string } }>(`/api/expenses/${e.id}`, { method: 'PUT', json })).expense.id : (await api<{ expense: { id: string } }>('/api/expenses', { method: 'POST', json: { ...json, repeat } })).expense.id;
                if (file) {
                  const form = new FormData();
                  form.append('file', file);
                  await api(`/api/expenses/${id}/receipt`, { method: 'POST', body: form });
                }
                await onDone();
                onClose();
              } catch (err) {
                setError(err as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {labels.common.save}
          </Button>
        )}
      </ModalFooter>
      {confirmDialog}
    </ModalDialog>
  );
}
