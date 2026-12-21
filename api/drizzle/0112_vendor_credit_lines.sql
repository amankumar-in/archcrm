ALTER TABLE "vendor_credit" ADD COLUMN "bill_id" uuid;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD COLUMN "reason" text;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD COLUMN "items" jsonb;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD COLUMN "taxable" numeric(14, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD COLUMN "cgst" numeric(14, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD COLUMN "sgst" numeric(14, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD COLUMN "igst" numeric(14, 2) DEFAULT 0 NOT NULL;