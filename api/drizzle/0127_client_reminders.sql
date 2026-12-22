CREATE TABLE "client_reminder_sent" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"record_type" text NOT NULL,
	"record_id" uuid NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"hours" integer NOT NULL,
	"channel" text NOT NULL,
	"error" text,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "client_reminders" jsonb;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "no_client_reminder" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "no_client_reminder" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "client_reminder_once_idx" ON "client_reminder_sent" USING btree ("record_type","record_id","start_at","hours");