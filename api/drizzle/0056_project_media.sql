ALTER TABLE "project" ADD COLUMN "cover_photo_id" uuid;--> statement-breakpoint
ALTER TABLE "project_photo" ADD COLUMN "kind" text DEFAULT 'photo' NOT NULL;--> statement-breakpoint
ALTER TABLE "project_photo" ADD COLUMN "room" text;--> statement-breakpoint
ALTER TABLE "project_photo" ADD COLUMN "stage_id" uuid;--> statement-breakpoint
ALTER TABLE "project_photo" ADD COLUMN "phase" text;