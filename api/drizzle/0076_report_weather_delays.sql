ALTER TABLE "project_report" ADD COLUMN "weather" text;--> statement-breakpoint
ALTER TABLE "project_report" ADD COLUMN "delays" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "project_report" ADD COLUMN "visitors" text;--> statement-breakpoint
ALTER TABLE "project_report" ADD COLUMN "shared_with_client" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "project_report" ADD COLUMN "completed_by" text;--> statement-breakpoint
ALTER TABLE "project_report" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "project_report" ADD CONSTRAINT "project_report_completed_by_user_id_fk" FOREIGN KEY ("completed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;