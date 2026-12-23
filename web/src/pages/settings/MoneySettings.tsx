// Settings > Quotations and invoices: read first, one card for each thing a person decides; Edit opens one at a time.
import { Checkbox } from '@atlaskit/checkbox';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useState, type ReactNode } from 'react';
import { PageHeader, useConfirm } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { toast } from '../../components/Toast';
import { useAskUnsaved } from '../../components/Unsaved';
import { API_URL } from '../../config';
import { api } from '../../lib/api';
import type { Workspace } from '../../lib/types';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import Button from '../../ui/Button';
import { num } from '../purchase/pickers';
import { Part } from './Part';
import { BackToSettings } from './SettingsHome';

const t = labels.moneyPage;
const q = labels.quoteX;
const p = labels.pay;
const inv = labels.invoices;

const text = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));

const fromWorkspace = (w: Workspace | null | undefined) => ({
  quotePrefix: w?.quotePrefix ?? 'Q',
  quoteNextNumber: w?.quoteNextNumber ? String(w.quoteNextNumber) : '',
  quoteValidityDays: String(w?.quoteValidityDays ?? 30),
  quoteClientAccept: w?.quoteClientAccept ?? true,
  quoteEditAccepted: w?.quoteEditAccepted ?? false,
  quoteAutoInvoice: w?.quoteAutoInvoice ?? 'none',
  quoteHideZero: w?.quoteHideZero ?? false,
  quoteTemplate: w?.quoteTemplate ?? 'standard',
  quoteAccent: w?.quoteAccent ?? 'blue',
  quoteApprovalLimit: text(w?.quoteApprovalLimit),
  quoteMaxDiscount: text(w?.quoteMaxDiscount),
  defaultQuoteNotes: w?.defaultQuoteNotes ?? '',
  defaultQuoteTerms: w?.defaultQuoteTerms ?? '',
  invoiceApprovalLimit: text(w?.invoiceApprovalLimit),
  invoiceTemplate: w?.invoiceTemplate ?? 'standard',
  poApprovalLimit: text(w?.poApprovalLimit),
  expenseApprovalLimit: text(w?.expenseApprovalLimit),
  reminderDays: [...(w?.reminderDays ?? [])].sort((a, b) => a - b),
});
type Draft = ReturnType<typeof fromWorkspace>;
type Key = keyof Draft;

/** The whole set the server takes for quotations; a card changes only its own part of what is saved. */
const quoteBody = (v: Draft) => {
  const n = (s: string) => (s.trim() ? Number(s.replace(/,/g, '')) : null);
  return {
    quotePrefix: v.quotePrefix,
    quoteNextNumber: n(v.quoteNextNumber),
    quoteValidityDays: n(v.quoteValidityDays) ?? 30,
    quoteClientAccept: v.quoteClientAccept,
    quoteEditAccepted: v.quoteEditAccepted,
    quoteAutoInvoice: v.quoteAutoInvoice,
    quoteHideZero: v.quoteHideZero,
    quoteTemplate: v.quoteTemplate,
    quoteAccent: v.quoteAccent,
    quoteApprovalLimit: n(v.quoteApprovalLimit),
    quoteMaxDiscount: n(v.quoteMaxDiscount),
    defaultQuoteNotes: v.defaultQuoteNotes.trim() || null,
    defaultQuoteTerms: v.defaultQuoteTerms.trim() || null,
  };
};
const whole = (s: string) => (s.trim() ? Math.round(num(s)) : null);
const putQuote = (v: Draft) => api('/api/quote-settings', { method: 'PUT', quiet: true, json: quoteBody(v) });
const putInvoice = (v: Draft) => api('/api/invoice-settings', { method: 'PUT', quiet: true, json: { invoiceApprovalLimit: whole(v.invoiceApprovalLimit), invoiceTemplate: v.invoiceTemplate } });

type CardKey = 'numbering' | 'look' | 'accept' | 'approvals' | 'spending' | 'notes' | 'reminders';
const cards: Record<CardKey, { keys: Key[]; save: (v: Draft) => Promise<unknown> }> = {
  numbering: { keys: ['quotePrefix', 'quoteNextNumber', 'quoteValidityDays'], save: putQuote },
  look: {
    keys: ['quoteTemplate', 'quoteAccent', 'quoteHideZero', 'invoiceTemplate'],
    save: async (v) => {
      await putQuote(v);
      await putInvoice(v);
    },
  },
  accept: { keys: ['quoteClientAccept', 'quoteEditAccepted', 'quoteAutoInvoice'], save: putQuote },
  approvals: {
    keys: ['quoteApprovalLimit', 'quoteMaxDiscount', 'invoiceApprovalLimit'],
    save: async (v) => {
      await putQuote(v);
      await putInvoice(v);
    },
  },
  spending: {
    keys: ['poApprovalLimit', 'expenseApprovalLimit'],
    save: (v) => api('/api/purchase-settings', { method: 'PUT', quiet: true, json: { poApprovalLimit: whole(v.poApprovalLimit), expenseApprovalLimit: whole(v.expenseApprovalLimit) } }),
  },
  notes: { keys: ['defaultQuoteNotes', 'defaultQuoteTerms'], save: putQuote },
  reminders: { keys: ['reminderDays'], save: (v) => api('/api/workspace', { method: 'PATCH', quiet: true, json: { reminderDays: v.reminderDays } }) },
};

/** What the app makes when a quotation is accepted, in each case (afterAccepted on the server). */
function onAcceptance(mode: string): Array<[string, string]> {
  if (mode === 'none')
    return [
      [t.advance, t.advanceOnClient],
      [t.noAdvance, t.nothing],
      [t.received, t.nothing],
      [t.again, t.noNew],
    ];
  return [
    [t.partAdvance, mode === 'issue' ? t.advanceIssued : t.advanceOnClient],
    [t.noOrAllAdvance, mode === 'issue' ? t.fullIssued : t.fullDraft],
    [t.received, mode === 'issue' ? t.fullIssued : t.fullDraft],
    [t.again, t.noNew],
  ];
}

const options = (of: Record<string, string>) => Object.entries(of).map(([key, label]) => ({ key, label }));

export function MoneySettings() {
  const { workspace, role, refresh } = useSession();
  const owner = role?.key === 'owner';
  const saved = fromWorkspace(workspace);
  const [open, setOpen] = useState<CardKey | 'payu' | null>(null);
  const [draft, setDraft] = useState<Draft>(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const ask = useAskUnsaved();

  const start = async (card: CardKey | 'payu') => {
    if (!(await ask())) return;
    setDraft(saved);
    setError(null);
    setOpen(card);
  };
  const close = () => setOpen(null);
  const set = <K extends Key>(key: K) => (value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const save = async (card: CardKey) => {
    setBusy(true);
    setError(null);
    // What is saved now, with only this card's own answers on top.
    const next = { ...saved, ...Object.fromEntries(cards[card].keys.map((k) => [k, draft[k]])) } as Draft;
    try {
      await cards[card].save(next);
      await refresh();
      toast(labels.common.saved, { kind: 'success' });
      setOpen(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  const card = (key: CardKey, title: string, rows: Array<[string, ReactNode]>, form: ReactNode) => (
    <Part
      title={title}
      editable={owner}
      open={open === key}
      onOpen={() => void start(key)}
      onClose={close}
      dirty={open === key && cards[key].keys.some((k) => JSON.stringify(draft[k]) !== JSON.stringify(saved[k]))}
      onSave={() => void save(key)}
      saving={busy}
      error={error}
      rows={rows}
    >
      {form}
    </Part>
  );

  const limit = (s: string, more = '') => (s === '' ? t.noApproval : `${t.above(Number(s))}${more}`);

  return (
    <>
      <BackToSettings />
      <PageHeader title={labels.settings.moneyRules} />
      <div className="stack">
        {card(
          'numbering',
          t.numbering,
          [
            [q.prefix, saved.quotePrefix],
            [q.nextNumber, saved.quoteNextNumber || t.follows],
            [t.validFor, t.days(Number(saved.quoteValidityDays))],
          ],
          <div className="form-grid form-grid-pair">
            <TextField id="qs-prefix" label={q.prefix} value={draft.quotePrefix} onChange={set('quotePrefix')} hint={q.prefixHint} />
            <TextField id="qs-next" label={q.nextNumber} inputMode="numeric" value={draft.quoteNextNumber} onChange={set('quoteNextNumber')} hint={q.nextNumberHint} />
            <TextField id="qs-valid" label={q.validityDays} inputMode="numeric" value={draft.quoteValidityDays} onChange={set('quoteValidityDays')} />
          </div>,
        )}
        {card(
          'look',
          t.look,
          [
            [q.template, q.templates[saved.quoteTemplate]],
            [q.accent, q.accents[saved.quoteAccent]],
            [t.zeroLines, saved.quoteHideZero ? t.hidden : t.shown],
            [inv.template, inv.templates[saved.invoiceTemplate]],
          ],
          <>
            <SelectField id="qs-tpl" label={q.template} options={options(q.templates)} value={draft.quoteTemplate} onChange={(x) => set('quoteTemplate')((x as Draft['quoteTemplate']) ?? 'standard')} />
            <SelectField id="qs-accent" label={q.accent} options={options(q.accents)} value={draft.quoteAccent} onChange={(x) => set('quoteAccent')(x ?? 'blue')} />
            <SelectField id="inv-tpl" label={inv.template} options={options(inv.templates)} value={draft.invoiceTemplate} onChange={(x) => set('invoiceTemplate')((x as Draft['invoiceTemplate']) ?? 'standard')} />
            <Checkbox label={q.showZero} isChecked={!draft.quoteHideZero} onChange={(e) => set('quoteHideZero')(!e.currentTarget.checked)} />
          </>,
        )}
        {card(
          'accept',
          t.accept,
          [
            [t.answer, saved.quoteClientAccept ? t.answerOn : t.answerOff],
            [t.accepted, saved.quoteEditAccepted ? t.editable : t.locked],
            [t.invoice, t.invoiceOptions[saved.quoteAutoInvoice]],
            ...onAcceptance(saved.quoteAutoInvoice),
          ],
          <>
            <Checkbox label={q.clientAccept} isChecked={draft.quoteClientAccept} onChange={(e) => set('quoteClientAccept')(e.currentTarget.checked)} />
            <Checkbox label={q.editAccepted} isChecked={draft.quoteEditAccepted} onChange={(e) => set('quoteEditAccepted')(e.currentTarget.checked)} />
            <SelectField id="qs-auto" label={t.invoice} options={options(t.invoiceOptions)} value={draft.quoteAutoInvoice} onChange={(x) => set('quoteAutoInvoice')((x as Draft['quoteAutoInvoice']) ?? 'none')} />
            <dl className="lines firm-lines">
              {onAcceptance(draft.quoteAutoInvoice).map(([k, v]) => (
                <Fragment key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </Fragment>
              ))}
            </dl>
          </>,
        )}
        {card(
          'approvals',
          t.approvals,
          [
            [t.quotations, limit(saved.quoteApprovalLimit)],
            [t.discounts, saved.quoteMaxDiscount === '' ? t.noApproval : t.abovePct(Number(saved.quoteMaxDiscount))],
            [t.invoices, limit(saved.invoiceApprovalLimit)],
          ],
          <>
            <TextField id="qs-limit" label={q.approvalLimit} inputMode="numeric" value={draft.quoteApprovalLimit} onChange={set('quoteApprovalLimit')} />
            <TextField id="qs-disc" label={q.maxDiscount} inputMode="decimal" value={draft.quoteMaxDiscount} onChange={set('quoteMaxDiscount')} hint={q.approvalHint} />
            <TextField id="inv-limit" label={inv.approvalLimit} inputMode="numeric" value={draft.invoiceApprovalLimit} onChange={set('invoiceApprovalLimit')} hint={inv.approvalHint} />
          </>,
        )}
        {card(
          'spending',
          t.spending,
          [
            [t.orders, limit(saved.poApprovalLimit, t.withGst)],
            [t.expenses, saved.expenseApprovalLimit === '0' ? t.every : limit(saved.expenseApprovalLimit)],
          ],
          <>
            <TextField id="po-limit" label={p.approvalLimit} inputMode="numeric" value={draft.poApprovalLimit} onChange={set('poApprovalLimit')} hint={p.approvalHint} />
            <TextField id="expense-limit" label={labels.cash.limit} inputMode="numeric" value={draft.expenseApprovalLimit} onChange={set('expenseApprovalLimit')} hint={labels.cash.limitHint} />
          </>,
        )}
        {card(
          'notes',
          t.notes,
          [
            [t.notesRow, saved.defaultQuoteNotes || t.none],
            [t.termsRow, saved.defaultQuoteTerms || t.none],
          ],
          <>
            <TextAreaField id="qs-notes" label={q.defaultNotes} value={draft.defaultQuoteNotes} onChange={set('defaultQuoteNotes')} rows={2} />
            <TextAreaField id="qs-terms" label={q.defaultTerms} value={draft.defaultQuoteTerms} onChange={set('defaultQuoteTerms')} rows={4} />
          </>,
        )}
        {card(
          'reminders',
          inv.remindersTitle,
          saved.reminderDays.length
            ? [
                [t.remindersWhen, saved.reminderDays.map((d) => inv.reminderDays[String(d)] ?? String(d)).join(', ')],
                [t.remindersBy, t.byEmail],
              ]
            : [[t.status, t.off]],
          <>
            <p className="muted">{inv.remindersIntro}</p>
            {Object.entries(inv.reminderDays)
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([d, label]) => (
                <Checkbox
                  key={d}
                  label={label}
                  isChecked={draft.reminderDays.includes(Number(d))}
                  onChange={(e) => set('reminderDays')(e.currentTarget.checked ? [...draft.reminderDays, Number(d)].sort((a, b) => a - b) : draft.reminderDays.filter((x) => x !== Number(d)))}
                />
              ))}
          </>,
        )}
        {owner && <Payu open={open === 'payu'} onOpen={() => void start('payu')} onClose={close} />}
      </div>
    </>
  );
}

/** The organization's own PayU account for clients paying invoices online. The salt is write-only. */
function Payu({ open, onOpen, onClose }: { open: boolean; onOpen: () => void; onClose: () => void }) {
  const { refresh } = useSession();
  const query = useQuery({ queryKey: ['payu-settings'], queryFn: () => api<{ key: string | null; mode: 'live' | 'test'; saltSet: boolean }>('/api/payment-gateway/payu') });
  const [v, setV] = useState<{ key: string; salt: string; mode: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [confirm, confirmUi] = useConfirm();
  const data = query.data;
  if (!data) return null;
  const start = { key: data.key ?? '', salt: '', mode: data.mode as string };
  const cur = v ?? start;
  const send = async (key: string | null) => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/payment-gateway/payu', { method: 'PUT', quiet: true, json: { key, salt: cur.salt.trim() || undefined, mode: cur.mode } });
      await query.refetch();
      await refresh();
      toast(key ? inv.payuSaved : labels.common.saved, { kind: 'success' });
      onClose();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const hook = `${API_URL || window.location.origin}/api/public/payu/webhook`;
  return (
    <>
      <Part
        title={inv.payuTitle}
        open={open}
        onOpen={() => {
          setV(null);
          setError(null);
          onOpen();
        }}
        onClose={onClose}
        dirty={open && (cur.key !== start.key || cur.salt !== '' || cur.mode !== start.mode)}
        onSave={() => (cur.key.trim() ? void send(cur.key.trim()) : setError(new Error(t.needKey)))}
        saving={busy}
        error={error}
        rows={
          data.key
            ? [
                [t.status, t.on(inv.payuModes[data.mode] ?? data.mode)],
                [inv.payuKey, data.key],
                [t.saltRow, data.saltSet ? t.saltSaved : t.none],
                [t.webhook, hook],
              ]
            : [[t.status, t.off]]
        }
      >
        <p className="muted">{inv.payuIntro}</p>
        <TextField id="payu-key" label={inv.payuKey} value={cur.key} onChange={(key) => setV({ ...cur, key })} />
        <TextField id="payu-salt" label={inv.payuSalt} type="password" autoComplete="new-password" value={cur.salt} onChange={(salt) => setV({ ...cur, salt })} hint={data.saltSet ? inv.payuSaltSaved : undefined} />
        <SelectField id="payu-mode" label={inv.payuMode} options={options(inv.payuModes)} value={cur.mode} onChange={(mode) => setV({ ...cur, mode: mode ?? 'live' })} />
        {data.key && (
          <>
            <p className="muted">{inv.payuWebhook}</p>
            <Textfield isReadOnly isCompact aria-label={t.webhook} value={hook} />
            <div>
              <Button
                isDisabled={busy}
                onClick={async () => {
                  if (await confirm({ title: t.turnOffTitle, body: t.turnOffBody, action: inv.payuOff, danger: true })) void send(null);
                }}
              >
                {inv.payuOff}
              </Button>
            </div>
          </>
        )}
      </Part>
      {confirmUi}
    </>
  );
}
