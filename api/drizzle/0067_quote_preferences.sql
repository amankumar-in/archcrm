CREATE TABLE "quotation_attachment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"quotation_id" uuid NOT NULL,
	"storage_key" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"shared" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_prefix" text DEFAULT 'Q' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_next_number" integer;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_validity_days" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_client_accept" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_edit_accepted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_auto_invoice" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_hide_zero" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_template" text DEFAULT 'standard' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_accent" text DEFAULT 'blue' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_approval_limit" integer;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_max_discount" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "default_quote_notes" text;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "default_quote_terms" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "reverse_charge" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "shipping" numeric(14, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "shipping_gst_rate" numeric(5, 2) DEFAULT 18 NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "retainer_percent" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "share_expires_on" date;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "submitted_by" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "approved_by" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "invoiced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "discount_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "client_qty" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice_item" ADD COLUMN "discount_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "quotation_attachment" ADD CONSTRAINT "quotation_attachment_quotation_id_quotation_id_fk" FOREIGN KEY ("quotation_id") REFERENCES "public"."quotation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_attachment" ADD CONSTRAINT "quotation_attachment_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quotation_attachment_idx" ON "quotation_attachment" USING btree ("quotation_id");--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_submitted_by_user_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_approved_by_user_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;