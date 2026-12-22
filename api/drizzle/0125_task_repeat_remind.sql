ALTER TABLE "task" ADD COLUMN "recurrence" jsonb;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "remind_before" integer;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "reminder_sent_at" timestamp with time zone;