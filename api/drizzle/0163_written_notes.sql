-- A note a person wrote is told apart from a line the app added by itself, so the inbox shows only the first kind.
ALTER TABLE lead_activity ADD COLUMN written boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE contact_activity ADD COLUMN written boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE deal_activity ADD COLUMN written boolean NOT NULL DEFAULT false;
--> statement-breakpoint
CREATE FUNCTION pg_temp.app_line(b text) RETURNS boolean LANGUAGE sql AS $$
  -- Each pattern is the whole of what the app writes, so a person's "Quotation is too high" stays theirs.
  SELECT b ~ '^(Site visit SV-[0-9]+ |Note from site visit SV-[0-9]+|Opted (out of|back in to) offers on |Can send campaigns: (Yes|No)$|Agreed to [^\n]*(\.|”)|Asked not to be contacted\.|Document ".*" .*sent to |Client link for ".*" |Updated from an import \(|From .*, row [0-9]+:|Converted to deal D-[0-9]+|Added to the sequence “|Sequence “|Booked “.*” online|Quotation [^ ]*[0-9]+( v[0-9]+)? (started|sent to the client|accepted by the client|rejected by the client)|Question on quotation [^ ]*[0-9]+|Project P-[0-9]+ started|Payment received ₹[0-9]|Refunded ₹[0-9]|Restored (from the archive|after being deleted)|Archived$|Asked for approval to move to |(Approved|Did not approve) the move to |Withdrew the request to move to |(WhatsApp|Instagram|Messenger) chat with .* added here$)' OR b ~ ' \(client\) (approved|asked for changes on) "'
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
