ALTER TABLE "site_room" ADD COLUMN "in_carpet" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "result" text;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "landmark" text;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "gate_note" text;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "bhk" text;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "super_built_up_sqft" numeric(10, 2);