ALTER TABLE "questionnaire" ADD COLUMN "designer_id" text;--> statement-breakpoint
ALTER TABLE "questionnaire" ADD CONSTRAINT "questionnaire_designer_id_user_id_fk" FOREIGN KEY ("designer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- A typed designer's name that is a team member's becomes that person.
UPDATE questionnaire q SET designer_id = m.user_id
FROM membership m JOIN "user" u ON u.id = m.user_id
WHERE m.workspace_id = q.workspace_id AND lower(trim(u.name)) = lower(trim(q.designer_name));
--> statement-breakpoint
-- What was typed in the old team-only box is kept as a note on the lead, with a name that matched nobody.
INSERT INTO lead_activity (workspace_id, lead_id, type, body, written, created_by, created_at)
SELECT q.workspace_id, q.lead_id, 'note', concat_ws(E'\n', 'From the design questionnaire', CASE WHEN q.designer_id IS NULL AND trim(q.designer_name) <> '' THEN 'Designer: ' || q.designer_name END, nullif(trim(q.internal_notes), '')), true, q.updated_by, q.updated_at
FROM questionnaire q WHERE q.lead_id IS NOT NULL AND (nullif(trim(q.internal_notes), '') IS NOT NULL OR (q.designer_id IS NULL AND nullif(trim(q.designer_name), '') IS NOT NULL));
--> statement-breakpoint
INSERT INTO deal_activity (workspace_id, deal_id, type, body, written, created_by, created_at)
SELECT q.workspace_id, q.deal_id, 'note', concat_ws(E'\n', 'From the design questionnaire', CASE WHEN q.designer_id IS NULL AND trim(q.designer_name) <> '' THEN 'Designer: ' || q.designer_name END, nullif(trim(q.internal_notes), '')), true, q.updated_by, q.updated_at
FROM questionnaire q WHERE q.deal_id IS NOT NULL AND (nullif(trim(q.internal_notes), '') IS NOT NULL OR (q.designer_id IS NULL AND nullif(trim(q.designer_name), '') IS NOT NULL));
