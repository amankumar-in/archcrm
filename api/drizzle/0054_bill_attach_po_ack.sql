ALTER TABLE "purchase_bill" ADD COLUMN "attachment_key" text;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "attachment_name" text;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "attachment_type" text;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD COLUMN "acknowledged_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD COLUMN "acknowledged_by" text;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD COLUMN "vendor_delivery_date" date;