ALTER TABLE "quotation" ADD COLUMN "client_email" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "site_address" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "scope" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "discount_type" text DEFAULT 'percent' NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "discount_value" numeric(14, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "adjustment" numeric(14, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "signed_name" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "signature" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "signed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "details" text;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "length_ft" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "width_ft" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "optional" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "selected" boolean DEFAULT true NOT NULL;