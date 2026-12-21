ALTER TABLE "workspace" ADD COLUMN "payu_key" text;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "payu_salt" text;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "payu_mode" text DEFAULT 'live' NOT NULL;