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
import { ErrorNotice, Loading, PageHeader, useConfirm } from '../../components/common';
import { SelectField, TextField } from '../../components/fields';
import { activeWorkspace, api } from '../../lib/api';
import { API_URL } from '../../config';
import { formatDate } from '../../lib/leads';
import { inr2 } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { costHeads, modeOptions, PurchaseTabs } from './BillPages';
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
}

export function ExpensesList({ projectId }: { projectId?: string }) {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const queryClient = useQueryClient();
  const view = projectId ? 'all' : (params.get('view') ?? 'all');
  const [editing, setEditing] = useState<ExpenseRow | 'new' | null>(null);
  const q = useQuery({
    queryKey: ['expenses', view, projectId ?? ''],
    queryFn: () => api<{ expenses: ExpenseRow[]; total: number; paidThrough: string[] }>(`/api/expenses?view=${view}${projectId ? `&projectId=${projectId}` : ''}`),
  });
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
            toolbar={q.data ? <span className="muted">{t.totalShown(inr2(q.data.total))}</span> : undefined}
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
              { key: 'by', label: t.colPaidBy, hidden: true, value: (e) => e.paidByName, render: (e) => e.paidByName ?? '—' },
              { key: 'status', label: t.colStatus, value: (e) => t.expenseStatus[e.status], render: (e) => <Lozenge appearance={statusLook[e.status] ?? 'default'}>{t.expenseStatus[e.status]}</Lozenge> },
              { key: 'receipt', label: t.receipt, value: (e) => (e.hasReceipt ? t.yes : ''), render: (e) => (e.hasReceipt ? <a href={`${API_URL}/api/expenses/${e.id}/receipt?ws=${activeWorkspace.get() ?? ''}`} target="_blank" rel="noopener noreferrer" onClick={(ev) => ev.stopPropagation()}>{t.viewReceipt}</a> : '—') },
              { key: 'amount', label: t.colAmount, align: 'end', value: (e) => e.amount, filter: 'number', render: (e) => <span className="strong">{inr2(e.amount)}</span> },
            ]}
          />
        )}
      </div>
      {editing && <ExpenseModal expense={editing === 'new' ? null : editing} projectId={projectId} paidThrough={q.data?.paidThrough ?? ['Petty cash', 'Cash', 'Bank account']} onClose={() => setEditing(null)} onDone={() => queryClient.invalidateQueries({ queryKey: ['expenses'] })} />}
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
      <PageHeader crumbs={[{ label: labels.sections.money }, { label: labels.purchase.title, to: '/app/purchase' }]} title={t.expenses} description={t.expensesIntro} actions={can('purchase.create') && <Button appearance="primary" onClick={() => setEditing('new')}>{t.newExpense}</Button>} />
      <PurchaseTabs active="expenses" />
      <div className="stage-tabs quote-tabs" role="tablist" aria-label={t.expenses}>
        {Object.keys(t.expenseViews).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={view === k} className={`stage-tab${view === k ? ' is-active' : ''}`} onClick={() => setParams(k === 'all' ? {} : { view: k })}>
            {t.expenseViews[k]}
          </button>
        ))}
      </div>
      {table}
    </>
  );
}

export function ExpenseModal({ expense, projectId, paidThrough, onClose, onDone }: { expense: ExpenseRow | null; projectId?: string; paidThrough: string[]; onClose: () => void; onDone: () => Promise<unknown> }) {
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
  });
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const gstOptions = [{ key: '0', label: t.gstNone }, ...(workspace?.gstRates ?? [5, 18, 40]).filter((g) => g > 0).map((g) => ({ key: String(g), label: `${g}%` }))];
  const locked = Boolean(e && e.status === 'invoiced');
  return (
    <ModalDialog onClose={onClose} width="medium" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{e ? `${t.editExpense} ${expenseNumber(e.number)}` : t.newExpense}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <fieldset className="fieldset form" disabled={locked}>
          <ErrorNotice error={error} />
          <TextField id="ex-what" label={t.spentOn} required value={v.description} onChange={(description) => setV({ ...v, description })} />
          <div className="form-grid form-grid-pair">
            <TextField id="ex-amt" label={t.amountIncl} required inputMode="decimal" value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
            <TextField id="ex-date" label={t.colDate} type="date" required value={v.date} onChange={(date) => setV({ ...v, date })} />
            <SelectField id="ex-head" label={t.costHead} options={costHeads.map((c) => ({ key: c, label: c }))} value={v.costCode} onChange={(costCode) => setV({ ...v, costCode: costCode ?? 'Other' })} />
            {!projectId && <ProjectSelect id="ex-project" label={t.project} value={v.project} onChange={(project) => setV({ ...v, project })} />}
            <SelectField id="ex-mode" label={t.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'cash' })} />
            <PaidThroughField id="ex-through" value={v.paidThrough} onChange={(x) => setV({ ...v, paidThrough: x })} options={paidThrough} />
            <SelectField id="ex-gst" label={t.gstIn} options={gstOptions} value={v.gstRate} onChange={(gstRate) => setV({ ...v, gstRate: gstRate ?? '0' })} />
            {can('costs.view') && <VendorSelect id="ex-vendor" label={t.vendorOptional} value={v.vendor} onChange={(x) => setV({ ...v, vendor: x ? { id: x.id, label: x.label } : null })} />}
            <TextField id="ex-inv" label={t.invoiceNo} value={v.invoiceNumber} onChange={(invoiceNumber) => setV({ ...v, invoiceNumber })} />
            <TextField id="ex-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />
          </div>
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
        {!locked && (
          <Button
            appearance="primary"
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
                  reference: v.reference || null,
                  billable: v.billable,
                };
                const id = e ? (await api<{ expense: { id: string } }>(`/api/expenses/${e.id}`, { method: 'PUT', json })).expense.id : (await api<{ expense: { id: string } }>('/api/expenses', { method: 'POST', json })).expense.id;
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
