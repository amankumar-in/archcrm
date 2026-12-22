import { refundNo } from './refunds.js';
import { sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { indianStates } from '../modules/india.js';

/**
 * TallyPrime export: one XML file for Gateway of Tally > Import > Transactions. It carries the party ledgers (clients
 * under Sundry Debtors, vendors under Sundry Creditors, with GSTIN and state), the ledgers the vouchers post to, and the
 * period's vouchers: Sales (tax invoices), Credit Note, Purchase (vendor bills), Debit Note (vendor credits), Receipt (money received) and Payment
 * (bills paid and site expenses). In Tally's XML a debit is a negative amount marked ISDEEMEDPOSITIVE Yes.
 */

export const tallyLedgers = {
  sales: { name: 'Sales', parent: 'Sales Accounts' },
  purchase: { name: 'Purchase', parent: 'Purchase Accounts' },
  outCgst: { name: 'Output CGST', parent: 'Duties & Taxes' },
  outSgst: { name: 'Output SGST', parent: 'Duties & Taxes' },
  outIgst: { name: 'Output IGST', parent: 'Duties & Taxes' },
  inCgst: { name: 'Input CGST', parent: 'Duties & Taxes' },
  inSgst: { name: 'Input SGST', parent: 'Duties & Taxes' },
  inIgst: { name: 'Input IGST', parent: 'Duties & Taxes' },
  roundOff: { name: 'Round Off', parent: 'Indirect Expenses' },
  tdsReceivable: { name: 'TDS Receivable', parent: 'Current Assets' },
  tdsPayable: { name: 'TDS Payable', parent: 'Duties & Taxes' },
  bankCharges: { name: 'Bank Charges', parent: 'Indirect Expenses' },
  siteExpenses: { name: 'Site Expenses', parent: 'Indirect Expenses' },
  bank: { name: 'Bank', parent: 'Bank Accounts' },
  cash: { name: 'Cash', parent: 'Cash-in-Hand' },
} as const;
const L = tallyLedgers;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);
const amt = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const tdate = (d: string) => d.replace(/-/g, '').slice(0, 8);
const stateName = (key: string | null) => indianStates.find((s) => s.key === key)?.label ?? '';
const moneyLedger = (mode: string | null) => (mode === 'cash' ? L.cash.name : L.bank.name);

type Entry = { ledger: string; debit: number };
/** A debit is positive here; Tally wants it as a negative amount with ISDEEMEDPOSITIVE Yes. */
const entry = (e: Entry) =>
  `<ALLLEDGERENTRIES.LIST><LEDGERNAME>${esc(e.ledger)}</LEDGERNAME><ISDEEMEDPOSITIVE>${e.debit > 0 ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE><AMOUNT>${amt(-e.debit)}</AMOUNT></ALLLEDGERENTRIES.LIST>`;

function voucher(v: { type: string; date: string; number: string; party: string; narration: string; reference?: string | null; entries: Entry[] }) {
  const entries = v.entries.filter((e) => Math.abs(e.debit) >= 0.005);
  const balance = entries.reduce((s, e) => s + e.debit, 0);
  // Rounding left over from stored figures goes to Round Off, so every voucher balances in Tally.
  if (Math.abs(balance) >= 0.005) entries.push({ ledger: L.roundOff.name, debit: -balance });
  return `<TALLYMESSAGE xmlns:UDF="TallyUDF"><VOUCHER VCHTYPE="${esc(v.type)}" ACTION="Create"><DATE>${tdate(v.date)}</DATE><VOUCHERTYPENAME>${esc(v.type)}</VOUCHERTYPENAME><VOUCHERNUMBER>${esc(v.number)}</VOUCHERNUMBER>${v.reference ? `<REFERENCE>${esc(v.reference)}</REFERENCE>` : ''}<PARTYLEDGERNAME>${esc(v.party)}</PARTYLEDGERNAME><NARRATION>${esc(v.narration)}</NARRATION>${entries.map(entry).join('')}</VOUCHER></TALLYMESSAGE>`;
}

function ledger(name: string, parent: string, extra: { gstin?: string | null; state?: string | null } = {}) {
  const st = extra.state ? stateName(extra.state) : '';
  return `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER NAME="${esc(name)}" ACTION="Create"><NAME.LIST><NAME>${esc(name)}</NAME></NAME.LIST><PARENT>${esc(parent)}</PARENT>${extra.gstin ? `<PARTYGSTIN>${esc(extra.gstin)}</PARTYGSTIN><GSTREGISTRATIONTYPE>Regular</GSTREGISTRATIONTYPE>` : ''}${st ? `<LEDSTATENAME>${esc(st)}</LEDSTATENAME>` : ''}<ISBILLWISEON>${parent.startsWith('Sundry') ? 'Yes' : 'No'}</ISBILLWISEON></LEDGER></TALLYMESSAGE>`;
}

type Row = Record<string, unknown>;
const q = async (query: ReturnType<typeof sql>) => (await db.execute(query)).rows as Row[];
const n = (v: unknown) => Number(v ?? 0);
const s = (v: unknown) => (v == null ? '' : String(v));

export async function tallyExport(workspaceId: string, companyName: string, firmState: string | null, from: string, to: string, branchId?: string) {
  /** One branch's books: a branch with its own GSTIN files its own returns. */
  const only = (col: string) => (branchId ? sql`and ${sql.raw(col)} = ${branchId}` : sql``);
  const firmCode = indianStates.find((x) => x.key === firmState)?.code ?? '';
  const [invoices, bills, received, paidBills, expenses, advances, debitNotes, refunds] = await Promise.all([
    q(sql`select i.kind, i.number, i.invoice_date as date, i.client_name as party, i.client_gstin as gstin, i.place_of_supply as state, i.taxable, i.cgst, i.sgst, i.igst, i.round_off, i.total, (select number from invoice c where c.id = i.credit_for_id) as against
      from invoice i where i.workspace_id = ${workspaceId} and i.kind in ('tax', 'credit_note', 'debit_note') and i.number is not null and i.status not in ('draft', 'void', 'pending_approval')
        ${only('i.branch_id')} and i.invoice_date between ${from} and ${to} order by i.invoice_date, i.number`),
    q(sql`select b.number, b.vendor_bill_number, b.bill_date as date, b.vendor_name as party, b.vendor_gstin as gstin, b.vendor_state as state, b.taxable, b.cgst, b.sgst, b.igst, b.round_off, b.total, b.tds_amount
      from purchase_bill b where b.workspace_id = ${workspaceId} and b.status <> 'void' ${only('b.branch_id')} and b.bill_date between ${from} and ${to} order by b.bill_date, b.number`),
    // Money received: project payments, and invoice payments that are not project payments (as the figures count it).
    q(sql`select * from (
        -- One payment is one receipt, however it is shared between invoices and steps; the narration says what it is for.
        select concat('PR-', lpad(min(x.number)::text, 4, '0')) as number, x.received_on as date, x.mode, x.reference, sum(x.amount)::float as amount, sum(x.tds)::float as tds, sum(x.bank_charges)::float as charges, coalesce(c.company, c.name, p.name) as party, c.gstin, c.state, p.name as project,
          string_agg(distinct i.number, ', ') as against, sum(case when i.id is null then x.amount + x.tds + x.bank_charges else 0 end)::float as held
        from project_payment x join project p on p.id = x.project_id left join contact c on c.id = p.contact_id left join invoice i on i.id = x.invoice_id
        where p.workspace_id = ${workspaceId} and x.advance_id is null ${only('coalesce(i.branch_id, p.branch_id)')}
        group by p.id, c.id, coalesce(x.number::text, x.id::text), x.received_on, x.mode, x.reference
        union all
        select concat('PR-', lpad(x.number::text, 4, '0')), x.received_on, x.mode, x.reference, (x.amount)::float, (x.tds)::float, (x.bank_charges)::float, i.client_name, i.client_gstin, i.place_of_supply, null, i.number, 0
        from invoice_payment x join invoice i on i.id = x.invoice_id where i.workspace_id = ${workspaceId} ${only('i.branch_id')} and x.advance_id is null
        union all
        -- An advance with no retainer invoice (a retainer's payment is already in the lines above).
        select concat('ADV-', lpad(a.number::text, 4, '0')), a.received_on, a.mode, a.reference, (a.amount - a.refunded + r.refunded)::float, 0, 0, a.client_name, c.gstin, coalesce(a.place_of_supply, c.state), p.name, null, (a.amount - a.refunded + r.refunded)::float
        from customer_advance a cross join lateral (select coalesce(sum(f.amount), 0) as refunded from client_refund f where f.advance_id = a.id) r left join contact c on c.id = a.contact_id left join project p on p.id = a.project_id
        where a.workspace_id = ${workspaceId} and a.retainer_id is null and a.amount - a.refunded + r.refunded > 0 ${only('coalesce(p.branch_id, (select id from branch where workspace_id = a.workspace_id and is_primary))')}
      ) r where r.date between ${from} and ${to} order by r.date`),
    q(sql`select x.number, x.paid_on as date, x.mode, x.reference, (x.amount)::float as amount, (x.tds)::float as tds, b.vendor_name as party, b.vendor_gstin as gstin, b.vendor_state as state, b.number as bill
      from purchase_bill_payment x join purchase_bill b on b.id = x.bill_id where b.workspace_id = ${workspaceId} and x.credit_id is null ${only('b.branch_id')} and x.paid_on between ${from} and ${to} order by x.paid_on`),
    q(sql`select e.number, e.date, e.description, e.vendor_name as party, e.amount, e.taxable, e.gst, e.itc_eligible, e.reverse_charge, e.mode, e.reference, e.vendor_gstin as gstin, (select name from "user" where id = e.holder_id) as holder from expense e where e.workspace_id = ${workspaceId} and e.approval = 'approved' ${only('e.branch_id')} and e.date between ${from} and ${to} order by e.date`),
    q(sql`select c.kind, c.date, c.amount, c.mode, c.reference, c.note, u.name as person from cash_advance c join "user" u on u.id = c.user_id where c.workspace_id = ${workspaceId} ${only('(select m.branch_id from membership m where m.workspace_id = c.workspace_id and m.user_id = c.user_id)')} and c.date between ${from} and ${to} order by c.date`),
    // Vendor credit notes (returned material, a rate cut) are Debit Notes in Tally: they reduce the purchase and its input GST.
    q(sql`select v.number, v.date, v.vendor_name as party, c.gstin, c.state, v.amount, v.taxable, v.cgst, v.sgst, v.igst, v.reason, (select b.vendor_bill_number from purchase_bill b where b.id = v.bill_id) as against
      from vendor_credit v left join contact c on c.id = v.vendor_id where v.workspace_id = ${workspaceId} and v.kind = 'credit_note' and v.voided_at is null ${only('coalesce((select b.branch_id from purchase_bill b where b.id = v.bill_id), (select id from branch where workspace_id = v.workspace_id and is_primary))')} and v.date between ${from} and ${to} order by v.date, v.number`),
    // Money returned to clients: a Payment to the client, on the day it went out.
    q(sql`select f.number, f.refunded_on as date, f.mode, f.reference, sum(f.amount)::float as amount, coalesce(max(c.company), max(c.name), max(a.client_name), max(p.client_name)) as party, max(c.gstin) as gstin, max(c.state) as state, max(p.name) as project
      from client_refund f join client_receipt x on (x.src = 'p' and x.id = f.payment_id) or (x.src = 'a' and x.id = f.advance_id) left join project p on p.id = x.project_id left join customer_advance a on a.id = f.advance_id left join contact c on c.id = x.contact_id
      where f.workspace_id = ${workspaceId} ${only('coalesce(p.branch_id, (select id from branch where workspace_id = f.workspace_id and is_primary))')} and f.refunded_on between ${from} and ${to} group by f.number, f.refunded_on, f.mode, f.reference order by f.refunded_on, f.number`),
  ]);

  const parties = new Map<string, { parent: string; gstin: string | null; state: string | null }>();
  const party = (name: string, parent: 'Sundry Debtors' | 'Sundry Creditors', gstin: unknown, state: unknown) => {
    const key = name.trim() || (parent === 'Sundry Debtors' ? 'Cash client' : 'Cash vendor');
    if (!parties.has(key)) parties.set(key, { parent, gstin: gstin ? String(gstin) : null, state: state ? String(state) : null });
    return key;
  };
  const vouchers: string[] = [];

  for (const i of invoices) {
    const name = party(s(i.party), 'Sundry Debtors', i.gstin, i.state);
    const sign = i.kind === 'credit_note' ? -1 : 1;
    vouchers.push(
      voucher({
        type: i.kind === 'credit_note' ? 'Credit Note' : i.kind === 'debit_note' ? 'Debit Note' : 'Sales',
        date: s(i.date),
        number: s(i.number),
        party: name,
        reference: i.against ? s(i.against) : null,
        narration: i.kind === 'credit_note' ? `Credit note against ${s(i.against)}` : i.kind === 'debit_note' ? `Debit note against ${s(i.against)}` : `Invoice ${s(i.number)}`,
        entries: [
          { ledger: name, debit: sign * n(i.total) },
          { ledger: L.sales.name, debit: -sign * n(i.taxable) },
          { ledger: L.outCgst.name, debit: -sign * n(i.cgst) },
          { ledger: L.outSgst.name, debit: -sign * n(i.sgst) },
          { ledger: L.outIgst.name, debit: -sign * n(i.igst) },
          { ledger: L.roundOff.name, debit: -sign * n(i.round_off) },
        ],
      }),
    );
  }
  for (const b of bills) {
    const name = party(s(b.party), 'Sundry Creditors', b.gstin, b.state);
    vouchers.push(
      voucher({
        type: 'Purchase',
        date: s(b.date),
        number: `PB-${String(b.number).padStart(4, '0')}`,
        party: name,
        reference: b.vendor_bill_number ? s(b.vendor_bill_number) : null,
        narration: `Vendor bill ${s(b.vendor_bill_number) || s(b.number)}`,
        entries: [
          { ledger: L.purchase.name, debit: n(b.taxable) },
          { ledger: L.inCgst.name, debit: n(b.cgst) },
          { ledger: L.inSgst.name, debit: n(b.sgst) },
          { ledger: L.inIgst.name, debit: n(b.igst) },
          { ledger: L.roundOff.name, debit: n(b.round_off) },
          // TDS deducted on the bill is owed to the government, not the vendor.
          { ledger: L.tdsPayable.name, debit: -n(b.tds_amount) },
          { ledger: name, debit: -(n(b.total) - n(b.tds_amount)) },
        ],
      }),
    );
  }
  for (const d of debitNotes) {
    const name = party(s(d.party), 'Sundry Creditors', d.gstin, d.state);
    const gst = n(d.cgst) + n(d.sgst) + n(d.igst);
    // A credit note entered as an amount only has no GST split: all of it reduces the purchase.
    const taxable = gst || n(d.taxable) ? n(d.taxable) : n(d.amount);
    vouchers.push(
      voucher({
        type: 'Debit Note',
        date: s(d.date),
        number: `VC-${String(d.number).padStart(4, '0')}`,
        party: name,
        reference: d.against ? s(d.against) : null,
        narration: `Vendor credit${d.against ? ` against bill ${s(d.against)}` : ''}${d.reason ? ` (${s(d.reason)})` : ''}`,
        entries: [
          { ledger: name, debit: n(d.amount) },
          { ledger: L.purchase.name, debit: -taxable },
          { ledger: L.inCgst.name, debit: -n(d.cgst) },
          { ledger: L.inSgst.name, debit: -n(d.sgst) },
          { ledger: L.inIgst.name, debit: -n(d.igst) },
          { ledger: L.roundOff.name, debit: -(Math.round((n(d.amount) - taxable - gst) * 100) / 100) },
        ],
      }),
    );
  }
  for (const r of received) {
    const name = party(s(r.party), 'Sundry Debtors', r.gstin, r.state);
    vouchers.push(
      voucher({
        type: 'Receipt',
        date: s(r.date),
        number: s(r.number).endsWith('-') ? '' : s(r.number),
        party: name,
        reference: r.reference ? s(r.reference) : null,
        narration: `Received ${s(r.mode)}${r.project ? ` for ${s(r.project)}` : ''}${r.against ? ` against ${s(r.against)}` : ''}${n(r.held) > 0.005 ? `${r.against ? ', ' : ' '}advance ${n(r.held).toLocaleString('en-IN')}` : ''}`,
        entries: [
          { ledger: moneyLedger(s(r.mode)), debit: n(r.amount) },
          { ledger: L.tdsReceivable.name, debit: n(r.tds) },
          { ledger: L.bankCharges.name, debit: n(r.charges) },
          { ledger: name, debit: -(n(r.amount) + n(r.tds) + n(r.charges)) },
        ],
      }),
    );
  }
  for (const f of refunds) {
    const name = party(s(f.party), 'Sundry Debtors', f.gstin, f.state);
    vouchers.push(
      voucher({
        type: 'Payment',
        date: s(f.date),
        number: refundNo(n(f.number)),
        party: name,
        reference: f.reference ? s(f.reference) : null,
        narration: `Refund ${s(f.mode)}${f.project ? ` for ${s(f.project)}` : ''}`,
        entries: [
          { ledger: name, debit: n(f.amount) },
          { ledger: moneyLedger(s(f.mode)), debit: -n(f.amount) },
        ],
      }),
    );
  }
  for (const p of paidBills) {
    const name = party(s(p.party), 'Sundry Creditors', p.gstin, p.state);
    vouchers.push(
      voucher({
        type: 'Payment',
        date: s(p.date),
        number: p.number ? `PM-${String(p.number).padStart(4, '0')}` : '',
        party: name,
        reference: p.reference ? s(p.reference) : null,
        narration: `Paid against bill PB-${String(p.bill).padStart(4, '0')}`,
        entries: [
          { ledger: name, debit: n(p.amount) + n(p.tds) },
          { ledger: moneyLedger(s(p.mode)), debit: -n(p.amount) },
          { ledger: L.tdsPayable.name, debit: -n(p.tds) },
        ],
      }),
    );
  }
  // Cash with a person (their advance, or their own pocket) is a ledger of its own: advances fill it, expenses empty it.
  const cashWith = (name: string) => {
    const ledgerName = `Cash with ${name}`;
    parties.set(ledgerName, { parent: 'Loans & Advances (Asset)', gstin: null, state: null });
    return ledgerName;
  };
  for (const c of advances) {
    const given = c.kind === 'given';
    const name = cashWith(s(c.person));
    vouchers.push(
      voucher({
        type: given ? 'Payment' : 'Receipt',
        date: s(c.date),
        number: '',
        party: name,
        reference: c.reference ? s(c.reference) : null,
        narration: [given ? `Cash given to ${s(c.person)}` : `Cash returned by ${s(c.person)}`, s(c.note)].filter(Boolean).join(', '),
        entries: [
          { ledger: name, debit: given ? n(c.amount) : -n(c.amount) },
          { ledger: moneyLedger(s(c.mode)), debit: given ? -n(c.amount) : n(c.amount) },
        ],
      }),
    );
  }
  for (const e of expenses) {
    const paidFrom = e.holder ? cashWith(s(e.holder)) : moneyLedger(s(e.mode));
    // GST on a site expense is claimed only when the bill allows it; otherwise it is part of the expense.
    const itc = Boolean(e.itc_eligible) && Boolean(e.gstin || e.reverse_charge);
    vouchers.push(
      voucher({
        type: 'Payment',
        date: s(e.date),
        number: `EXP-${String(e.number).padStart(4, '0')}`,
        party: paidFrom,
        reference: e.reference ? s(e.reference) : null,
        narration: [s(e.description), s(e.party)].filter(Boolean).join(', '),
        entries: [
          { ledger: L.siteExpenses.name, debit: itc ? n(e.taxable) : n(e.amount) },
          // The vendor's GSTIN starts with its state code: the same state as the firm splits GST into CGST and SGST.
          ...(itc && (!e.gstin || s(e.gstin).slice(0, 2) === firmCode)
            ? [{ ledger: L.inCgst.name, debit: n(e.gst) / 2 }, { ledger: L.inSgst.name, debit: n(e.gst) / 2 }]
            : [{ ledger: L.inIgst.name, debit: itc ? n(e.gst) : 0 }]),
          { ledger: paidFrom, debit: -n(e.amount) },
        ],
      }),
    );
  }

  const masters = [
    ...Object.values(L).map((x) => ledger(x.name, x.parent)),
    ...[...parties.entries()].map(([name, p]) => ledger(name, p.parent, { gstin: p.gstin, state: p.state })),
  ];
  // Ledgers first, then vouchers, in one import: Tally creates the ledgers it doesn't have and skips the ones it has.
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${esc(companyName)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><REQUESTDATA>
${[...masters, ...vouchers].join('\n')}
</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>
`;
  return { xml, counts: { invoices: invoices.length, bills: bills.length, received: received.length, paid: paidBills.length, expenses: expenses.length, parties: parties.size } };
}
