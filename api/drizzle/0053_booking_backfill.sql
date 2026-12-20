-- One-time repair of bookings made before quotations stored their lead (Round 29): link each booked project
-- and accepted quotation to its lead and a booked deal, and rename records left with the default "Quotation".
DO $$
DECLARE
  p record;
  l record;
  d_id uuid;
  won uuid;
  pipe uuid;
  next_no integer;
BEGIN
  -- Quotations without a lead: the lead with the client's phone in the same firm.
  UPDATE quotation q SET lead_id = x.id
  FROM lead x
  WHERE q.lead_id IS NULL AND q.deal_id IS NULL AND q.client_phone IS NOT NULL AND x.workspace_id = q.workspace_id AND x.phone = q.client_phone;

  FOR p IN SELECT * FROM project WHERE deal_id IS NULL LOOP
    SELECT x.* INTO l FROM lead x
    WHERE x.workspace_id = p.workspace_id
      AND (x.id = p.lead_id
        OR x.id IN (SELECT lead_id FROM quotation WHERE project_id = p.id AND lead_id IS NOT NULL)
        OR (p.client_phone IS NOT NULL AND x.phone = p.client_phone))
    ORDER BY (x.id = p.lead_id) DESC, x.created_at DESC
    LIMIT 1;
    IF NOT FOUND THEN CONTINUE; END IF;
    SELECT id INTO d_id FROM deal WHERE lead_id = l.id ORDER BY created_at DESC LIMIT 1;
    IF d_id IS NULL THEN
      SELECT id INTO pipe FROM pipeline WHERE workspace_id = p.workspace_id ORDER BY position, created_at LIMIT 1;
      SELECT id INTO won FROM pipeline_stage WHERE pipeline_id = pipe AND kind = 'won' ORDER BY position LIMIT 1;
      IF pipe IS NULL OR won IS NULL THEN CONTINUE; END IF;
      SELECT coalesce(max(number), 0) + 1 INTO next_no FROM deal WHERE workspace_id = p.workspace_id;
      INSERT INTO deal (workspace_id, number, name, lead_id, contact_id, pipeline_id, stage_id, value, advance_amount, booked_on, closed_at, owner_id, created_by, notes)
      VALUES (
        p.workspace_id, next_no,
        CASE WHEN p.name = 'Quotation' THEN l.name || coalesce(' – ' || l.locality, '') ELSE p.name END,
        l.id, coalesce(p.contact_id, l.contact_id), pipe, won, p.contract_value,
        coalesce((SELECT sum(amount) FROM project_payment WHERE project_id = p.id AND note ILIKE 'booking advance%'), 0),
        coalesce(p.start_date, p.created_at::date), now(), coalesce(p.manager_id, l.owner_id), p.created_by,
        'Linked from the project booked before deals were made automatically'
      )
      RETURNING id INTO d_id;
    END IF;
    UPDATE project SET deal_id = d_id, lead_id = coalesce(lead_id, l.id), contact_id = coalesce(contact_id, l.contact_id) WHERE id = p.id;
    UPDATE quotation SET deal_id = d_id, lead_id = coalesce(lead_id, l.id) WHERE deal_id IS NULL AND (project_id = p.id OR lead_id = l.id);
    UPDATE lead SET status = 'converted', next_follow_up_at = NULL WHERE id = l.id AND status <> 'converted';
    UPDATE site_visit SET deal_id = d_id WHERE lead_id = l.id AND deal_id IS NULL;
  END LOOP;

  -- Records named after the quotation's default subject take the client's name and place instead.
  UPDATE deal d SET name = x.name || coalesce(' – ' || x.locality, '')
  FROM lead x WHERE d.name = 'Quotation' AND x.id = d.lead_id;
  UPDATE project SET name = client_name || ' – interiors' WHERE name = 'Quotation';
  UPDATE quotation SET title = client_name || ' – quotation' WHERE title = 'Quotation' AND status <> 'draft';
END $$;
