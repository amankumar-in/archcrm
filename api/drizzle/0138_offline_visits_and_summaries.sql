CREATE TABLE "sent_change" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"path" text NOT NULL,
	"status" integer,
	"answer" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_visit_note" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"body" text NOT NULL,
	"activity_id" uuid,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "record_summary" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"lead_id" uuid,
	"deal_id" uuid,
	"project_id" uuid,
	"sources" text NOT NULL,
	"summary" text NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"note_keys" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "record_summary_one_record" CHECK (num_nonnulls("record_summary"."lead_id", "record_summary"."deal_id", "record_summary"."project_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "sent_change" ADD CONSTRAINT "sent_change_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sent_change" ADD CONSTRAINT "sent_change_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_visit_note" ADD CONSTRAINT "site_visit_note_visit_id_site_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."site_visit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_visit_note" ADD CONSTRAINT "site_visit_note_activity_id_lead_activity_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."lead_activity"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_visit_note" ADD CONSTRAINT "site_visit_note_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_summary" ADD CONSTRAINT "record_summary_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_summary" ADD CONSTRAINT "record_summary_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_summary" ADD CONSTRAINT "record_summary_deal_id_deal_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_summary" ADD CONSTRAINT "record_summary_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_summary" ADD CONSTRAINT "record_summary_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sent_change_created_idx" ON "sent_change" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "site_visit_note_visit_idx" ON "site_visit_note" USING btree ("visit_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "record_summary_lead_idx" ON "record_summary" USING btree ("lead_id","sources");--> statement-breakpoint
CREATE UNIQUE INDEX "record_summary_deal_idx" ON "record_summary" USING btree ("deal_id","sources");--> statement-breakpoint
CREATE UNIQUE INDEX "record_summary_project_idx" ON "record_summary" USING btree ("project_id","sources");--> statement-breakpoint
CREATE INDEX "record_summary_workspace_idx" ON "record_summary" USING btree ("workspace_id");