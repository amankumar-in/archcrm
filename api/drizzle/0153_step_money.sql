-- Money belongs to the payment step it was received for. Each receipt now says which invoice it sits on, and whether it
-- paid for extra work (a quotation made after the project started), which is no part of the payment schedule.
CREATE OR REPLACE VIEW project_receipt AS
SELECT r.project_id, r.src, r.id, r.milestone_id, r.received_on, r.created_at, r.amount, r.invoice_id,
  coalesce((SELECT i.milestone_id IS NULL AND q.created_at > p.created_at FROM invoice i JOIN quotation q ON q.id = i.quotation_id JOIN project p ON p.id = r.project_id WHERE i.id = r.invoice_id), false) AS extra
FROM (
  SELECT x.project_id, 'p'::text AS src, x.id, x.milestone_id, x.received_on, x.created_at, (x.amount + x.tds + x.bank_charges)::numeric(14, 2) AS amount, x.invoice_id
  FROM project_payment x WHERE x.advance_id IS NULL
  UNION ALL
  SELECT i.project_id, 'i'::text, x.id, i.milestone_id, x.received_on, x.created_at, (x.amount + x.tds + x.bank_charges)::numeric(14, 2), i.id
  FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id
  WHERE i.project_id IS NOT NULL AND x.advance_id IS NULL AND NOT EXISTS (SELECT 1 FROM customer_advance a WHERE a.retainer_id = x.invoice_id)
  UNION ALL
  SELECT i.project_id, 'a'::text, a.id, i.milestone_id, a.received_on, a.created_at, (x.amount + x.tds + x.bank_charges)::numeric(14, 2), i.id
  FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id JOIN customer_advance a ON a.id = x.advance_id
  WHERE i.project_id IS NOT NULL
  UNION ALL
  SELECT x.project_id, 'a'::text, a.id, x.milestone_id, a.received_on, a.created_at, (x.amount + x.tds + x.bank_charges)::numeric(14, 2), x.invoice_id
  FROM project_payment x JOIN customer_advance a ON a.id = x.advance_id
  WHERE x.invoice_id IS NOT NULL
  UNION ALL
  SELECT r.project_id, 'a'::text, r.id, NULL::uuid, r.received_on, r.created_at, (r.amount - e.elsewhere)::numeric(14, 2), r.invoice_id
  FROM client_receipt r
  CROSS JOIN LATERAL (
    SELECT coalesce((SELECT sum(x.amount + x.tds + x.bank_charges) FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id WHERE x.advance_id = r.id AND i.project_id IS NOT NULL), 0)
      + coalesce((SELECT sum(x.amount + x.tds + x.bank_charges) FROM project_payment x WHERE x.advance_id = r.id AND x.invoice_id IS NOT NULL), 0) AS elsewhere
  ) e
  WHERE r.src = 'a' AND r.project_id IS NOT NULL AND r.amount - e.elsewhere > 0
) r;
