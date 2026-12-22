CREATE TABLE "branch" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text DEFAULT '' NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"address_line" text,
	"city" text,
	"state" text,
	"pincode" text,
	"phone" text,
	"email" text,
	"gstin" text,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "invoice_number_unique";--> statement-breakpoint
ALTER TABLE "invitation" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "membership" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "deal" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "stock_location" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "series" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "branch" ADD CONSTRAINT "branch_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "branch_code_idx" ON "branch" USING btree ("workspace_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "branch_primary_idx" ON "branch" USING btree ("workspace_id") WHERE is_primary;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership" ADD CONSTRAINT "membership_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead" ADD CONSTRAINT "lead_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deal" ADD CONSTRAINT "deal_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD CONSTRAINT "purchase_bill_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_location" ADD CONSTRAINT "stock_location_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense" ADD CONSTRAINT "expense_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_branch_id_branch_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branch"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_number_unique" ON "invoice" USING btree ("workspace_id","kind","series","fy","seq");--> statement-breakpoint
-- Every new record gets its branch from what it came from, else from the person it is for, else the primary branch.
-- In the database so that forms, imports, ad leads, automations, portals and repeats all follow the same rule.
CREATE FUNCTION fill_branch() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  j jsonb := to_jsonb(NEW);
  main uuid;
  found_id uuid;
  person text;
BEGIN
  IF NEW.branch_id IS NOT NULL THEN RETURN NEW; END IF;
  SELECT id INTO main FROM branch WHERE workspace_id = NEW.workspace_id AND is_primary;
  IF main IS NULL THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'membership' THEN NEW.branch_id := main; RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'invoice' THEN
    SELECT branch_id INTO found_id FROM invoice WHERE id = coalesce((j->>'credit_for_id')::uuid, (j->>'proforma_id')::uuid);
    IF found_id IS NULL THEN SELECT branch_id INTO found_id FROM quotation WHERE id = (j->>'quotation_id')::uuid; END IF;
  ELSIF TG_TABLE_NAME = 'purchase_bill' THEN
    SELECT branch_id INTO found_id FROM purchase_order WHERE id = (j->>'order_id')::uuid;
  END IF;
  IF found_id IS NULL THEN SELECT branch_id INTO found_id FROM project WHERE id = (j->>'project_id')::uuid; END IF;
  IF found_id IS NULL THEN SELECT branch_id INTO found_id FROM deal WHERE id = (j->>'deal_id')::uuid; END IF;
  IF found_id IS NULL THEN SELECT branch_id INTO found_id FROM lead WHERE id = (j->>'lead_id')::uuid; END IF;
  -- Whose record it is, before who typed it in.
  IF found_id IS NULL THEN
    FOREACH person IN ARRAY ARRAY[j->>'owner_id', j->>'manager_id', j->>'holder_id', j->>'keeper_id'] LOOP
      IF person IS NOT NULL AND found_id IS NULL THEN
        SELECT m.branch_id INTO found_id FROM membership m JOIN branch b ON b.id = m.branch_id AND b.closed_at IS NULL
          WHERE m.workspace_id = NEW.workspace_id AND m.user_id = person;
      END IF;
    END LOOP;
  END IF;
  -- A lead nobody owns yet goes to the branch in its city.
  IF found_id IS NULL AND TG_TABLE_NAME = 'lead' AND j->>'city' IS NOT NULL THEN
    SELECT id INTO found_id FROM branch WHERE workspace_id = NEW.workspace_id AND closed_at IS NULL AND lower(city) = lower(trim(j->>'city')) ORDER BY is_primary DESC, created_at LIMIT 1;
  END IF;
  IF found_id IS NULL AND j->>'created_by' IS NOT NULL THEN
    SELECT m.branch_id INTO found_id FROM membership m JOIN branch b ON b.id = m.branch_id AND b.closed_at IS NULL
      WHERE m.workspace_id = NEW.workspace_id AND m.user_id = j->>'created_by';
  END IF;
  NEW.branch_id := coalesce(found_id, main);
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER membership_branch BEFORE INSERT ON "membership" FOR EACH ROW EXECUTE FUNCTION fill_branch();
--> statement-breakpoint
CREATE TRIGGER lead_branch BEFORE INSERT ON "lead" FOR EACH ROW EXECUTE FUNCTION fill_branch();
--> statement-breakpoint
CREATE TRIGGER deal_branch BEFORE INSERT ON "deal" FOR EACH ROW EXECUTE FUNCTION fill_branch();
--> statement-breakpoint
CREATE TRIGGER project_branch BEFORE INSERT ON "project" FOR EACH ROW EXECUTE FUNCTION fill_branch();
--> statement-breakpoint
CREATE TRIGGER quotation_branch BEFORE INSERT ON "quotation" FOR EACH ROW EXECUTE FUNCTION fill_branch();
--> statement-breakpoint
CREATE TRIGGER invoice_branch BEFORE INSERT ON "invoice" FOR EACH ROW EXECUTE FUNCTION fill_branch();
--> statement-breakpoint
CREATE TRIGGER purchase_order_branch BEFORE INSERT ON "purchase_order" FOR EACH ROW EXECUTE FUNCTION fill_branch();
--> statement-breakpoint
CREATE TRIGGER purchase_bill_branch BEFORE INSERT ON "purchase_bill" FOR EACH ROW EXECUTE FUNCTION fill_branch();
--> statement-breakpoint
CREATE TRIGGER expense_branch BEFORE INSERT ON "expense" FOR EACH ROW EXECUTE FUNCTION fill_branch();
--> statement-breakpoint
CREATE TRIGGER stock_location_branch BEFORE INSERT ON "stock_location" FOR EACH ROW EXECUTE FUNCTION fill_branch();
