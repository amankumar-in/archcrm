ALTER TABLE "task" DROP CONSTRAINT "task_lead_id_lead_id_fk";
--> statement-breakpoint
ALTER TABLE "task" DROP CONSTRAINT "task_deal_id_deal_id_fk";
--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "project_id" uuid;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "stage_id" uuid;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "project_id" uuid;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "project_id" uuid;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "project_id" uuid;--> statement-breakpoint
ALTER TABLE "site_visit" ADD CONSTRAINT "site_visit_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_stage_id_project_stage_id_fk" FOREIGN KEY ("stage_id") REFERENCES "public"."project_stage"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_deal_id_deal_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deal"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD CONSTRAINT "calendar_event_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Backfill the spine: records on a converted lead get its deal; records on a deal or lead that became a project get the project.
UPDATE "site_visit" v SET "deal_id" = d.id FROM "deal" d WHERE v."deal_id" IS NULL AND v."lead_id" = d."lead_id";--> statement-breakpoint
UPDATE "document" x SET "deal_id" = d.id FROM "deal" d WHERE x."deal_id" IS NULL AND x."lead_id" = d."lead_id";--> statement-breakpoint
UPDATE "calendar_event" x SET "deal_id" = d.id FROM "deal" d WHERE x."deal_id" IS NULL AND x."lead_id" = d."lead_id";--> statement-breakpoint
UPDATE "task" x SET "deal_id" = d.id FROM "deal" d WHERE x."deal_id" IS NULL AND x."lead_id" = d."lead_id";--> statement-breakpoint
UPDATE "site_visit" x SET "project_id" = p.id FROM "project" p WHERE x."project_id" IS NULL AND ((p."deal_id" IS NOT NULL AND x."deal_id" = p."deal_id") OR (p."lead_id" IS NOT NULL AND x."lead_id" = p."lead_id"));--> statement-breakpoint
UPDATE "document" x SET "project_id" = p.id FROM "project" p WHERE x."project_id" IS NULL AND ((p."deal_id" IS NOT NULL AND x."deal_id" = p."deal_id") OR (p."lead_id" IS NOT NULL AND x."lead_id" = p."lead_id"));--> statement-breakpoint
UPDATE "calendar_event" x SET "project_id" = p.id FROM "project" p WHERE x."project_id" IS NULL AND ((p."deal_id" IS NOT NULL AND x."deal_id" = p."deal_id") OR (p."lead_id" IS NOT NULL AND x."lead_id" = p."lead_id"));--> statement-breakpoint
UPDATE "quotation" x SET "project_id" = p.id FROM "project" p WHERE x."project_id" IS NULL AND p."deal_id" IS NOT NULL AND x."deal_id" = p."deal_id";
