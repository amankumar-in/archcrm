-- The sponsor's stages (New, Qualified/Contacted, Prospect, Site visit, Quotation, Won, Lost) for pipelines nobody has
-- changed: exactly the four starting stages before Booked. Leads are moved before an emptied stage is removed.
DO $$
DECLARE p record; prospect uuid; visit uuid; quoted uuid;
BEGIN
  FOR p IN
    SELECT s.pipeline_id AS id FROM pipeline_stage s WHERE s.kind = 'open'
    GROUP BY s.pipeline_id HAVING array_agg(s.name ORDER BY s.position) = ARRAY['Site visit', 'Design brief', 'Quotation sent', 'Negotiation']
  LOOP
    SELECT id INTO visit FROM pipeline_stage WHERE pipeline_id = p.id AND name = 'Site visit';
    SELECT id INTO quoted FROM pipeline_stage WHERE pipeline_id = p.id AND name = 'Quotation sent';
    UPDATE pipeline_stage SET position = position + 1 WHERE pipeline_id = p.id;
    INSERT INTO pipeline_stage (pipeline_id, name, probability, kind, position)
      VALUES (p.id, 'Prospect', 10, 'open', 0) RETURNING id INTO prospect;
    UPDATE deal SET stage_id = visit WHERE stage_id IN (SELECT id FROM pipeline_stage WHERE pipeline_id = p.id AND name = 'Design brief');
    UPDATE deal SET stage_id = quoted WHERE stage_id IN (SELECT id FROM pipeline_stage WHERE pipeline_id = p.id AND name = 'Negotiation');
    DELETE FROM pipeline_stage WHERE pipeline_id = p.id AND name IN ('Design brief', 'Negotiation');
    
  END LOOP;
END $$;
