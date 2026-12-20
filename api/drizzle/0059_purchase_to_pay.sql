CREATE TABLE "expense" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"date" date NOT NULL,
	"project_id" uuid,
	"cost_code" text NOT NULL,
	"description" text NOT NULL,
	"vendor_id" uuid,
	"vendor_name" text,
	"vendor_gstin" text,
	"invoice_number" text,
	"amount" numeric(14, 2) NOT NULL,
	"gst_rate" numeric(5, 2) DEFAULT 0 NOT NULL,
	"taxable" numeric(14, 2) NOT NULL,
	"gst" numeric(14, 2) DEFAULT 0 NOT NULL,
	"itc_eligible" boolean DEFAULT false NOT NULL,
	"reverse_charge" boolean DEFAULT false NOT NULL,
	"mode" text NOT NULL,
	"paid_through" text NOT NULL,
	"reference" text,
	"billable" boolean DEFAULT false NOT NULL,
	"invoice_id" uuid,
	"receipt_key" text,
	"receipt_name" text,
	"receipt_type" text,
	"paid_by" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"entity" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"kind" text DEFAULT 'event' NOT NULL,
	"text" text NOT NULL,
	"user_id" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_credit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"kind" text NOT NULL,
	"vendor_id" uuid,
	"vendor_name" text NOT NULL,
	"order_id" uuid,
	"project_id" uuid,
	"date" date NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"mode" text,
	"paid_through" text,
	"reference" text,
	"note" text,
	"refunded" numeric(14, 2) DEFAULT 0 NOT NULL,
	"voided_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_profile" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"gst_treatment" text DEFAULT 'registered' NOT NULL,
	"pan" text,
	"msme" boolean DEFAULT false NOT NULL,
	"msme_number" text,
	"payment_terms_days" integer,
	"tds_section" text,
	"tds_rate" numeric(5, 2),
	"bank_account_name" text,
	"bank_account_number" text,
	"bank_ifsc" text,
	"bank_name" text,
	"upi_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "po_approval_limit" integer;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "payment_terms_days" integer;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "reverse_charge" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "tds_section" text;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "tds_rate" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "tds_amount" numeric(14, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "expected_payment_date" date;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "void_reason" text;--> statement-breakpoint
ALTER TABLE "purchase_bill_item" ADD COLUMN "itc_eligible" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "purchase_bill_item" ADD COLUMN "cost_code" text;--> statement-breakpoint
ALTER TABLE "purchase_bill_payment" ADD COLUMN "paid_through" text;--> statement-breakpoint
ALTER TABLE "purchase_bill_payment" ADD COLUMN "credit_id" uuid;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD COLUMN "approved_by" text;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD COLUMN "reference_number" text;--> statement-breakpoint
ALTER TABLE "purchase_order_item" ADD COLUMN "cancelled_qty" numeric(12, 3) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "purchase_receipt" ADD COLUMN "vehicle_number" text;--> statement-breakpoint
ALTER TABLE "purchase_receipt" ADD COLUMN "eway_bill_number" text;--> statement-breakpoint
ALTER TABLE "expense" ADD CONSTRAINT "expense_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense" ADD CONSTRAINT "expense_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense" ADD CONSTRAINT "expense_vendor_id_contact_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense" ADD CONSTRAINT "expense_paid_by_user_id_fk" FOREIGN KEY ("paid_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense" ADD CONSTRAINT "expense_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_event" ADD CONSTRAINT "purchase_event_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_event" ADD CONSTRAINT "purchase_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD CONSTRAINT "vendor_credit_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD CONSTRAINT "vendor_credit_vendor_id_contact_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD CONSTRAINT "vendor_credit_order_id_purchase_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchase_order"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD CONSTRAINT "vendor_credit_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_credit" ADD CONSTRAINT "vendor_credit_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_profile" ADD CONSTRAINT "vendor_profile_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_profile" ADD CONSTRAINT "vendor_profile_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "expense_ws_idx" ON "expense" USING btree ("workspace_id","date");--> statement-breakpoint
CREATE INDEX "expense_project_idx" ON "expense" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "purchase_event_entity_idx" ON "purchase_event" USING btree ("entity","entity_id","at");--> statement-breakpoint
CREATE INDEX "vendor_credit_ws_idx" ON "vendor_credit" USING btree ("workspace_id","number");--> statement-breakpoint
CREATE INDEX "vendor_credit_vendor_idx" ON "vendor_credit" USING btree ("vendor_id");--> statement-breakpoint
CREATE INDEX "vendor_credit_order_idx" ON "vendor_credit" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "vendor_profile_contact_idx" ON "vendor_profile" USING btree ("contact_id");--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_approved_by_user_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "purchase_bill_payment_credit_idx" ON "purchase_bill_payment" USING btree ("credit_id");