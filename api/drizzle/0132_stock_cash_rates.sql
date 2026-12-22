CREATE TABLE "stock_location" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"keeper_id" text,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cash_advance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"date" date NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"mode" text NOT NULL,
	"paid_through" text NOT NULL,
	"reference" text,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_rate" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"vendor_id" uuid NOT NULL,
	"description" text NOT NULL,
	"hsn_sac" text,
	"unit" text NOT NULL,
	"rate" numeric(14, 2) NOT NULL,
	"gst_rate" numeric(5, 2) DEFAULT 18 NOT NULL,
	"min_qty" numeric(12, 3),
	"valid_from" date NOT NULL,
	"valid_to" date,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stock_minimum" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"location_id" uuid NOT NULL,
	"material" text NOT NULL,
	"unit" text NOT NULL,
	"minimum" numeric(12, 3) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_stock_move" ALTER COLUMN "project_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "expense_approval_limit" integer;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD COLUMN "location_id" uuid;--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "holder_id" text;--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "approval" text DEFAULT 'approved' NOT NULL;--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "approved_by" text;--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "reject_reason" text;--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD COLUMN "location_id" uuid;--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD COLUMN "other_location_id" uuid;--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD COLUMN "charge" numeric(14, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "stock_location" ADD CONSTRAINT "stock_location_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_location" ADD CONSTRAINT "stock_location_keeper_id_user_id_fk" FOREIGN KEY ("keeper_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_advance" ADD CONSTRAINT "cash_advance_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_advance" ADD CONSTRAINT "cash_advance_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_advance" ADD CONSTRAINT "cash_advance_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_rate" ADD CONSTRAINT "vendor_rate_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_rate" ADD CONSTRAINT "vendor_rate_vendor_id_contact_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."contact"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_rate" ADD CONSTRAINT "vendor_rate_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_minimum" ADD CONSTRAINT "stock_minimum_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_minimum" ADD CONSTRAINT "stock_minimum_location_id_stock_location_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."stock_location"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stock_location_ws_idx" ON "stock_location" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "cash_advance_user_idx" ON "cash_advance" USING btree ("workspace_id","user_id","date");--> statement-breakpoint
CREATE INDEX "vendor_rate_vendor_idx" ON "vendor_rate" USING btree ("workspace_id","vendor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_minimum_idx" ON "stock_minimum" USING btree ("location_id","material","unit");--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_location_id_stock_location_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."stock_location"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense" ADD CONSTRAINT "expense_holder_id_user_id_fk" FOREIGN KEY ("holder_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense" ADD CONSTRAINT "expense_approved_by_user_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD CONSTRAINT "site_stock_move_location_id_stock_location_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."stock_location"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD CONSTRAINT "site_stock_move_other_location_id_stock_location_id_fk" FOREIGN KEY ("other_location_id") REFERENCES "public"."stock_location"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "site_stock_move_location_idx" ON "site_stock_move" USING btree ("location_id","material");
--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD CONSTRAINT "site_stock_move_place" CHECK ((project_id IS NULL) <> (location_id IS NULL));
--> statement-breakpoint
CREATE OR REPLACE VIEW figures_project AS
SELECT
  p.id,
  p.workspace_id,
  p.deal_id,
  p.contact_id,
  cv.v::numeric(14, 2) AS contract,
  -- GST is not the firm's money: the accepted quotation's taxable share of the contract, else 18% assumed.
  round(cv.v * coalesce(q.taxable_share, 1 / 1.18))::numeric(14, 2) AS contract_before_gst,
  coalesce(inv.billed, 0)::numeric(14, 2) AS billed,
  coalesce(inv.credited, 0)::numeric(14, 2) AS credited,
  -- Money in: every payment recorded on the project, and invoice payments on its invoices that are not project payments.
  (coalesce(pay.cash, 0) + coalesce(ipay.cash, 0))::numeric(14, 2) AS received,
  coalesce(inv.due, 0)::numeric(14, 2) AS due,
  coalesce(inv.overdue_count, 0)::int AS overdue_invoices,
  CASE WHEN cv.v IS NOT NULL THEN greatest(cv.v - coalesce(inv.billed, 0) + coalesce(inv.credited, 0), 0) END::numeric(14, 2) AS to_bill,
  CASE WHEN cv.v IS NOT NULL THEN cv.v - coalesce(pay.cash, 0) - coalesce(ipay.cash, 0) END::numeric(14, 2) AS balance,
  coalesce(po.committed, 0)::numeric(14, 2) AS purchases,
  coalesce(po.orders, 0)::int AS purchase_orders,
  coalesce(b.billed, 0)::numeric(14, 2) AS vendor_billed,
  coalesce(b.paid, 0)::numeric(14, 2) AS vendor_paid,
  -- Margin: the contract before GST less every cost on the project: orders placed, labour on site, approved site expenses and warehouse stock.
  CASE WHEN (coalesce(po.orders, 0) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL OR st.charge IS NOT NULL) AND cv.v IS NOT NULL
    THEN round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - (coalesce(po.committed, 0) + coalesce(lab.amount, 0) + coalesce(ex.taxable, 0) + coalesce(st.charge, 0)) END::numeric(14, 2) AS margin,
  CASE WHEN (coalesce(po.orders, 0) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL OR st.charge IS NOT NULL) AND coalesce(cv.v, 0) > 0
    THEN round(100 * (round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - (coalesce(po.committed, 0) + coalesce(lab.amount, 0) + coalesce(ex.taxable, 0) + coalesce(st.charge, 0))) / nullif(round(cv.v * coalesce(q.taxable_share, 1 / 1.18)), 0), 1) END::numeric(6, 1) AS margin_pct,
  -- Money received on the project that is not on any invoice yet (it settles the next invoice).
  coalesce(un.cash, 0)::numeric(14, 2) AS unapplied,
  coalesce(lab.amount, 0)::numeric(14, 2) AS labour,
  coalesce(ex.taxable, 0)::numeric(14, 2) AS site_expenses,
  -- Material sent from the firm's warehouse that no order on the project has paid for.
  coalesce(st.charge, 0)::numeric(14, 2) AS warehouse_stock
FROM project p
-- The contract includes approved change orders with their GST (contract values include GST).
LEFT JOIN LATERAL (SELECT CASE WHEN p.contract_value IS NULL THEN NULL ELSE p.contract_value + coalesce((SELECT sum(round(co.amount * (1 + co.gst_rate / 100))) FROM change_order co WHERE co.project_id = p.id AND co.status = 'approved'), 0) END AS v) cv ON true
LEFT JOIN LATERAL (SELECT qt.taxable / nullif(qt.total, 0) AS taxable_share FROM quotation qt WHERE qt.deal_id = p.deal_id AND qt.status = 'accepted' ORDER BY qt.version DESC LIMIT 1) q ON true
LEFT JOIN LATERAL (SELECT sum(f.billed) AS billed, sum(f.credited) AS credited, sum(f.due) AS due, count(*) FILTER (WHERE f.overdue) AS overdue_count FROM figures_invoice f WHERE f.project_id = p.id) inv ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x WHERE x.project_id = p.id) pay ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM invoice_payment x JOIN invoice i ON i.id = x.invoice_id WHERE i.project_id = p.id AND x.advance_id IS NULL) ipay ON true
LEFT JOIN LATERAL (SELECT sum(o.taxable) AS committed, count(*) AS orders FROM purchase_order o WHERE o.project_id = p.id AND o.status NOT IN ('draft', 'cancelled')) po ON true
LEFT JOIN LATERAL (SELECT sum(x.total) AS billed, sum(x.paid) AS paid FROM purchase_bill x WHERE x.project_id = p.id AND x.status <> 'void') b ON true
LEFT JOIN LATERAL (SELECT sum(x.amount + x.tds + x.bank_charges) AS cash FROM project_payment x WHERE x.project_id = p.id AND x.invoice_id IS NULL) un ON true 
LEFT JOIN LATERAL (SELECT sum(x.amount) AS amount FROM labour_attendance x WHERE x.project_id = p.id) lab ON true
LEFT JOIN LATERAL (SELECT sum(x.taxable) AS taxable FROM expense x WHERE x.project_id = p.id AND x.approval = 'approved') ex ON true
LEFT JOIN LATERAL (SELECT nullif(sum(x.charge), 0) AS charge FROM site_stock_move x WHERE x.project_id = p.id) st ON true;
