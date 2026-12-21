-- One source for every derived money figure (owner's rule: this is one app, so a number means the same everywhere).
-- Every page, report, tile and badge reads these views; nothing works the figures out on its own.
-- "Settled" counts what clears a bill: cash, TDS the client deducted and bank charges, plus credit notes.

-- Each sales invoice: what it bills, what has settled it, what is still due and whether that is late.
DROP VIEW IF EXISTS figures_deal, figures_contact, figures_project, figures_invoice;
--> statement-breakpoint
CREATE VIEW figures_invoice AS
SELECT
  i.id,
  i.workspace_id,
  i.kind,
  i.status,
  i.contact_id,
  i.project_id,
  coalesce(i.deal_id, p.deal_id) AS deal_id,
  i.due_date,
  CASE WHEN i.kind IN ('tax', 'retainer') AND i.status NOT IN ('draft', 'void', 'pending_approval') THEN i.total ELSE 0 END::numeric(14, 2) AS billed,
  (coalesce(pp.cash, 0) + coalesce(ip.cash, 0))::numeric(14, 2) AS received,
  coalesce(cn.credited, 0)::numeric(14, 2) AS credited,
  CASE
    WHEN i.kind IN ('tax', 'retainer') AND i.status IN ('issued', 'partly_paid')
      THEN greatest(i.total - coalesce(pp.cash, 0) - coalesce(ip.cash, 0) - coalesce(cn.credited, 0), 0)
    ELSE 0
  END::numeric(14, 2) AS due,
  (i.kind IN ('tax', 'retainer') AND i.status IN ('issued', 'partly_paid') AND i.due_date < (now() AT TIME ZONE 'Asia/Kolkata')::date
    AND i.total - coalesce(pp.cash, 0) - coalesce(ip.cash, 0) - coalesce(cn.credited, 0) > 0.005) AS overdue
FROM invoice i
LEFT JOIN project p ON p.id = i.project_id
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x WHERE x.invoice_id = i.id) pp ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM invoice_payment x WHERE x.invoice_id = i.id) ip ON true
LEFT JOIN LATERAL (SELECT sum(c.total) AS credited FROM invoice c WHERE c.credit_for_id = i.id AND c.kind = 'credit_note' AND c.status NOT IN ('draft', 'void')) cn ON true;
--> statement-breakpoint

-- Each project: contract, billed, received, due, still to bill, balance, purchases, vendor bills and margin before GST.
CREATE VIEW figures_project AS
SELECT
  p.id,
  p.workspace_id,
  p.deal_id,
  p.contact_id,
  cv.v::numeric(14, 2) AS contract,
  -- GST is not the firm's money: the accepted quotation's taxable share of the contract, else 18% assumed.
  round(cv.v * coalesce(q.taxable_share, 1 / 1.18))::numeric(14, 2) AS contract_before_gst,
  coalesce(inv.billed, 0)::numeric(14, 2) AS billed,
  coalesce(inv.credited, 0)::numeric(14, 2) AS credited,
  -- Money in: every payment recorded on the project, and invoice payments on its invoices that are not project payments.
  (coalesce(pay.cash, 0) + coalesce(ipay.cash, 0))::numeric(14, 2) AS received,
  coalesce(inv.due, 0)::numeric(14, 2) AS due,
  coalesce(inv.overdue_count, 0)::int AS overdue_invoices,
  CASE WHEN cv.v IS NOT NULL THEN greatest(cv.v - coalesce(inv.billed, 0) + coalesce(inv.credited, 0), 0) END::numeric(14, 2) AS to_bill,
  CASE WHEN cv.v IS NOT NULL THEN cv.v - coalesce(pay.cash, 0) - coalesce(ipay.cash, 0) END::numeric(14, 2) AS balance,
  coalesce(po.committed, 0)::numeric(14, 2) AS purchases,
  coalesce(po.orders, 0)::int AS purchase_orders,
  coalesce(b.billed, 0)::numeric(14, 2) AS vendor_billed,
  coalesce(b.paid, 0)::numeric(14, 2) AS vendor_paid,
  CASE WHEN coalesce(po.orders, 0) > 0 AND cv.v IS NOT NULL
    THEN round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - coalesce(po.committed, 0) END::numeric(14, 2) AS margin,
  CASE WHEN coalesce(po.orders, 0) > 0 AND coalesce(cv.v, 0) > 0
    THEN round(100 * (round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - coalesce(po.committed, 0)) / nullif(round(cv.v * coalesce(q.taxable_share, 1 / 1.18)), 0), 1) END::numeric(6, 1) AS margin_pct
FROM project p
-- The contract includes approved change orders with their GST (contract values include GST).
LEFT JOIN LATERAL (SELECT CASE WHEN p.contract_value IS NULL THEN NULL ELSE p.contract_value + coalesce((SELECT sum(round(co.amount * (1 + co.gst_rate / 100))) FROM change_order co WHERE co.project_id = p.id AND co.status = 'approved'), 0) END AS v) cv ON true
LEFT JOIN LATERAL (SELECT qt.taxable / nullif(qt.total, 0) AS taxable_share FROM quotation qt WHERE qt.deal_id = p.deal_id AND qt.status = 'accepted' ORDER BY qt.version DESC LIMIT 1) q ON true
LEFT JOIN LATERAL (SELECT sum(f.billed) AS billed, sum(f.credited) AS credited, sum(f.due) AS due, count(*) FILTER (WHERE f.overdue) AS overdue_count FROM figures_invoice f WHERE f.project_id = p.id) inv ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x WHERE x.project_id = p.id) pay ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id WHERE i.project_id = p.id AND x.advance_id IS NULL) ipay ON true
LEFT JOIN LATERAL (SELECT sum(o.taxable) AS committed, count(*) AS orders FROM purchase_order o WHERE o.project_id = p.id AND o.status NOT IN ('draft', 'cancelled')) po ON true
LEFT JOIN LATERAL (SELECT sum(x.total) AS billed, sum(x.paid) AS paid FROM purchase_bill x WHERE x.project_id = p.id AND x.status <> 'void') b ON true;
--> statement-breakpoint

-- Each contact: billed, received (including advances), due, overdue and unused advance, across all their invoices.
CREATE VIEW figures_contact AS
SELECT
  c.id,
  c.workspace_id,
  coalesce(inv.billed, 0)::numeric(14, 2) AS billed,
  (coalesce(pay.cash, 0) + coalesce(ipay.cash, 0) + coalesce(adv.amount, 0))::numeric(14, 2) AS received,
  coalesce(inv.due, 0)::numeric(14, 2) AS due,
  coalesce(inv.overdue_count, 0)::int AS overdue_invoices,
  greatest(coalesce(adv.amount, 0) - coalesce(adv.used, 0), 0)::numeric(14, 2) AS advance_unused
FROM contact c
LEFT JOIN LATERAL (
  SELECT sum(f.billed) AS billed, sum(f.due) AS due, count(*) FILTER (WHERE f.overdue) AS overdue_count
  FROM figures_invoice f LEFT JOIN project pr ON pr.id = f.project_id
  WHERE coalesce(f.contact_id, pr.contact_id) = c.id
) inv ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x JOIN project pr ON pr.id = x.project_id WHERE pr.contact_id = c.id) pay ON true
LEFT JOIN LATERAL (
  SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id LEFT JOIN project pr ON pr.id = i.project_id
  WHERE coalesce(i.contact_id, pr.contact_id) = c.id AND x.advance_id IS NULL
) ipay ON true
LEFT JOIN LATERAL (
  SELECT sum(a.amount - a.refunded) AS amount, sum((SELECT coalesce(sum(u.amount), 0) FROM invoice_payment u WHERE u.advance_id = a.id)) AS used
  FROM customer_advance a WHERE a.contact_id = c.id
) adv ON true;
--> statement-breakpoint

-- Each deal: its value, its quotations and, once booked, its project's money.
CREATE VIEW figures_deal AS
SELECT
  d.id,
  d.workspace_id,
  d.value::numeric(14, 2) AS value,
  aq.total::numeric(14, 2) AS accepted_quote,
  lq.total::numeric(14, 2) AS latest_quote,
  coalesce(pr.contract, 0)::numeric(14, 2) AS contract,
  coalesce(pr.billed, 0)::numeric(14, 2) AS billed,
  coalesce(pr.received, 0)::numeric(14, 2) AS received,
  coalesce(pr.due, 0)::numeric(14, 2) AS due
FROM deal d
LEFT JOIN LATERAL (SELECT q.total FROM quotation q WHERE q.deal_id = d.id AND q.status = 'accepted' ORDER BY q.version DESC LIMIT 1) aq ON true
LEFT JOIN LATERAL (SELECT q.total FROM quotation q WHERE q.deal_id = d.id AND q.status IN ('sent', 'accepted') ORDER BY q.updated_at DESC LIMIT 1) lq ON true
LEFT JOIN LATERAL (SELECT sum(f.contract) AS contract, sum(f.billed) AS billed, sum(f.received) AS received, sum(f.due) AS due FROM figures_project f WHERE f.deal_id = d.id) pr ON true;
