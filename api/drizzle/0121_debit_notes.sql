-- Debit notes are collected like tax invoices: billed, due and overdue include them.
CREATE OR REPLACE VIEW figures_invoice AS
SELECT
  i.id,
  i.workspace_id,
  i.kind,
  i.status,
  i.contact_id,
  i.project_id,
  coalesce(i.deal_id, p.deal_id) AS deal_id,
  i.due_date,
  CASE WHEN i.kind IN ('tax', 'retainer', 'debit_note') AND i.status NOT IN ('draft', 'void', 'pending_approval') THEN i.total ELSE 0 END::numeric(14, 2) AS billed,
  (coalesce(pp.cash, 0) + coalesce(ip.cash, 0))::numeric(14, 2) AS received,
  coalesce(cn.credited, 0)::numeric(14, 2) AS credited,
  CASE
    WHEN i.kind IN ('tax', 'retainer', 'debit_note') AND i.status IN ('issued', 'partly_paid')
      THEN greatest(i.total - coalesce(pp.cash, 0) - coalesce(ip.cash, 0) - coalesce(cn.credited, 0), 0)
    ELSE 0
  END::numeric(14, 2) AS due,
  (i.kind IN ('tax', 'retainer', 'debit_note') AND i.status IN ('issued', 'partly_paid') AND i.due_date < (now() AT TIME ZONE 'Asia/Kolkata')::date
    AND i.total - coalesce(pp.cash, 0) - coalesce(ip.cash, 0) - coalesce(cn.credited, 0) > 0.005) AS overdue
FROM invoice i
LEFT JOIN project p ON p.id = i.project_id
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x WHERE x.invoice_id = i.id) pp ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM invoice_payment x WHERE x.invoice_id = i.id) ip ON true
LEFT JOIN LATERAL (SELECT sum(c.total) AS credited FROM invoice c WHERE c.credit_for_id = i.id AND c.kind = 'credit_note' AND c.status NOT IN ('draft', 'void')) cn ON true;
