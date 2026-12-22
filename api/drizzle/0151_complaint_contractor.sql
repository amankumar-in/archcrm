-- A complaint after handover is a snag like any other: it has the contractor who must fix it, and their photo and note.
ALTER TABLE "warranty_claim" ADD COLUMN IF NOT EXISTS "vendor_id" uuid REFERENCES "contact"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "warranty_claim" ADD COLUMN IF NOT EXISTS "fix_photo_id" uuid REFERENCES "project_photo"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "warranty_claim" ADD COLUMN IF NOT EXISTS "fixed_note" text;--> statement-breakpoint
ALTER TABLE "warranty_claim" ADD COLUMN IF NOT EXISTS "fixed_at" timestamp with time zone;
