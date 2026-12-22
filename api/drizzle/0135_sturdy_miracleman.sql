CREATE TABLE "ad_label" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"raw" text NOT NULL,
	"name" text NOT NULL,
	"service" text
);
--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "ad" jsonb;--> statement-breakpoint
ALTER TABLE "ad_label" ADD CONSTRAINT "ad_label_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ad_label_raw_idx" ON "ad_label" USING btree ("workspace_id","kind","raw");