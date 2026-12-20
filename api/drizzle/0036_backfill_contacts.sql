-- Clients converted before contacts existed: give each one a contact, matched by phone, and link the lead, its deals and projects.
WITH need AS (
  SELECT l.id AS lead_id, l.workspace_id, l.name, l.phone, l.email, l.city, l.owner_id, l.created_by,
    row_number() OVER (PARTITION BY l.workspace_id ORDER BY l.created_at) AS rn
  FROM lead l
  WHERE l.contact_id IS NULL
    AND (l.status = 'converted' OR EXISTS (SELECT 1 FROM deal d WHERE d.lead_id = l.id))
    AND NOT EXISTS (SELECT 1 FROM contact c WHERE c.workspace_id = l.workspace_id AND l.phone IS NOT NULL AND (c.phone = l.phone OR c.alt_phone = l.phone))
),
base AS (
  SELECT workspace_id, coalesce(max(number), 0) AS top FROM contact GROUP BY workspace_id
)
INSERT INTO contact (workspace_id, number, type, name, phone, email, city, owner_id, created_by)
SELECT n.workspace_id, coalesce(b.top, 0) + n.rn, 'client', n.name, n.phone, n.email, n.city, n.owner_id, n.created_by
FROM need n LEFT JOIN base b ON b.workspace_id = n.workspace_id;
--> statement-breakpoint
UPDATE lead l SET contact_id = c.id
FROM contact c
WHERE l.contact_id IS NULL AND c.workspace_id = l.workspace_id AND l.phone IS NOT NULL AND (c.phone = l.phone OR c.alt_phone = l.phone)
  AND (l.status = 'converted' OR EXISTS (SELECT 1 FROM deal d WHERE d.lead_id = l.id));
--> statement-breakpoint
UPDATE deal d SET contact_id = l.contact_id FROM lead l WHERE d.lead_id = l.id AND d.contact_id IS NULL AND l.contact_id IS NOT NULL;
--> statement-breakpoint
UPDATE project p SET contact_id = d.contact_id FROM deal d WHERE p.deal_id = d.id AND p.contact_id IS NULL AND d.contact_id IS NOT NULL;
