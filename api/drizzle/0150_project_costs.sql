-- Every cost on a job, once. An order placed counts at its value, or at what the vendor billed against it if that is more;
-- a bill with no such order counts on its own; then approved expenses, labour on site and stock sent from the warehouse.
-- All before GST. figures_project takes its purchases from here and the project's cost list shows these rows.
CREATE OR REPLACE VIEW project_cost AS
SELECT 'order:' || o.id AS key, o.project_id, 'order'::text AS kind, o.id AS source_id, o.order_date AS date, o.vendor_name AS who,
  coalesce((SELECT (array_agg(i.description ORDER BY i.position))[1] || CASE WHEN count(*) > 1 THEN ' +' || (count(*) - 1) ELSE '' END FROM purchase_order_item i WHERE i.order_id = o.id), 'Purchase order') AS what,
  o.cost_code, greatest(o.taxable, coalesce((SELECT sum(x.taxable) FROM purchase_bill x WHERE x.order_id = o.id AND x.status <> 'void'), 0))::numeric(14, 2) AS amount
FROM purchase_order o WHERE o.project_id IS NOT NULL AND o.status NOT IN ('draft', 'cancelled')
UNION ALL
SELECT 'bill:' || b.id, b.project_id, 'bill', b.id, b.bill_date, b.vendor_name,
  coalesce((SELECT (array_agg(i.description ORDER BY i.position))[1] || CASE WHEN count(*) > 1 THEN ' +' || (count(*) - 1) ELSE '' END FROM purchase_bill_item i WHERE i.bill_id = b.id), 'Vendor bill'),
  b.cost_code, b.taxable
FROM purchase_bill b WHERE b.project_id IS NOT NULL AND b.status <> 'void'
  AND NOT EXISTS (SELECT 1 FROM purchase_order o WHERE o.id = b.order_id AND o.project_id IS NOT NULL AND o.status NOT IN ('draft', 'cancelled'))
UNION ALL
SELECT 'expense:' || e.id, e.project_id, 'expense', e.id, e.date, coalesce(e.vendor_name, (SELECT u.name FROM "user" u WHERE u.id = coalesce(e.holder_id, e.paid_by)), ''), e.description, e.cost_code, e.taxable
FROM expense e WHERE e.project_id IS NOT NULL AND e.approval = 'approved'
UNION ALL
SELECT 'labour:' || l.id, l.project_id, 'labour', l.id, l.date, coalesce((SELECT coalesce(c.company, c.name) FROM contact c WHERE c.id = l.contractor_id), l.trade),
  l.trade || ', ' || l.workers || CASE WHEN l.workers = 1 THEN ' worker' ELSE ' workers' END, 'Labour', l.amount
FROM labour_attendance l
UNION ALL
SELECT 'stock:' || s.id, s.project_id, 'stock', s.id, s.date, 'Warehouse', s.material, NULL, s.charge
FROM site_stock_move s WHERE s.project_id IS NOT NULL AND s.charge <> 0;
--> statement-breakpoint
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
  -- Every payment for the project once, retainers and advances included.
  coalesce(pay.cash, 0)::numeric(14, 2) AS received,
  coalesce(inv.due, 0)::numeric(14, 2) AS due,
  coalesce(inv.overdue_count, 0)::int AS overdue_invoices,
  CASE WHEN cv.v IS NOT NULL THEN greatest(cv.v - coalesce(inv.billed, 0) + coalesce(inv.credited, 0), 0) END::numeric(14, 2) AS to_bill,
  CASE WHEN cv.v IS NOT NULL THEN cv.v - coalesce(pay.cash, 0) END::numeric(14, 2) AS balance,
  coalesce(po.committed, 0)::numeric(14, 2) AS purchases,
  coalesce(po.orders, 0)::int AS purchase_orders,
  coalesce(b.billed, 0)::numeric(14, 2) AS vendor_billed,
  coalesce(b.paid, 0)::numeric(14, 2) AS vendor_paid,
  -- Margin: the contract before GST less every cost on the project: orders placed, labour on site, approved site expenses and warehouse stock.
  CASE WHEN (coalesce(po.bought, 0) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL OR st.charge IS NOT NULL) AND cv.v IS NOT NULL
    THEN round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - (coalesce(po.committed, 0) + coalesce(lab.amount, 0) + coalesce(ex.taxable, 0) + coalesce(st.charge, 0)) END::numeric(14, 2) AS margin,
  CASE WHEN (coalesce(po.bought, 0) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL OR st.charge IS NOT NULL) AND coalesce(cv.v, 0) > 0
    THEN round(100 * (round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - (coalesce(po.committed, 0) + coalesce(lab.amount, 0) + coalesce(ex.taxable, 0) + coalesce(st.charge, 0))) / nullif(round(cv.v * coalesce(q.taxable_share, 1 / 1.18)), 0), 1) END::numeric(6, 1) AS margin_pct,
  -- Money received on the project that is not on any invoice yet (it settles the next invoice).
  coalesce(un.cash, 0)::numeric(14, 2) AS unapplied,
  coalesce(lab.amount, 0)::numeric(14, 2) AS labour,
  coalesce(ex.taxable, 0)::numeric(14, 2) AS site_expenses,
  -- Material sent from the firm's warehouse that no order on the project has paid for.
  coalesce(st.charge, 0)::numeric(14, 2) AS warehouse_stock
FROM project p
-- The contract includes approved change orders with their GST (contract values include GST).
LEFT JOIN LATERAL (SELECT CASE WHEN p.contract_value IS NULL THEN NULL ELSE p.contract_value + coalesce((SELECT sum(round(co.amount * (1 + co.gst_rate / 100))) FROM change_order co WHERE co.project_id = p.id AND co.status = 'approved'), 0) END AS v) cv ON true
LEFT JOIN LATERAL (SELECT qt.taxable / nullif(qt.total, 0) AS taxable_share FROM quotation qt WHERE qt.deal_id = p.deal_id AND qt.status = 'accepted' ORDER BY qt.version DESC LIMIT 1) q ON true
-- A retainer asks for an advance; the tax invoices bill the work. So it counts as billed only while it is unpaid.
LEFT JOIN LATERAL (SELECT sum(CASE WHEN f.kind = 'retainer' THEN f.due ELSE f.billed END) AS billed, sum(f.credited) AS credited, sum(f.due) AS due, count(*) FILTER (WHERE f.overdue) AS overdue_count FROM figures_invoice f WHERE f.project_id = p.id) inv ON true
LEFT JOIN LATERAL (SELECT sum(x.amount) AS cash FROM project_receipt x WHERE x.project_id = p.id) pay ON true
LEFT JOIN LATERAL (SELECT sum(x.amount) AS committed, count(*) FILTER (WHERE x.kind = 'order') AS orders, count(*) AS bought FROM project_cost x WHERE x.project_id = p.id AND x.kind IN ('order', 'bill')) po ON true
LEFT JOIN LATERAL (SELECT sum(x.total) AS billed, sum(x.paid) AS paid FROM purchase_bill x WHERE x.project_id = p.id AND x.status <> 'void') b ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x WHERE x.project_id = p.id AND x.invoice_id IS NULL AND x.advance_id IS NULL) un ON true
LEFT JOIN LATERAL (SELECT sum(x.amount) AS amount FROM labour_attendance x WHERE x.project_id = p.id) lab ON true
LEFT JOIN LATERAL (SELECT sum(x.taxable) AS taxable FROM expense x WHERE x.project_id = p.id AND x.approval = 'approved') ex ON true
LEFT JOIN LATERAL (SELECT nullif(sum(x.charge), 0) AS charge FROM site_stock_move x WHERE x.project_id = p.id) st ON true;
