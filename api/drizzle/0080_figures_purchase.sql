CREATE OR REPLACE VIEW figures_project AS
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
    THEN round(100 * (round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - coalesce(po.committed, 0)) / nullif(round(cv.v * coalesce(q.taxable_share, 1 / 1.18)), 0), 1) END::numeric(6, 1) AS margin_pct,
  -- Money received on the project that is not on any invoice yet (it settles the next invoice).
  coalesce(un.cash, 0)::numeric(14, 2) AS unapplied
FROM project p
-- The contract includes approved change orders with their GST (contract values include GST).
LEFT JOIN LATERAL (SELECT CASE WHEN p.contract_value IS NULL THEN NULL ELSE p.contract_value + coalesce((SELECT sum(round(co.amount * (1 + co.gst_rate / 100))) FROM change_order co WHERE co.project_id = p.id AND co.status = 'approved'), 0) END AS v) cv ON true
LEFT JOIN LATERAL (SELECT qt.taxable / nullif(qt.total, 0) AS taxable_share FROM quotation qt WHERE qt.deal_id = p.deal_id AND qt.status = 'accepted' ORDER BY qt.version DESC LIMIT 1) q ON true
LEFT JOIN LATERAL (SELECT sum(f.billed) AS billed, sum(f.credited) AS credited, sum(f.due) AS due, count(*) FILTER (WHERE f.overdue) AS overdue_count FROM figures_invoice f WHERE f.project_id = p.id) inv ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x WHERE x.project_id = p.id) pay ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id WHERE i.project_id = p.id AND x.advance_id IS NULL) ipay ON true
LEFT JOIN LATERAL (SELECT sum(o.taxable) AS committed, count(*) AS orders FROM purchase_order o WHERE o.project_id = p.id AND o.status NOT IN ('draft', 'cancelled')) po ON true
LEFT JOIN LATERAL (SELECT sum(x.total) AS billed, sum(x.paid) AS paid FROM purchase_bill x WHERE x.project_id = p.id AND x.status <> 'void') b ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x WHERE x.project_id = p.id AND x.invoice_id IS NULL) un ON true;
--> statement-breakpoint
CREATE OR REPLACE VIEW figures_contact AS
SELECT
  c.id,
  c.workspace_id,
  coalesce(inv.billed, 0)::numeric(14, 2) AS billed,
  (coalesce(pay.cash, 0) + coalesce(ipay.cash, 0) + coalesce(adv.amount, 0))::numeric(14, 2) AS received,
  coalesce(inv.due, 0)::numeric(14, 2) AS due,
  coalesce(inv.overdue_count, 0)::int AS overdue_invoices,
  greatest(coalesce(adv.amount, 0) - coalesce(adv.used, 0), 0)::numeric(14, 2) AS advance_unused,
  -- Project money not on any invoice yet; with the unused advance it is what the client has paid ahead.
  coalesce(un.cash, 0)::numeric(14, 2) AS unapplied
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
) adv ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x JOIN project pr ON pr.id = x.project_id WHERE pr.contact_id = c.id AND x.invoice_id IS NULL) un ON true;
--> statement-breakpoint

-- Each vendor bill: what has been paid (money, TDS withheld and credits used), what is still due and whether it is late.
CREATE VIEW figures_bill AS
SELECT
  b.id,
  b.workspace_id,
  b.vendor_id,
  b.project_id,
  b.order_id,
  b.status,
  b.due_date,
  CASE WHEN b.status <> 'void' THEN b.total ELSE 0 END::numeric(14, 2) AS billed,
  b.tds_amount::numeric(14, 2) AS tds_deducted,
  coalesce(p.paid, 0)::numeric(14, 2) AS paid,
  CASE WHEN b.status IN ('open', 'partially_paid') THEN greatest(b.total - b.tds_amount - coalesce(p.paid, 0), 0) ELSE 0 END::numeric(14, 2) AS due,
  (b.status IN ('open', 'partially_paid') AND b.due_date < (now() AT TIME ZONE 'Asia/Kolkata')::date AND b.total - b.tds_amount - coalesce(p.paid, 0) > 0.5) AS overdue
FROM purchase_bill b
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds) AS paid FROM purchase_bill_payment x WHERE x.bill_id = b.id) p ON true;
--> statement-breakpoint

-- Each vendor: what the firm owes them, how much is late, unused advances and credits, and open orders.
CREATE VIEW figures_vendor AS
SELECT
  c.id,
  c.workspace_id,
  coalesce(bl.billed, 0)::numeric(14, 2) AS billed,
  coalesce(bl.due, 0)::numeric(14, 2) AS payables,
  coalesce(bl.overdue, 0)::numeric(14, 2) AS overdue,
  coalesce(cr.unused, 0)::numeric(14, 2) AS credits,
  coalesce(po.open_orders, 0)::int AS open_orders
FROM contact c
LEFT JOIN LATERAL (SELECT sum(f.billed) AS billed, sum(f.due) AS due, sum(f.due) FILTER (WHERE f.overdue) AS overdue FROM figures_bill f WHERE f.vendor_id = c.id) bl ON true
LEFT JOIN LATERAL (
  SELECT sum(greatest(v.amount - v.refunded - coalesce((SELECT sum(u.amount) FROM purchase_bill_payment u WHERE u.credit_id = v.id), 0), 0)) AS unused
  FROM vendor_credit v WHERE v.vendor_id = c.id AND v.voided_at IS NULL
) cr ON true
LEFT JOIN LATERAL (SELECT count(*) AS open_orders FROM purchase_order o WHERE o.vendor_id = c.id AND o.status IN ('sent', 'partly_received')) po ON true;
