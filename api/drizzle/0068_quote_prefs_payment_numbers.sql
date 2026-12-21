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
ALTER TABLE "project_payment" ADD COLUMN "number" integer;--> statement-breakpoint
ALTER TABLE "purchase_bill_payment" ADD COLUMN "number" integer;--> statement-breakpoint
ALTER TABLE "invoice_item" ADD COLUMN "discount_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "invoice_payment" ADD COLUMN "number" integer;--> statement-breakpoint
ALTER TABLE "quotation_attachment" ADD CONSTRAINT "quotation_attachment_quotation_id_quotation_id_fk" FOREIGN KEY ("quotation_id") REFERENCES "public"."quotation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_attachment" ADD CONSTRAINT "quotation_attachment_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quotation_attachment_idx" ON "quotation_attachment" USING btree ("quotation_id");--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_submitted_by_user_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_approved_by_user_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Number the payments already recorded, per firm, in the order they were made (receipts PR-, payments made PM-).
WITH r AS (
  SELECT x.id, x.src, row_number() OVER (PARTITION BY x.ws ORDER BY x.created_at, x.id) AS n FROM (
    SELECT pp.id, 'p' AS src, p.workspace_id AS ws, pp.created_at FROM project_payment pp JOIN project p ON p.id = pp.project_id
    UNION ALL
    SELECT ip.id, 'i', i.workspace_id, ip.created_at FROM invoice_payment ip JOIN invoice i ON i.id = ip.invoice_id
  ) x
)
UPDATE project_payment SET number = r.n FROM r WHERE r.src = 'p' AND r.id = project_payment.id;--> statement-breakpoint
WITH r AS (
  SELECT x.id, x.src, row_number() OVER (PARTITION BY x.ws ORDER BY x.created_at, x.id) AS n FROM (
    SELECT pp.id, 'p' AS src, p.workspace_id AS ws, pp.created_at FROM project_payment pp JOIN project p ON p.id = pp.project_id
    UNION ALL
    SELECT ip.id, 'i', i.workspace_id, ip.created_at FROM invoice_payment ip JOIN invoice i ON i.id = ip.invoice_id
  ) x
)
UPDATE invoice_payment SET number = r.n FROM r WHERE r.src = 'i' AND r.id = invoice_payment.id;--> statement-breakpoint
WITH r AS (
  SELECT bp.id, row_number() OVER (PARTITION BY b.workspace_id ORDER BY bp.created_at, bp.id) AS n FROM purchase_bill_payment bp JOIN purchase_bill b ON b.id = bp.bill_id
)
UPDATE purchase_bill_payment SET number = r.n FROM r WHERE r.id = purchase_bill_payment.id;--> statement-breakpoint
-- Purchase orders and bills typed with a vendor name get a vendor contact, so every order and bill hangs off a vendor.
INSERT INTO contact (workspace_id, number, type, name)
SELECT v.workspace_id, coalesce((SELECT max(c.number) FROM contact c WHERE c.workspace_id = v.workspace_id), 0) + row_number() OVER (PARTITION BY v.workspace_id ORDER BY v.name), 'vendor', v.name
FROM (
  SELECT DISTINCT workspace_id, trim(vendor_name) AS name FROM purchase_order WHERE vendor_id IS NULL AND trim(vendor_name) <> '' AND lower(trim(vendor_name)) <> 'vendor'
  UNION
  SELECT DISTINCT workspace_id, trim(vendor_name) FROM purchase_bill WHERE vendor_id IS NULL AND trim(vendor_name) <> ''
) v
WHERE NOT EXISTS (SELECT 1 FROM contact c WHERE c.workspace_id = v.workspace_id AND (lower(c.name) = lower(v.name) OR lower(coalesce(c.company, '')) = lower(v.name)));--> statement-breakpoint
UPDATE purchase_order o SET vendor_id = (SELECT c.id FROM contact c WHERE c.workspace_id = o.workspace_id AND (lower(c.name) = lower(trim(o.vendor_name)) OR lower(coalesce(c.company, '')) = lower(trim(o.vendor_name))) ORDER BY (c.type = 'vendor') DESC, c.number LIMIT 1)
WHERE o.vendor_id IS NULL AND trim(o.vendor_name) <> '';--> statement-breakpoint
UPDATE purchase_bill b SET vendor_id = coalesce((SELECT o.vendor_id FROM purchase_order o WHERE o.id = b.order_id), (SELECT c.id FROM contact c WHERE c.workspace_id = b.workspace_id AND (lower(c.name) = lower(trim(b.vendor_name)) OR lower(coalesce(c.company, '')) = lower(trim(b.vendor_name))) ORDER BY (c.type = 'vendor') DESC, c.number LIMIT 1))
WHERE b.vendor_id IS NULL;
--> statement-breakpoint
-- Orders, bills and invoices made before history was kept get their "created" event, so no history starts empty.
INSERT INTO purchase_event (workspace_id, entity, entity_id, kind, text, user_id, at)
SELECT o.workspace_id, 'order', o.id, 'event', 'Purchase order created', o.created_by, o.created_at FROM purchase_order o
WHERE NOT EXISTS (SELECT 1 FROM purchase_event e WHERE e.entity = 'order' AND e.entity_id = o.id AND e.kind = 'event');--> statement-breakpoint
INSERT INTO purchase_event (workspace_id, entity, entity_id, kind, text, user_id, at)
SELECT b.workspace_id, 'bill', b.id, 'event', 'Bill created', b.created_by, b.created_at FROM purchase_bill b
WHERE NOT EXISTS (SELECT 1 FROM purchase_event e WHERE e.entity = 'bill' AND e.entity_id = b.id AND e.kind = 'event');--> statement-breakpoint
INSERT INTO purchase_event (workspace_id, entity, entity_id, kind, text, user_id, at)
SELECT i.workspace_id, 'invoice', i.id, 'event', CASE WHEN i.number IS NULL THEN 'Draft created' ELSE 'Issued as ' || i.number END, i.created_by, coalesce(i.issued_at, i.created_at) FROM invoice i
WHERE NOT EXISTS (SELECT 1 FROM purchase_event e WHERE e.entity = 'invoice' AND e.entity_id = i.id AND e.kind = 'event');
