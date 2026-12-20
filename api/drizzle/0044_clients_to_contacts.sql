-- Every client on a deal, project or invoice is a contact (HubSpot keeps one record per person).
-- Older records made before conversions created contacts are linked or given a contact here.
DO $$
DECLARE
  r record;
  cid uuid;
  num int;
BEGIN
  -- Leads that became deals but have no contact.
  FOR r IN SELECT l.* FROM lead l JOIN deal d ON d.lead_id = l.id WHERE l.contact_id IS NULL LOOP
    SELECT c.id INTO cid FROM contact c WHERE c.workspace_id = r.workspace_id AND r.phone IS NOT NULL AND (c.phone = r.phone OR c.alt_phone = r.phone) LIMIT 1;
    IF cid IS NULL THEN
      SELECT coalesce(max(number), 0) + 1 INTO num FROM contact WHERE workspace_id = r.workspace_id;
      INSERT INTO contact (workspace_id, number, type, name, phone, email, city, owner_id, created_by)
      VALUES (r.workspace_id, num, 'client', r.name, r.phone, r.email, r.city, r.owner_id, r.owner_id) RETURNING id INTO cid;
    END IF;
    UPDATE lead SET contact_id = cid WHERE id = r.id;
  END LOOP;

  UPDATE deal d SET contact_id = l.contact_id FROM lead l WHERE d.lead_id = l.id AND d.contact_id IS NULL AND l.contact_id IS NOT NULL;
  UPDATE project p SET contact_id = d.contact_id FROM deal d WHERE p.deal_id = d.id AND p.contact_id IS NULL AND d.contact_id IS NOT NULL;
  UPDATE invoice i SET contact_id = p.contact_id FROM project p WHERE i.project_id = p.id AND i.contact_id IS NULL AND p.contact_id IS NOT NULL;
  UPDATE invoice i SET contact_id = d.contact_id FROM deal d WHERE i.deal_id = d.id AND i.contact_id IS NULL AND d.contact_id IS NOT NULL;

  -- Projects and invoices that still name a client with no contact: match by name, or add the client.
  FOR r IN
    SELECT DISTINCT workspace_id, name FROM (
      SELECT workspace_id, client_name AS name FROM project WHERE contact_id IS NULL
      UNION SELECT workspace_id, client_name FROM invoice WHERE contact_id IS NULL
    ) x WHERE name IS NOT NULL AND trim(name) <> ''
  LOOP
    SELECT c.id INTO cid FROM contact c WHERE c.workspace_id = r.workspace_id AND lower(c.name) = lower(r.name) LIMIT 1;
    IF cid IS NULL THEN
      SELECT coalesce(max(number), 0) + 1 INTO num FROM contact WHERE workspace_id = r.workspace_id;
      INSERT INTO contact (workspace_id, number, type, name) VALUES (r.workspace_id, num, 'client', r.name) RETURNING id INTO cid;
    END IF;
    UPDATE project SET contact_id = cid WHERE workspace_id = r.workspace_id AND contact_id IS NULL AND client_name = r.name;
    UPDATE invoice SET contact_id = cid WHERE workspace_id = r.workspace_id AND contact_id IS NULL AND client_name = r.name;
  END LOOP;
END $$;
