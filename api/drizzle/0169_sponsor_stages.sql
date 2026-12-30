-- The sponsor's stages, New, Qualified/Contacted, Prospect, Site visit, Quotation, Won, Lost, for every pipeline that
-- grew from the old starting one (it has "Site visit" and "Quotation sent"). Leads are moved before a stage goes.
DO $$
DECLARE p record; visit uuid; quoted uuid;
BEGIN
  FOR p IN
    SELECT DISTINCT a.pipeline_id AS id FROM pipeline_stage a JOIN pipeline_stage b ON b.pipeline_id = a.pipeline_id
    WHERE a.name = 'Site visit' AND a.kind = 'open' AND b.name IN ('Quotation sent', 'Quotation') AND b.kind = 'open'
  LOOP
    SELECT id INTO visit FROM pipeline_stage WHERE pipeline_id = p.id AND name = 'Site visit' LIMIT 1;
    SELECT id INTO quoted FROM pipeline_stage WHERE pipeline_id = p.id AND name IN ('Quotation sent', 'Quotation') LIMIT 1;
    UPDATE deal SET stage_id = visit WHERE stage_id IN (SELECT id FROM pipeline_stage WHERE pipeline_id = p.id AND name IN ('Design brief', 'Concept and 3D'));
    UPDATE deal SET stage_id = quoted WHERE stage_id IN (SELECT id FROM pipeline_stage WHERE pipeline_id = p.id AND name IN ('Negotiation', 'Commercial', 'Deal') AND kind = 'open');
    DELETE FROM pipeline_stage WHERE pipeline_id = p.id AND kind = 'open' AND name IN ('Design brief', 'Concept and 3D', 'Negotiation', 'Commercial', 'Deal');
    UPDATE pipeline_stage SET name = 'Quotation' WHERE id = quoted;
    UPDATE pipeline_stage SET name = 'Won' WHERE pipeline_id = p.id AND kind = 'won' AND name = 'Booked';
    IF NOT EXISTS (SELECT 1 FROM pipeline_stage WHERE pipeline_id = p.id AND name = 'Prospect') THEN
      INSERT INTO pipeline_stage (pipeline_id, name, probability, kind, position) VALUES (p.id, 'Prospect', 10, 'open', -1);
    END IF;
    -- Prospect first, then the site visit and the quotation, then anything of the organization's own, then Won and Lost.
    WITH ordered AS (
      SELECT id, row_number() OVER (ORDER BY CASE WHEN kind = 'won' THEN 3 WHEN kind = 'lost' THEN 4 WHEN name = 'Prospect' THEN 0 WHEN name = 'Site visit' THEN 1 ELSE 2 END, position) - 1 AS n
      FROM pipeline_stage WHERE pipeline_id = p.id
    ) UPDATE pipeline_stage s SET position = o.n FROM ordered o WHERE s.id = o.id;
  END LOOP;
END $$;
