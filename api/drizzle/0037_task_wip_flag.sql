ALTER TABLE "task" ADD COLUMN "flagged" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "task_status" ADD COLUMN "wip_limit" integer;