CREATE TABLE "saas_coupon" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"percent_off" integer NOT NULL,
	"valid_until" timestamp with time zone,
	"max_uses" integer,
	"uses" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saas_coupon_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "saas_invoice" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"number" text NOT NULL,
	"plan" text NOT NULL,
	"cycle" text NOT NULL,
	"seats" integer NOT NULL,
	"buyer_name" text NOT NULL,
	"buyer_gstin" text,
	"buyer_state" text,
	"taxable" numeric(14, 2) NOT NULL,
	"cgst" numeric(14, 2) DEFAULT 0 NOT NULL,
	"sgst" numeric(14, 2) DEFAULT 0 NOT NULL,
	"igst" numeric(14, 2) DEFAULT 0 NOT NULL,
	"total" numeric(14, 2) NOT NULL,
	"coupon_code" text,
	"razorpay_payment_id" text,
	"period_start" timestamp with time zone,
	"period_end" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saas_invoice_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "billing_status" text DEFAULT 'trialing' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "billing_cycle" text;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "razorpay_subscription_id" text;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "current_period_end" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "past_due_since" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "saas_invoice_ws_idx" ON "saas_invoice" USING btree ("workspace_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "saas_invoice_payment_idx" ON "saas_invoice" USING btree ("razorpay_payment_id");