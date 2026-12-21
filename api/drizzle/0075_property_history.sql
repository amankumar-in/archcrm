CREATE TABLE "property_change" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_type" text NOT NULL,
	"record_id" uuid NOT NULL,
	"property" text NOT NULL,
	"old_value" text,
	"new_value" text,
	"source" text DEFAULT 'record' NOT NULL,
	"changed_by" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "archived_by" text;--> statement-breakpoint
ALTER TABLE "contact" ADD COLUMN "archived_by" text;--> statement-breakpoint
ALTER TABLE "property_change" ADD CONSTRAINT "property_change_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_change" ADD CONSTRAINT "property_change_changed_by_user_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "property_change_record_idx" ON "property_change" USING btree ("record_id","changed_at");--> statement-breakpoint
ALTER TABLE "contact" ADD CONSTRAINT "contact_archived_by_user_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;