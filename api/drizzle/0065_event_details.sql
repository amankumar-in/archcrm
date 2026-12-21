ALTER TABLE "calendar_event" ADD COLUMN "recurrence_interval" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "recurrence_days" integer[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "recurrence_count" integer;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "show_as" text DEFAULT 'busy' NOT NULL;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "visibility" text DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "time_zone" text DEFAULT 'Asia/Kolkata' NOT NULL;--> statement-breakpoint
ALTER TABLE "calendar_event" ADD COLUMN "reminders" integer[] DEFAULT '{}' NOT NULL;