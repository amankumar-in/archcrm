CREATE TABLE "labour_attendance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"date" date NOT NULL,
	"trade" text NOT NULL,
	"contractor_id" uuid,
	"workers" integer NOT NULL,
	"half_days" integer DEFAULT 0 NOT NULL,
	"overtime_hours" numeric(6, 2) DEFAULT 0 NOT NULL,
	"daily_rate" numeric(14, 2) NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "material_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"needed_by" date,
	"items" jsonb NOT NULL,
	"note" text,
	"reject_reason" text,
	"purchase_order_id" uuid,
	"requested_by" text,
	"decided_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_stock_move" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"date" date NOT NULL,
	"material" text NOT NULL,
	"unit" text DEFAULT 'nos' NOT NULL,
	"quantity" numeric(12, 3) NOT NULL,
	"kind" text NOT NULL,
	"other_project_id" uuid,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "labour_attendance" ADD CONSTRAINT "labour_attendance_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "labour_attendance" ADD CONSTRAINT "labour_attendance_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "labour_attendance" ADD CONSTRAINT "labour_attendance_contractor_id_contact_id_fk" FOREIGN KEY ("contractor_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "labour_attendance" ADD CONSTRAINT "labour_attendance_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_request" ADD CONSTRAINT "material_request_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_request" ADD CONSTRAINT "material_request_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_request" ADD CONSTRAINT "material_request_purchase_order_id_purchase_order_id_fk" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_order"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_request" ADD CONSTRAINT "material_request_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_request" ADD CONSTRAINT "material_request_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD CONSTRAINT "site_stock_move_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD CONSTRAINT "site_stock_move_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD CONSTRAINT "site_stock_move_other_project_id_project_id_fk" FOREIGN KEY ("other_project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_stock_move" ADD CONSTRAINT "site_stock_move_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "labour_attendance_project_idx" ON "labour_attendance" USING btree ("project_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "material_request_number_idx" ON "material_request" USING btree ("workspace_id","number");--> statement-breakpoint
CREATE INDEX "material_request_project_idx" ON "material_request" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "site_stock_move_project_idx" ON "site_stock_move" USING btree ("project_id","material");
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
  -- Margin: the contract before GST less every cost on the project: orders placed, labour on site and site expenses.
  CASE WHEN (coalesce(po.orders, 0) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL) AND cv.v IS NOT NULL
    THEN round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - (coalesce(po.committed, 0) + coalesce(lab.amount, 0) + coalesce(ex.taxable, 0)) END::numeric(14, 2) AS margin,
  CASE WHEN (coalesce(po.orders, 0) > 0 OR lab.amount IS NOT NULL OR ex.taxable IS NOT NULL) AND coalesce(cv.v, 0) > 0
    THEN round(100 * (round(cv.v * coalesce(q.taxable_share, 1 / 1.18)) - (coalesce(po.committed, 0) + coalesce(lab.amount, 0) + coalesce(ex.taxable, 0))) / nullif(round(cv.v * coalesce(q.taxable_share, 1 / 1.18)), 0), 1) END::numeric(6, 1) AS margin_pct,
  -- Money received on the project that is not on any invoice yet (it settles the next invoice).
  coalesce(un.cash, 0)::numeric(14, 2) AS unapplied,
  coalesce(lab.amount, 0)::numeric(14, 2) AS labour,
  coalesce(ex.taxable, 0)::numeric(14, 2) AS site_expenses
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
LEFT JOIN LATERAL (SELECT sum(x.taxable) AS taxable FROM expense x WHERE x.project_id = p.id) ex ON true;
