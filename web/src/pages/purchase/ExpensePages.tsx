// Expenses (Zoho Books Expenses, phone-first for site petty cash): list with Unbilled / Not billable / Invoiced views,
// and one dialog to record an expense with its cost head, project, GST in the amount, paid-through account and a
// receipt photo straight from the phone camera.
import { FilePick } from '../../components/FilePick';
import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import Lozenge from '../../components/Lozenge';
import { DataTable } from '../../components/DataTable';
import { ViewPicker } from '../../components/ViewPicker';
import { ErrorNotice, Loading, Panel, useConfirm } from '../../components/common';
import { MoneyField, SelectField, TextField } from '../../components/fields';
import { useIsMobile } from '../../shell/use-is-mobile';
import { Picks } from '../../ui/Picks';
import { ChevronDownIcon, AddIcon } from '../../ui/icons';
import { activeWorkspace, api } from '../../lib/api';
import { API_URL } from '../../config';
import { formatDate } from '../../lib/leads';
import { inr2, inr0 } from '../../lib/quotations';
import { labels } from '../../labels';
import { toast } from '../../components/Toast';
import { useSession } from '../../session/SessionProvider';
import { type Carried, costHeads, modeOptions, LabourCounted, OrdersToBill } from './BillPages';
import { DayChoice, Figures, PhoneRows, PurchaseHead } from './parts';
import { CashPanel, useCash } from './CashPanel';
import { nowIst, num, PaidThroughField, ProjectSelect, VendorSelect } from './pickers';

const t = labels.pay;
const expenseNumber = (n: number) => `EXP-${String(n).padStart(4, '0')}`;
// Only what somebody still has to do, or has done, gets a tag: a cost the firm bears is the ordinary case.
function ExpenseTag({ e }: { e: ExpenseRow }) {
  if (e.approval === 'pending') return <Lozenge appearance="moved">{t.expenseViews.pending}</Lozenge>;
  if (e.approval === 'rejected') return <Lozenge appearance="removed">{t.expenseViews.rejected}</Lozenge>;
  if (e.status === 'non_billable') return null;
  return <Lozenge appearance={e.status === 'invoiced' ? 'success' : 'default'}>{t.expenseStatus[e.status]}</Lozenge>;
}

export interface ExpenseRow {
  canApprove?: boolean;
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
  const isMobile = useIsMobile();
  const view = projectId ? 'all' : (params.get('view') ?? 'all');
  const shows = projectId ? 'expenses' : (params.get('show') ?? 'expenses');
  // Create's "Expense" lands here with ?new=1, and &project= when it was pressed on a job.
  const [picked, setEditing] = useState<ExpenseRow | 'new' | null>(!projectId && params.has('new') ? 'new' : null);
  const q = useQuery({
    queryKey: ['expenses', view, projectId ?? ''],
    queryFn: () => api<{ expenses: ExpenseRow[]; total: number; paidThrough: string[]; approvalLimit: number | null }>(`/api/expenses?view=${view}${projectId ? `&projectId=${projectId}` : ''}`),
  });
  const cash = useCash().data;
  const repeating = useQuery({ queryKey: ['recurring-expenses'], enabled: !projectId && can('costs.view'), queryFn: () => api<{ recurring: Recurring[] }>('/api/recurring-expenses') }).data?.recurring ?? [];
  // A notification links straight to one expense.
  const openId = projectId ? null : params.get('open');
  const editing = picked ?? (openId ? (q.data?.expenses.find((e) => e.id === openId) ?? null) : null);
  const closeModal = () => {
    setEditing(null);
    if (openId || params.has('new')) setParams(view === 'all' ? {} : { view }, { replace: true });
  };
  const limit = q.data?.approvalLimit;
  const rows = q.data?.expenses ?? [];
  // What this person holds of the firm's cash, or is owed: the first thing someone at site wants to know.
  const mine = !can('costs.view') ? cash?.people.find((p) => p.id === cash.me) : undefined;
  // What the firm owes its own people for what they paid: the office sees it without opening another list.
  const owedToStaff = can('costs.view') && !projectId ? (cash?.people ?? []).reduce((n, p) => n + Math.max(0, -p.balance), 0) : 0;
  const sections = [...(cash && (cash.people.length || cash.canEdit) ? ['cash' as const] : []), ...(repeating.length ? ['repeating' as const] : [])];
  const picker = !projectId && (
    <ViewPicker
      label={t.expenses}
      views={[...Object.keys(t.expenseViews).map((key) => ({ key, label: t.expenseViews[key] ?? key })), ...sections.map((key) => ({ key, label: t.sub[key] }))]}
      active={shows === 'expenses' ? view : shows}
      onChange={(k) => setParams(k === 'all' ? {} : k === 'cash' || k === 'repeating' ? { show: k } : { view: k })}
    />
  );
  const total = q.data && q.data.total > 0 && <span className="muted">{t.totalShown(inr0(q.data.total))}</span>;
  const receipt = (e: ExpenseRow) => `${API_URL}/api/expenses/${e.id}/receipt?ws=${activeWorkspace.get() ?? ''}`;
  const newButton = can('purchase.create') && <Button appearance="primary" onClick={() => setEditing('new')}>{t.newExpense}</Button>;
  const empty = <EmptyState header={t.noExpenses} />;
  const table = (
    <>
      <ErrorNotice error={q.error} />
      <div className="list-panel">
        {q.isPending ? (
          <Loading />
        ) : isMobile ? (
          <>
            {(picker || total) && <div className="toolbar">{picker}{total}</div>}
            {rows.length === 0 ? (
              empty
            ) : (
              <PhoneRows
                rows={rows.map((e) => ({
                  key: e.id,
                  onClick: () => setEditing(e),
                  title: e.description,
                  meta: [formatDate(e.date), projectId ? null : e.projectName, e.holderName ?? e.paidThrough, e.hasReceipt ? t.receipt : null],
                  amount: inr0(e.amount),
                  tag: <ExpenseTag e={e} />,
                }))}
              />
            )}
          </>
        ) : (
          <DataTable
            id={projectId ? 'project-expenses' : 'expenses'}
            ownViews
            noun={(n) => `${n} ${n === 1 ? 'expense' : 'expenses'}`}
            rows={rows}
            rowKey={(e) => e.id}
            onRowClick={(e) => setEditing(e)}
            exportName="expenses"
            toolbar={<>{picker}{total}</>}
            empty={empty}
            columns={[
              { key: 'date', label: t.colDate, value: (e) => e.date, filter: 'date', render: (e) => formatDate(e.date) },
              {
                key: 'what',
                label: t.spentOn,
                fixed: true,
                value: (e) => e.description,
                render: (e) => (
                  <span className="cell-stack">
                    <span className="strong">{e.description}</span>
                    <span className="muted">{[e.costCode, e.vendorName].filter(Boolean).join(' · ')}</span>
                  </span>
                ),
              },
              ...(projectId ? [] : [{ key: 'project', label: t.project, value: (e: ExpenseRow) => e.projectName, render: (e: ExpenseRow) => e.projectName ?? '' }]),
              { key: 'through', label: t.colPaidThrough, value: (e) => e.holderName ?? e.paidThrough, render: (e) => e.holderName ?? e.paidThrough },
              { key: 'number', label: '#', hidden: true, value: (e) => expenseNumber(e.number), render: (e) => expenseNumber(e.number) },
              { key: 'by', label: t.colPaidBy, hidden: true, value: (e) => e.paidByName, render: (e) => e.paidByName ?? '' },
              { key: 'status', label: t.colStatus, value: (e) => (e.approval === 'approved' ? t.expenseStatus[e.status] : t.expenseViews[e.approval]), render: (e) => <ExpenseTag e={e} /> },
              { key: 'receipt', label: t.receipt, value: (e) => (e.hasReceipt ? t.yes : ''), render: (e) => (e.hasReceipt ? <a href={receipt(e)} target="_blank" rel="noopener noreferrer" onClick={(ev) => ev.stopPropagation()}>{t.viewReceipt}</a> : '') },
              { key: 'amount', label: t.colAmount, align: 'end', value: (e) => e.amount, filter: 'number', render: (e) => <span className="strong">{inr0(e.amount)}</span> },
            ]}
          />
        )}
      </div>
      {editing && <ExpenseModal key={editing === 'new' ? 'new' : editing.id} expense={editing === 'new' ? null : editing} projectId={projectId} paidThrough={q.data?.paidThrough ?? ['Petty cash', 'Cash', 'Bank account']} onClose={closeModal} onDone={() => Promise.all([queryClient.invalidateQueries({ queryKey: ['cash-advances'] }), queryClient.invalidateQueries({ queryKey: ['expenses'] }), queryClient.invalidateQueries({ queryKey: ['recurring-expenses'] })])} />}
    </>
  );
  if (projectId)
    return (
      <div className="stack-sm">
        {can('purchase.create') && (
          <span>
            <Button iconBefore={AddIcon} onClick={() => setEditing('new')}>{t.newExpense}</Button>
          </span>
        )}
        {table}
      </div>
    );
  return (
    <>
      <PurchaseHead
        area="expenses"
        actions={newButton}
      />
      {mine && Math.abs(mine.balance) >= 0.005 && <Figures items={[{ label: mine.balance > 0 ? labels.cash.holding : labels.cash.owedToYou, value: inr0(Math.abs(mine.balance)) }]} />}
      {owedToStaff > 0.005 && shows === 'expenses' && <Figures items={[{ label: labels.cash.reimburse, value: inr0(owedToStaff), onClick: () => setParams({ show: 'cash' }) }]} />}
      {shows !== 'expenses' && <div className="toolbar">{picker}</div>}
      {shows === 'cash' ? (
        <CashPanel paidThrough={q.data?.paidThrough ?? ['Petty cash', 'Cash', 'Bank account']} />
      ) : shows === 'repeating' ? (
        <RecurringExpenses rows={repeating} />
      ) : (
        <>
          {limit != null && <p className="muted">{limit > 0 ? labels.cash.holdNote(inr0(limit)) : labels.cash.holdAll}</p>}
          {table}
        </>
      )}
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

/** The firm's repeating expenses (Zoho's Recurring Expenses), each with stop and restart. */
function RecurringExpenses({ rows }: { rows: Recurring[] }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const [error, setError] = useState<Error | null>(null);
  return (
    <Panel>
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

/** One window for money going out. "Paid already?" decides what it becomes: an expense, or a vendor's unpaid bill. */
export function ExpenseModal({ expense, projectId, startAs = 'paid', paidThrough, onClose, onDone }: { expense: ExpenseRow | null; projectId?: string; startAs?: 'paid' | 'later'; paidThrough: string[]; onClose: () => void; onDone: () => Promise<unknown> }) {
  const cash = useCash().data;
  const [reason, setReason] = useState<string | null>(null);
  const { workspace, can } = useSession();
  const [askConfirm, confirmDialog] = useConfirm();
  const e = expense;
  const [v, setV] = useState({
    date: e?.date ?? nowIst(),
    description: e?.description ?? '',
    costCode: e?.costCode ?? '',
    project: e?.projectId ? { id: e.projectId, label: e.projectName ?? '' } : null,
    amount: e ? String(e.amount) : '',
    gstRate: e ? String(Number(e.gstRate)) : '0',
    vendor: e?.vendorId || e?.vendorName ? { id: e.vendorId ?? '', label: e.vendorName ?? '' } : null,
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [how, setHow] = useState(startAs);
  const later = how === 'later' && !e;
  const [vendorFacts, setVendorFacts] = useState<{ gstin: string | null; state: string | null }>({ gstin: null, state: null });
  const [terms, setTerms] = useState('15');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const gstOptions = [{ key: '0', label: t.gstNone }, ...(workspace?.gstRates ?? [5, 18, 40]).filter((g) => g > 0).map((g) => ({ key: String(g), label: `${g}%` }))];
  const holder = v.holder ?? (cash && !can('costs.view') ? cash.me : 'firm');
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
  // Opened from a job or a vendor: they are already answered.
  const forProject = e ? null : params.get('project');
  const forVendor = e ? null : params.get('vendor');
  useEffect(() => {
    if (forProject) void api<{ project: { id: string; name: string } }>(`/api/projects/${forProject}`).then((r) => setV((cur) => ({ ...cur, project: { id: r.project.id, label: r.project.name } })));
    if (forVendor)
      void api<{ vendor: { id: string; name: string; company: string | null; gstin: string | null; state: string | null } }>(`/api/vendors/${forVendor}`).then((r) => {
        setV((cur) => ({ ...cur, vendor: { id: r.vendor.id, label: r.vendor.company ?? r.vendor.name } }));
        setVendorFacts({ gstin: r.vendor.gstin, state: r.vendor.state });
      });
  }, [forProject, forVendor]);
  // Items line by line and TDS live on the full bill, which takes what has been typed here.
  const fullBill = () => {
    const state: Carried = { vendor: v.vendor?.id ? v.vendor : null, vendorName: v.vendor?.label, project: v.project, amount: v.amount, description: v.description, file };
    onClose();
    navigate('/app/purchase/bills/new', { state: { bill: state } });
  };
  const saveBill = async () => {
    const who = v.vendor?.label.trim();
    if (!who) return setError(new Error(t.needVendor));
    if (!(num(v.amount) > 0) || !v.description.trim()) return setError(new Error(t.needAmountAndWhat));
    if (!v.invoiceNumber.trim()) return setError(new Error(t.needBillNo));
    setBusy(true);
    setError(null);
    try {
      const gstRate = num(v.gstRate);
      const res = await api<{ bill: { id: string } }>('/api/purchase-bills', {
        method: 'POST',
        json: {
          vendorId: v.vendor?.id || null,
          vendorName: who,
          vendorGstin: vendorFacts.gstin,
          vendorState: vendorFacts.state,
          projectId: projectId ?? v.project?.id ?? null,
          vendorBillNumber: v.invoiceNumber || null,
          billDate: v.date,
          paymentTermsDays: Number(terms),
          costCode: v.costCode || null,
          // The amount typed is what is owed, so the rate is that amount before whatever GST is in it.
          items: [{ description: v.description.trim(), unit: 'nos', quantity: 1, rate: Math.round((num(v.amount) / (1 + gstRate / 100)) * 100) / 100, discountPercent: 0, gstRate, itcEligible: v.itcEligible || gstRate > 0, costCode: v.costCode || null }],
        },
      });
      if (file) {
        const form = new FormData();
        form.append('file', file);
        await api(`/api/purchase-bills/${res.bill.id}/attachment`, { method: 'POST', body: form }).catch((err: Error) => toast(err.message, { kind: 'warning' }));
      }
      await queryClient.invalidateQueries({ queryKey: ['purchase-bills'] });
      toast(t.billSaved(who));
      onClose();
      navigate(`/app/purchase/bills/${res.bill.id}`);
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="medium" shouldScrollInViewport>
      <ModalHeader>
        <ModalTitle>{e ? `${t.editExpense} ${expenseNumber(e.number)}` : later ? t.newBillShort : t.newExpense}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <fieldset className="fieldset form" disabled={locked}>
          <ErrorNotice error={error} />
          {e?.approval === 'rejected' && e.rejectReason && <p className="text-warning">{c.rejectedNote(e.rejectReason)}</p>}
          {e?.approval === 'pending' && <p className="muted">{c.waiting}</p>}
          {reason !== null && <TextField id="ex-reject" label={c.rejectReason} required value={reason} onChange={setReason} />}
          {!e && can('costs.view') && (
            <div className="field">
              <span className="field-legend">{t.how.label}</span>
              <Picks label={t.how.label} options={[{ key: 'paid', label: t.how.paid }, { key: 'later', label: t.how.later }]} value={how} onChange={(k) => setHow(k as 'paid' | 'later')} />
            </div>
          )}
          {later && v.vendor?.id && <OrdersToBill vendorId={v.vendor.id} carry={{ billDate: v.date, file }} />}
          {!e && v.vendor?.id && (projectId ?? v.project?.id) && <LabourCounted vendorId={v.vendor.id} projectId={(projectId ?? v.project?.id)!} who={v.vendor.label} />}
          <div className="form-grid form-grid-pair">
            <MoneyField id="ex-amt" label={later ? t.amountOwed : t.amountIncl} required value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
            <TextField id="ex-what" label={t.spentOn} required value={v.description} onChange={(description) => setV({ ...v, description })} />
          </div>
          <div className="form-grid form-grid-pair">
            {!projectId && <ProjectSelect id="ex-project" label={t.project} value={v.project} onChange={(project) => setV({ ...v, project })} />}
            {can('costs.view') && (
              <VendorSelect
                id="ex-vendor"
                label={later ? t.owedTo : t.paidTo}
                value={v.vendor}
                onName={(name) => {
                  setV({ ...v, vendor: { id: '', label: name }, gstRate: '0' });
                  setVendorFacts({ gstin: null, state: null });
                }}
                onChange={(x) => {
                  // GST is assumed only for a vendor who has a GSTIN.
                  setV({ ...v, vendor: x ? { id: x.id, label: x.company ?? x.name } : null, gstRate: later && x?.gstin ? '18' : '0' });
                  setVendorFacts({ gstin: x?.gstin ?? null, state: x?.state ?? null });
                }}
              />
            )}
            {!later && holders.length > 1 && <SelectField id="ex-holder" label={c.paidFrom} options={holders} value={holder} onChange={(k) => setV({ ...v, holder: k ?? 'firm' })} />}
            {/* Whose account it leaves is said here, not found out from the list afterwards. */}
            {!later && holder === 'firm' && <PaidThroughField id="ex-through" value={v.paidThrough} onChange={(x) => setV({ ...v, paidThrough: x })} options={paidThrough} hint={null} />}
          </div>
          {later && <TextField id="ex-inv" label={t.vendorBillNo} required value={v.invoiceNumber} onChange={(invoiceNumber) => setV({ ...v, invoiceNumber })} />}
          <DayChoice id="ex-date" label={later ? t.billDate : t.colDate} value={v.date} onChange={(date) => setV({ ...v, date })} />
          <div className="field">
            <span className="field-legend">{t.photoSlip}</span>
            {e?.hasReceipt && !file && <a href={`${API_URL}/api/expenses/${e.id}/receipt?ws=${activeWorkspace.get() ?? ''}`} target="_blank" rel="noopener noreferrer">{t.viewReceipt}</a>}
            <FilePick id="ex-receipt" accept="image/*,application/pdf" files={file ? [file] : []} onFiles={(f) => setFile(f[0] ?? null)} />
          </div>
          <div className="folds">
            <details className="fold">
              <summary>
                <span className="fold-title">{t.moreDetails}</span>
                <ChevronDownIcon label="" size="small" color="currentColor" />
              </summary>
              <div className="form">
                <div className="form-grid form-grid-pair">
                  <SelectField id="ex-head" label={t.costHead} placeholder={t.costHead} clearable options={costHeads.map((h) => ({ key: h, label: h }))} value={v.costCode || null} onChange={(costCode) => setV({ ...v, costCode: costCode ?? '' })} />
                  {!later && <TextField id="ex-inv" label={t.vendorBillNo} value={v.invoiceNumber} onChange={(invoiceNumber) => setV({ ...v, invoiceNumber })} />}
                  <SelectField id="ex-gst" label={t.gstIn} options={gstOptions} value={v.gstRate} onChange={(gstRate) => setV({ ...v, gstRate: gstRate ?? '0' })} />
                  {later && <SelectField id="ex-terms" label={t.terms} options={t.termOptions.filter((o) => o.key !== 'custom')} value={terms} onChange={(x) => setTerms(x ?? '15')} />}
                  {!later && <SelectField id="ex-mode" label={t.mode} options={modeOptions} value={v.mode} onChange={(mode) => setV({ ...v, mode: mode ?? 'cash' })} />}
                  {!later && <TextField id="ex-ref" label={t.reference} value={v.reference} onChange={(reference) => setV({ ...v, reference })} />}
                </div>
                {!later && <Checkbox label={t.billable} isChecked={v.billable} onChange={(ev) => setV({ ...v, billable: ev.currentTarget.checked })} />}
                {!later && v.gstRate !== '0' && (
                  <>
                    <Checkbox label={t.itcEligible} isChecked={v.itcEligible} onChange={(ev) => setV({ ...v, itcEligible: ev.currentTarget.checked })} />
                    <Checkbox label={t.reverseCharge} isChecked={v.reverseCharge} onChange={(ev) => setV({ ...v, reverseCharge: ev.currentTarget.checked })} />
                  </>
                )}
                {!later && !e && (
                  <>
                    <Checkbox label={t.repeatExpense} isChecked={v.repeat} onChange={(ev) => setV({ ...v, repeat: ev.currentTarget.checked })} />
                    {v.repeat && (
                      <div className="form-grid form-grid-pair">
                        <SelectField id="ex-repeat" label={t.repeatEvery} options={[...t.repeatOptions]} value={v.repeatEvery} onChange={(repeatEvery) => setV({ ...v, repeatEvery: repeatEvery ?? '1-month' })} />
                        <TextField id="ex-repeat-end" label={t.repeatEnds} type="date" value={v.repeatEnds} onChange={(repeatEnds) => setV({ ...v, repeatEnds })} />
                      </div>
                    )}
                  </>
                )}
                {later && <Button onClick={fullBill}>{t.linesAndTds}</Button>}
              </div>
            </details>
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
        {e?.approval === 'pending' && e.canApprove && (
          <>
            <Button isDisabled={busy || reason === ''} onClick={() => (reason === null ? setReason('') : void decide('reject'))}>{c.reject}</Button>
            {reason === null && <Button appearance="primary" isLoading={busy} onClick={() => void decide('approve')}>{c.approve}</Button>}
          </>
        )}
        {!locked && reason === null && (
          <Button
            appearance={e?.approval === 'pending' && e.canApprove ? 'default' : 'primary'}
            isLoading={busy}
            onClick={async () => {
              if (later) return saveBill();
              setBusy(true);
              setError(null);
              try {
                const json = {
                  date: v.date,
                  projectId: projectId ?? v.project?.id ?? null,
                  costCode: v.costCode || 'Other',
                  description: v.description,
                  vendorId: v.vendor?.id || null,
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
                if (!e) toast(t.expenseSaved);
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
