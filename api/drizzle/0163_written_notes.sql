-- A note a person wrote is told apart from a line the app added by itself, so the inbox shows only the first kind.
ALTER TABLE lead_activity ADD COLUMN written boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE contact_activity ADD COLUMN written boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE deal_activity ADD COLUMN written boolean NOT NULL DEFAULT false;
--> statement-breakpoint
CREATE FUNCTION pg_temp.app_line(b text) RETURNS boolean LANGUAGE sql AS $$
  SELECT b ~ '^(Site visit SV-|Opted (out|back)|Can send campaigns|Included in |Taken out of |Agreed to |Asked not to be contacted|Document "|Client link for "|Updated from an import|From .*, row [0-9]+:|Converted to |Added to the sequence|Sequence “|Booked “|Chat |Quotation |Question on quotation |Project P-|Payment received |Refunded |Restored |Archived$|Asked for approval |Approved the move |Did not approve |Withdrew the request |Note from site visit )' OR b ~ ' \(client\) (approved|asked for changes)'
$$;
--> statement-breakpoint
UPDATE lead_activity SET written = true WHERE type = 'note' AND created_by IS NOT NULL AND NOT pg_temp.app_line(body);
--> statement-breakpoint
UPDATE contact_activity SET written = true WHERE type = 'note' AND created_by IS NOT NULL AND NOT pg_temp.app_line(body);
--> statement-breakpoint
UPDATE deal_activity SET written = true WHERE type = 'note' AND created_by IS NOT NULL AND NOT pg_temp.app_line(body);
--> statement-breakpoint
-- WhatsApp messages written on a lead in the pipeline were kept where the inbox does not look. They were opened, never sent from here.
WITH moved AS (DELETE FROM deal_activity a USING deal d WHERE d.id = a.deal_id AND d.lead_id IS NOT NULL AND a.type = 'whatsapp' RETURNING a.id, a.workspace_id, d.lead_id, a.body, a.created_by, a.created_at)
INSERT INTO lead_activity (id, workspace_id, lead_id, type, body, outcome, created_by, created_at) SELECT id, workspace_id, lead_id, 'whatsapp', body, 'opened', created_by, created_at FROM moved;
