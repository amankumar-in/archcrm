ALTER TABLE "workspace" ADD COLUMN "deal_value_includes_gst" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "reminder_minutes" integer;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "recurrence" text;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "recurrence_until" date;