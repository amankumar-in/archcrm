-- A new version of the quotation a project was started from is the same job, not extra work. What tells them apart is when the
-- quotation's first version was made, not this version.
create or replace function quotation_began(ws uuid, num integer) returns timestamptz language sql stable as $$
  select min(created_at) from quotation where workspace_id = ws and number = num
$$;--> statement-breakpoint
create or replace view project_receipt as
 SELECT r.project_id,
    r.src,
    r.id,
    r.milestone_id,
    r.received_on,
    r.created_at,
    r.amount,
    r.invoice_id,
    COALESCE(( SELECT i.milestone_id IS NULL AND quotation_began(q.workspace_id, q.number) > p.created_at
           FROM invoice i
             JOIN quotation q ON q.id = i.quotation_id
             JOIN project p ON p.id = r.project_id
          WHERE i.id = r.invoice_id), false) AS extra
   FROM ( SELECT x.project_id,
            'p'::text AS src,
            x.id,
            x.milestone_id,
            x.received_on,
            x.created_at,
            (x.amount + x.tds + x.bank_charges)::numeric(14,2) AS amount,
            x.invoice_id
           FROM project_payment x
          WHERE x.advance_id IS NULL
        UNION ALL
         SELECT i.project_id,
            'i'::text AS text,
            x.id,
            i.milestone_id,
            x.received_on,
            x.created_at,
            (x.amount + x.tds + x.bank_charges)::numeric(14,2) AS "numeric",
            i.id
           FROM invoice_payment x
             JOIN invoice i ON i.id = x.invoice_id
          WHERE i.project_id IS NOT NULL AND x.advance_id IS NULL AND NOT (EXISTS ( SELECT 1
                   FROM customer_advance a
                  WHERE a.retainer_id = x.invoice_id))
        UNION ALL
         SELECT i.project_id,
            'a'::text AS text,
            a.id,
            i.milestone_id,
            a.received_on,
            a.created_at,
            (x.amount + x.tds + x.bank_charges)::numeric(14,2) AS "numeric",
            i.id
           FROM invoice_payment x
             JOIN invoice i ON i.id = x.invoice_id
             JOIN customer_advance a ON a.id = x.advance_id
          WHERE i.project_id IS NOT NULL
        UNION ALL
         SELECT x.project_id,
            'a'::text AS text,
            a.id,
            x.milestone_id,
            a.received_on,
            a.created_at,
            (x.amount + x.tds + x.bank_charges)::numeric(14,2) AS "numeric",
            x.invoice_id
           FROM project_payment x
             JOIN customer_advance a ON a.id = x.advance_id
          WHERE x.invoice_id IS NOT NULL
        UNION ALL
         SELECT r_1.project_id,
            'a'::text AS text,
            r_1.id,
            NULL::uuid AS uuid,
            r_1.received_on,
            r_1.created_at,
            (r_1.amount - e.elsewhere)::numeric(14,2) AS "numeric",
            r_1.invoice_id
           FROM client_receipt r_1
             CROSS JOIN LATERAL ( SELECT COALESCE(( SELECT sum(x.amount + x.tds + x.bank_charges) AS sum
                           FROM invoice_payment x
                             JOIN invoice i ON i.id = x.invoice_id
                          WHERE x.advance_id = r_1.id AND i.project_id IS NOT NULL), 0::numeric) + COALESCE(( SELECT sum(x.amount + x.tds + x.bank_charges) AS sum
                           FROM project_payment x
                          WHERE x.advance_id = r_1.id AND x.invoice_id IS NOT NULL), 0::numeric) AS elsewhere) e
          WHERE r_1.src = 'a'::text AND r_1.project_id IS NOT NULL AND (r_1.amount - e.elsewhere) > 0::numeric) r;--> statement-breakpoint
create or replace view figures_project as
 SELECT p.id,
    p.workspace_id,
    p.deal_id,
    p.contact_id,
    cv.v::numeric(14,2) AS contract,
    round(cv.v * COALESCE(q.taxable_share, 1::numeric / 1.18))::numeric(14,2) AS contract_before_gst,
    COALESCE(inv.billed, 0::numeric)::numeric(14,2) AS billed,
    COALESCE(inv.credited, 0::numeric)::numeric(14,2) AS credited,
    COALESCE(pay.cash, 0::numeric)::numeric(14,2) AS received,
    COALESCE(inv.due, 0::numeric)::numeric(14,2) AS due,
    COALESCE(inv.overdue_count, 0::bigint)::integer AS overdue_invoices,
        CASE
            WHEN p.status = 'cancelled'::text THEN 0::numeric
            WHEN cv.v IS NOT NULL THEN GREATEST(cv.v - COALESCE(inv.billed, 0::numeric) + COALESCE(inv.credited, 0::numeric), 0::numeric)
            ELSE NULL::numeric
        END::numeric(14,2) AS to_bill,
        CASE
            WHEN p.status = 'cancelled'::text THEN COALESCE(inv.billed, 0::numeric) - COALESCE(inv.credited, 0::numeric) - COALESCE(pay.cash, 0::numeric)
            WHEN cv.v IS NOT NULL THEN cv.v - COALESCE(pay.cash, 0::numeric)
            ELSE NULL::numeric
        END::numeric(14,2) AS balance,
    COALESCE(po.committed, 0::numeric)::numeric(14,2) AS purchases,
    COALESCE(po.orders, 0::bigint)::integer AS purchase_orders,
    COALESCE(b.billed, 0::numeric)::numeric(14,2) AS vendor_billed,
    COALESCE(b.paid, 0::numeric)::numeric(14,2) AS vendor_paid,
        CASE
            WHEN (COALESCE(po.bought, 0::bigint) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL OR st.charge IS NOT NULL) AND cv.v IS NOT NULL THEN round(cv.v * COALESCE(q.taxable_share, 1::numeric / 1.18)) - (COALESCE(po.committed, 0::numeric) + COALESCE(lab.amount, 0::numeric) + COALESCE(ex.taxable, 0::numeric) + COALESCE(st.charge, 0::numeric))
            ELSE NULL::numeric
        END::numeric(14,2) AS margin,
        CASE
            WHEN (COALESCE(po.bought, 0::bigint) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL OR st.charge IS NOT NULL) AND COALESCE(cv.v, 0::numeric) > 0::numeric THEN round(100::numeric * (round(cv.v * COALESCE(q.taxable_share, 1::numeric / 1.18)) - (COALESCE(po.committed, 0::numeric) + COALESCE(lab.amount, 0::numeric) + COALESCE(ex.taxable, 0::numeric) + COALESCE(st.charge, 0::numeric))) / NULLIF(round(cv.v * COALESCE(q.taxable_share, 1::numeric / 1.18)), 0::numeric), 1)
            ELSE NULL::numeric
        END::numeric(6,1) AS margin_pct,
    COALESCE(un.cash, 0::numeric)::numeric(14,2) AS unapplied,
    COALESCE(lab.amount, 0::numeric)::numeric(14,2) AS labour,
    COALESCE(ex.taxable, 0::numeric)::numeric(14,2) AS site_expenses,
    COALESCE(st.charge, 0::numeric)::numeric(14,2) AS warehouse_stock
   FROM project p
     LEFT JOIN LATERAL ( SELECT
                CASE
                    WHEN p.contract_value IS NULL THEN NULL::numeric
                    ELSE p.contract_value::numeric + COALESCE(( SELECT sum(round(co.amount * (1::numeric + co.gst_rate / 100::numeric))) AS sum
                       FROM change_order co
                      WHERE co.project_id = p.id AND co.status = 'approved'::text AND NOT (EXISTS ( SELECT 1
                               FROM quotation cq
                              WHERE cq.change_order_id = co.id AND cq.status = 'accepted'::text))), 0::numeric) + COALESCE(( SELECT sum(xq.total) AS sum
                       FROM quotation xq
                      WHERE xq.project_id = p.id AND xq.status = 'accepted'::text AND quotation_began(xq.workspace_id, xq.number) > p.created_at), 0::numeric)
                END AS v) cv ON true
     LEFT JOIN LATERAL ( SELECT qt.taxable / NULLIF(qt.total, 0::numeric) AS taxable_share
           FROM quotation qt
          WHERE qt.deal_id = p.deal_id AND qt.status = 'accepted'::text
          ORDER BY qt.version DESC
         LIMIT 1) q ON true
     LEFT JOIN LATERAL ( SELECT sum(
                CASE
                    WHEN f.kind = 'retainer'::text THEN f.due
                    ELSE f.billed
                END) AS billed,
            sum(f.credited) AS credited,
            sum(f.due) AS due,
            count(*) FILTER (WHERE f.overdue) AS overdue_count
           FROM figures_invoice f
          WHERE f.project_id = p.id) inv ON true
     LEFT JOIN LATERAL ( SELECT sum(x.amount) AS cash
           FROM project_receipt x
          WHERE x.project_id = p.id) pay ON true
     LEFT JOIN LATERAL ( SELECT sum(x.amount) AS committed,
            count(*) FILTER (WHERE x.kind = 'order'::text) AS orders,
            count(*) AS bought
           FROM project_cost x
          WHERE x.project_id = p.id AND (x.kind = ANY (ARRAY['order'::text, 'bill'::text]))) po ON true
     LEFT JOIN LATERAL ( SELECT sum(x.total) AS billed,
            sum(x.paid) AS paid
           FROM purchase_bill x
          WHERE x.project_id = p.id AND x.status <> 'void'::text) b ON true
     LEFT JOIN LATERAL ( SELECT sum(x.amount + x.tds + x.bank_charges) AS cash
           FROM project_payment x
          WHERE x.project_id = p.id AND x.invoice_id IS NULL AND x.advance_id IS NULL) un ON true
     LEFT JOIN LATERAL ( SELECT sum(x.amount) AS amount
           FROM labour_attendance x
          WHERE x.project_id = p.id) lab ON true
     LEFT JOIN LATERAL ( SELECT sum(x.taxable) AS taxable
           FROM expense x
          WHERE x.project_id = p.id AND x.approval = 'approved'::text) ex ON true
     LEFT JOIN LATERAL ( SELECT NULLIF(sum(x.charge), 0::numeric) AS charge
           FROM site_stock_move x
          WHERE x.project_id = p.id) st ON true;
