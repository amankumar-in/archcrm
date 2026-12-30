CREATE TABLE "design_list" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"lead_id" uuid,
	"deal_id" uuid,
	"lines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"handed_over_at" timestamp with time zone,
	"handed_over_by" text,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "design_snapshot" jsonb;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "product" text;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "design_line_id" text;--> statement-breakpoint
ALTER TABLE "design_list" ADD CONSTRAINT "design_list_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_list" ADD CONSTRAINT "design_list_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_list" ADD CONSTRAINT "design_list_deal_id_deal_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_list" ADD CONSTRAINT "design_list_handed_over_by_user_id_fk" FOREIGN KEY ("handed_over_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_list" ADD CONSTRAINT "design_list_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "design_list_lead_idx" ON "design_list" USING btree ("lead_id");--> statement-breakpoint
CREATE UNIQUE INDEX "design_list_deal_idx" ON "design_list" USING btree ("deal_id");--> statement-breakpoint
-- Designers no longer make quotations. Only the ready-made role is changed; a firm that edited it keeps its own.
UPDATE "role" SET "permissions" = array_remove(array_remove(array_remove("permissions", 'quotations.view'), 'quotations.create'), 'quotations.edit'), "description" = 'Prepares designs and their material lists, and measures on site. No prices.'
WHERE "key" = 'designer' AND "permissions" @> ARRAY['leads.view','contacts.view','deals.view','site_visits.view','site_visits.create','site_visits.edit','quotations.view','quotations.create','quotations.edit','projects.view','projects.create','projects.edit','tasks.view','tasks.create','tasks.edit','tasks.delete','calendar.view','calendar.create','calendar.edit','calendar.delete','documents.view','documents.create','documents.edit']::text[] AND "permissions" <@ ARRAY['leads.view','contacts.view','deals.view','site_visits.view','site_visits.create','site_visits.edit','quotations.view','quotations.create','quotations.edit','projects.view','projects.create','projects.edit','tasks.view','tasks.create','tasks.edit','tasks.delete','calendar.view','calendar.create','calendar.edit','calendar.delete','documents.view','documents.create','documents.edit']::text[];
