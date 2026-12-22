DROP INDEX "record_layout_idx";--> statement-breakpoint
ALTER TABLE "saved_view" ADD COLUMN "shared_with" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "record_layout" ADD COLUMN "pipeline_id" uuid;--> statement-breakpoint
ALTER TABLE "record_layout" ADD COLUMN "sections" jsonb;--> statement-breakpoint
ALTER TABLE "record_layout" ADD CONSTRAINT "record_layout_pipeline_id_pipeline_id_fk" FOREIGN KEY ("pipeline_id") REFERENCES "public"."pipeline"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "record_layout_pipeline_idx" ON "record_layout" USING btree ("workspace_id","object","role_key","pipeline_id") WHERE pipeline_id is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "record_layout_idx" ON "record_layout" USING btree ("workspace_id","object","role_key") WHERE pipeline_id is null;--> statement-breakpoint
-- The firm's own fields are now listed as "custom.key", so they can't be mistaken for a standard field.
UPDATE "record_layout" l SET "hidden" = (
  SELECT coalesce(array_agg(CASE WHEN EXISTS (SELECT 1 FROM "custom_field" f WHERE f."workspace_id" = l."workspace_id" AND f."object" = l."object" AND f."key" = k) THEN 'custom.' || k ELSE k END), '{}')
  FROM unnest(l."hidden") k
);
