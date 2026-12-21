CREATE TABLE "client_portal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"token" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"last_seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_portal_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "customer_advance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"contact_id" uuid,
	"client_name" text NOT NULL,
	"project_id" uuid,
	"retainer_id" uuid,
	"received_on" date NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"mode" text NOT NULL,
	"reference" text,
	"deposit_to" text,
	"place_of_supply" text,
	"description" text,
	"refunded" numeric(14, 2) DEFAULT 0 NOT NULL,
	"gateway_payment_id" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customer_advance_gateway_payment_id_unique" UNIQUE("gateway_payment_id")
);
--> statement-breakpoint
CREATE TABLE "recurring_invoice" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"profile_name" text NOT NULL,
	"contact_id" uuid,
	"project_id" uuid,
	"client_name" text NOT NULL,
	"client_address" text,
	"client_gstin" text,
	"client_phone" text,
	"client_email" text,
	"place_of_supply" text,
	"every" integer DEFAULT 1 NOT NULL,
	"unit" text DEFAULT 'month' NOT NULL,
	"start_on" date NOT NULL,
	"ends_on" date,
	"next_on" date,
	"last_on" date,
	"payment_terms_days" integer DEFAULT 15 NOT NULL,
	"auto_issue" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"items" jsonb NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "invoice_approval_limit" integer;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "invoice_template" text DEFAULT 'standard' NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "recurring_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "submitted_by" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "approved_by" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "irn" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "irn_ack_no" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "irn_ack_date" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "irn_qr" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "irn_cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "pay_link_id" text;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "pay_link_url" text;--> statement-breakpoint
ALTER TABLE "invoice_payment" ADD COLUMN "advance_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice_payment" ADD COLUMN "gateway_payment_id" text;--> statement-breakpoint
ALTER TABLE "client_portal" ADD CONSTRAINT "client_portal_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_portal" ADD CONSTRAINT "client_portal_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_advance" ADD CONSTRAINT "customer_advance_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_advance" ADD CONSTRAINT "customer_advance_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_advance" ADD CONSTRAINT "customer_advance_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_advance" ADD CONSTRAINT "customer_advance_retainer_id_invoice_id_fk" FOREIGN KEY ("retainer_id") REFERENCES "public"."invoice"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_advance" ADD CONSTRAINT "customer_advance_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_invoice" ADD CONSTRAINT "recurring_invoice_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_invoice" ADD CONSTRAINT "recurring_invoice_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_invoice" ADD CONSTRAINT "recurring_invoice_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_invoice" ADD CONSTRAINT "recurring_invoice_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "client_portal_contact_idx" ON "client_portal" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "customer_advance_ws_idx" ON "customer_advance" USING btree ("workspace_id","number");--> statement-breakpoint
CREATE INDEX "customer_advance_contact_idx" ON "customer_advance" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "recurring_invoice_next_idx" ON "recurring_invoice" USING btree ("status","next_on");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_submitted_by_user_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_approved_by_user_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_payment" ADD CONSTRAINT "invoice_payment_gateway_payment_id_unique" UNIQUE("gateway_payment_id");