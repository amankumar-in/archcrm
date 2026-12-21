ALTER TABLE "workspace" ADD COLUMN "lead_response_minutes" integer;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "lead_response_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "response_late_at" timestamp with time zone;