ALTER TABLE "project_payment" ADD COLUMN "deposit_to" text;--> statement-breakpoint
ALTER TABLE "project_payment" ADD COLUMN "bank_charges" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "viewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "written_off_on" date;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "write_off_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "write_off_reason" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "expected_payment_date" date;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "reminder_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoice_payment" ADD COLUMN "bank_charges" numeric(14, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice_payment" ADD COLUMN "deposit_to" text;