-- Every rupee a client pays is counted once. A paid retainer is stored on its invoice and as the client's advance, and the
-- same transfer was sometimes typed again on the project. advance_id marks a project payment as money drawn from an advance
-- (as invoice_payment.advance_id does), so it settles invoices but is not a second receipt. No payment row is removed.
ALTER TABLE "project_payment" ADD COLUMN IF NOT EXISTS "advance_id" uuid;
--> statement-breakpoint
ALTER TABLE "project_payment" DROP CONSTRAINT IF EXISTS "project_payment_advance_id_customer_advance_id_fk";
--> statement-breakpoint
ALTER TABLE "project_payment" ADD CONSTRAINT "project_payment_advance_id_customer_advance_id_fk" FOREIGN KEY ("advance_id") REFERENCES "public"."customer_advance"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "project_payment_advance_idx" ON "project_payment" USING btree ("advance_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invoice_payment_advance_idx" ON "invoice_payment" USING btree ("advance_id");
--> statement-breakpoint
-- A retainer raised on a quotation belongs to the project that quotation started, and so does its advance.
UPDATE "invoice" i SET "project_id" = coalesce(
    (SELECT q.project_id FROM quotation q WHERE q.id = i.quotation_id),
    (SELECT (array_agg(p.id))[1] FROM project p WHERE p.deal_id = i.deal_id AND p.workspace_id = i.workspace_id HAVING count(*) = 1))
WHERE i."kind" = 'retainer' AND i."project_id" IS NULL;
--> statement-breakpoint
UPDATE "customer_advance" a SET "project_id" = i.project_id FROM "invoice" i WHERE i.id = a.retainer_id AND a."project_id" IS NULL AND i.project_id IS NOT NULL;
--> statement-breakpoint
-- The same transfer typed on the project as well: same client, reference, date, mode and full amount as one advance.
UPDATE "project_payment" pp SET "advance_id" = m.advance_id
FROM (
  SELECT g.ids, (array_agg(a.id))[1] AS advance_id
  FROM (
    -- Parts of one payment split over invoices share a number, so they are compared as one amount.
    SELECT x.project_id, lower(trim(x.reference)) AS reference, x.received_on, x.mode, sum(x.amount + x.tds + x.bank_charges) AS value, array_agg(x.id) AS ids
    FROM project_payment x
    WHERE x.mode <> 'cash' AND length(trim(x.reference)) >= 6
    GROUP BY x.project_id, coalesce(x.number::text, x.id::text), lower(trim(x.reference)), x.received_on, x.mode
  ) g
  JOIN project p ON p.id = g.project_id
  JOIN customer_advance a ON a.workspace_id = p.workspace_id AND (a.contact_id = p.contact_id OR a.project_id = p.id)
    AND lower(trim(a.reference)) = g.reference AND a.received_on = g.received_on AND a.mode = g.mode AND a.amount = g.value
  GROUP BY g.ids
  HAVING count(*) = 1
) m
WHERE pp.id = ANY (m.ids) AND pp."advance_id" IS NULL
  -- Two payments that both match one advance are left for a person to look at.
  AND (SELECT count(DISTINCT coalesce(y.number::text, y.id::text)) FROM project_payment y JOIN project p2 ON p2.id = y.project_id, customer_advance a2
       WHERE a2.id = m.advance_id AND p2.workspace_id = a2.workspace_id AND lower(trim(y.reference)) = lower(trim(a2.reference)) AND y.received_on = a2.received_on AND y.mode = a2.mode) = 1;
--> statement-breakpoint
UPDATE "customer_advance" a SET "project_id" = pp.project_id FROM "project_payment" pp WHERE pp.advance_id = a.id AND a."project_id" IS NULL;
--> statement-breakpoint
-- What is used and left on each advance.
CREATE OR REPLACE VIEW advance_balance AS
SELECT a.id, a.workspace_id, a.amount, a.refunded, u.used::numeric(14, 2) AS used, (a.amount - a.refunded - u.used)::numeric(14, 2) AS balance
FROM customer_advance a
CROSS JOIN LATERAL (
  SELECT coalesce((SELECT sum(x.amount + x.tds + x.bank_charges) FROM invoice_payment x WHERE x.advance_id = a.id), 0)
    + coalesce((SELECT sum(x.amount + x.tds + x.bank_charges) FROM project_payment x WHERE x.advance_id = a.id AND x.invoice_id IS NOT NULL), 0) AS used
) u;
--> statement-breakpoint
-- Money received from clients, each payment once: on a project ('p'), on an invoice ('i') or as an advance ('a', which holds
-- a retainer's money). Every sum of receipts reads this view or project_receipt.
CREATE OR REPLACE VIEW client_receipt AS
SELECT 'p'::text AS src, x.id, x.number, pr.workspace_id, pr.contact_id, x.project_id, x.invoice_id, x.received_on, x.created_at, x.mode, x.reference,
  (x.amount + x.tds + x.bank_charges)::numeric(14, 2) AS amount
FROM project_payment x JOIN project pr ON pr.id = x.project_id
WHERE x.advance_id IS NULL
UNION ALL
SELECT 'i'::text, x.id, x.number, i.workspace_id, coalesce(i.contact_id, pr.contact_id), i.project_id, x.invoice_id, x.received_on, x.created_at, x.mode, x.reference,
  (x.amount + x.tds + x.bank_charges)::numeric(14, 2)
FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id LEFT JOIN project pr ON pr.id = i.project_id
WHERE x.advance_id IS NULL AND NOT EXISTS (SELECT 1 FROM customer_advance a WHERE a.retainer_id = x.invoice_id)
UNION ALL
SELECT 'a'::text, a.id, a.number, a.workspace_id, coalesce(a.contact_id, pr.contact_id), pr.id, a.retainer_id, a.received_on, a.created_at, a.mode, a.reference,
  (a.amount - a.refunded)::numeric(14, 2)
FROM customer_advance a
LEFT JOIN invoice r ON r.id = a.retainer_id
LEFT JOIN quotation q ON q.id = r.quotation_id
LEFT JOIN project pr ON pr.id = coalesce(a.project_id, r.project_id, q.project_id);
--> statement-breakpoint
-- The same money by project. An advance counts on the project whose invoice it was used on; the rest on the project it was paid for.
CREATE OR REPLACE VIEW project_receipt AS
SELECT x.project_id, 'p'::text AS src, x.id, x.milestone_id, x.received_on, x.created_at, (x.amount + x.tds + x.bank_charges)::numeric(14, 2) AS amount
FROM project_payment x WHERE x.advance_id IS NULL
UNION ALL
SELECT i.project_id, 'i'::text, x.id, i.milestone_id, x.received_on, x.created_at, (x.amount + x.tds + x.bank_charges)::numeric(14, 2)
FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id
WHERE i.project_id IS NOT NULL AND x.advance_id IS NULL AND NOT EXISTS (SELECT 1 FROM customer_advance a WHERE a.retainer_id = x.invoice_id)
UNION ALL
SELECT i.project_id, 'a'::text, a.id, i.milestone_id, a.received_on, a.created_at, (x.amount + x.tds + x.bank_charges)::numeric(14, 2)
FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id JOIN customer_advance a ON a.id = x.advance_id
WHERE i.project_id IS NOT NULL
UNION ALL
SELECT x.project_id, 'a'::text, a.id, x.milestone_id, a.received_on, a.created_at, (x.amount + x.tds + x.bank_charges)::numeric(14, 2)
FROM project_payment x JOIN customer_advance a ON a.id = x.advance_id
WHERE x.invoice_id IS NOT NULL
UNION ALL
SELECT r.project_id, 'a'::text, r.id, NULL::uuid, r.received_on, r.created_at, (r.amount - e.elsewhere)::numeric(14, 2)
FROM client_receipt r
CROSS JOIN LATERAL (
  SELECT coalesce((SELECT sum(x.amount + x.tds + x.bank_charges) FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id WHERE x.advance_id = r.id AND i.project_id IS NOT NULL), 0)
    + coalesce((SELECT sum(x.amount + x.tds + x.bank_charges) FROM project_payment x WHERE x.advance_id = r.id AND x.invoice_id IS NOT NULL), 0) AS elsewhere
) e
WHERE r.src = 'a' AND r.project_id IS NOT NULL AND r.amount - e.elsewhere > 0;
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
  CASE WHEN (coalesce(po.orders, 0) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL OR st.charge IS NOT NULL) AND cv.v IS NOT NULL
    THEN round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - (coalesce(po.committed, 0) + coalesce(lab.amount, 0) + coalesce(ex.taxable, 0) + coalesce(st.charge, 0)) END::numeric(14, 2) AS margin,
  CASE WHEN (coalesce(po.orders, 0) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL OR st.charge IS NOT NULL) AND coalesce(cv.v, 0) > 0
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
LEFT JOIN LATERAL (SELECT sum(o.taxable) AS committed, count(*) AS orders FROM purchase_order o WHERE o.project_id = p.id AND o.status NOT IN ('draft', 'cancelled')) po ON true
LEFT JOIN LATERAL (SELECT sum(x.total) AS billed, sum(x.paid) AS paid FROM purchase_bill x WHERE x.project_id = p.id AND x.status <> 'void') b ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x WHERE x.project_id = p.id AND x.invoice_id IS NULL AND x.advance_id IS NULL) un ON true
LEFT JOIN LATERAL (SELECT sum(x.amount) AS amount FROM labour_attendance x WHERE x.project_id = p.id) lab ON true
LEFT JOIN LATERAL (SELECT sum(x.taxable) AS taxable FROM expense x WHERE x.project_id = p.id AND x.approval = 'approved') ex ON true
LEFT JOIN LATERAL (SELECT nullif(sum(x.charge), 0) AS charge FROM site_stock_move x WHERE x.project_id = p.id) st ON true;
--> statement-breakpoint
CREATE OR REPLACE VIEW figures_contact AS
SELECT
  c.id,
  c.workspace_id,
  coalesce(inv.billed, 0)::numeric(14, 2) AS billed,
  coalesce(pay.cash, 0)::numeric(14, 2) AS received,
  coalesce(inv.due, 0)::numeric(14, 2) AS due,
  coalesce(inv.overdue_count, 0)::int AS overdue_invoices,
  greatest(coalesce(adv.balance, 0), 0)::numeric(14, 2) AS advance_unused,
  -- Project money not on any invoice yet.
  coalesce(un.cash, 0)::numeric(14, 2) AS unapplied
FROM contact c
LEFT JOIN LATERAL (
  SELECT sum(CASE WHEN f.kind = 'retainer' THEN f.due ELSE f.billed END) AS billed, sum(f.due) AS due, count(*) FILTER (WHERE f.overdue) AS overdue_count
  FROM figures_invoice f LEFT JOIN project pr ON pr.id = f.project_id WHERE coalesce(f.contact_id, pr.contact_id) = c.id
) inv ON true
LEFT JOIN LATERAL (SELECT sum(x.amount) AS cash FROM client_receipt x WHERE x.contact_id = c.id) pay ON true
LEFT JOIN LATERAL (SELECT sum(b.balance) AS balance FROM client_receipt x JOIN advance_balance b ON b.id = x.id WHERE x.src = 'a' AND x.contact_id = c.id) adv ON true
LEFT JOIN LATERAL (SELECT sum(x.amount) AS cash FROM client_receipt x WHERE x.src = 'p' AND x.invoice_id IS NULL AND x.contact_id = c.id) un ON true;
