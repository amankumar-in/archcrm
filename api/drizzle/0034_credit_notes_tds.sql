ALTER TABLE "project_payment" ADD COLUMN "tds" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "credit_for_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice_payment" ADD COLUMN "tds" numeric(14, 2) DEFAULT 0 NOT NULL;