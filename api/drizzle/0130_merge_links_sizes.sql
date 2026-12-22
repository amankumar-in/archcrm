DROP INDEX "client_portal_contact_idx";--> statement-breakpoint
DROP INDEX "punch_share_project_vendor_idx";--> statement-breakpoint
ALTER TABLE "purchase_bill" ADD COLUMN "attachment_size" integer;--> statement-breakpoint
ALTER TABLE "expense" ADD COLUMN "receipt_size" integer;--> statement-breakpoint
ALTER TABLE "vendor_bill_upload" ADD COLUMN "file_size" integer;--> statement-breakpoint
CREATE INDEX "client_portal_contact_idx" ON "client_portal" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "punch_share_project_vendor_idx" ON "punch_share" USING btree ("project_id","vendor_id");--> statement-breakpoint
-- Contacts merged before this version left these records on the merged-away contact: move them to the one that was kept.
UPDATE "client_portal" x SET "contact_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."contact_id" IN (d.a_id, d.b_id) AND x."contact_id" <> d.kept_id;--> statement-breakpoint
UPDATE "custom_record" x SET "contact_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."contact_id" IN (d.a_id, d.b_id) AND x."contact_id" <> d.kept_id;--> statement-breakpoint
UPDATE "customer_advance" x SET "contact_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."contact_id" IN (d.a_id, d.b_id) AND x."contact_id" <> d.kept_id;--> statement-breakpoint
UPDATE "expense" x SET "vendor_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."vendor_id" IN (d.a_id, d.b_id) AND x."vendor_id" <> d.kept_id;--> statement-breakpoint
UPDATE "labour_attendance" x SET "contractor_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."contractor_id" IN (d.a_id, d.b_id) AND x."contractor_id" <> d.kept_id;--> statement-breakpoint
UPDATE "portal_message" x SET "contact_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."contact_id" IN (d.a_id, d.b_id) AND x."contact_id" <> d.kept_id;--> statement-breakpoint
UPDATE "project_warranty" x SET "vendor_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."vendor_id" IN (d.a_id, d.b_id) AND x."vendor_id" <> d.kept_id;--> statement-breakpoint
UPDATE "punch_item" x SET "vendor_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."vendor_id" IN (d.a_id, d.b_id) AND x."vendor_id" <> d.kept_id;--> statement-breakpoint
UPDATE "punch_share" x SET "vendor_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."vendor_id" IN (d.a_id, d.b_id) AND x."vendor_id" <> d.kept_id;--> statement-breakpoint
UPDATE "purchase_bill" x SET "vendor_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."vendor_id" IN (d.a_id, d.b_id) AND x."vendor_id" <> d.kept_id;--> statement-breakpoint
UPDATE "recurring_invoice" x SET "contact_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."contact_id" IN (d.a_id, d.b_id) AND x."contact_id" <> d.kept_id;--> statement-breakpoint
UPDATE "vendor_credit" x SET "vendor_id" = d.kept_id FROM "duplicate_decision" d WHERE d.kind = 'merged' AND d.kept_id IS NOT NULL AND x."vendor_id" IN (d.a_id, d.b_id) AND x."vendor_id" <> d.kept_id;
