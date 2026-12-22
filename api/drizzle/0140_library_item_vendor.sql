ALTER TABLE "quote_library_item" ADD COLUMN "vendor_id" uuid;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "product_url" text;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "lead_days" integer;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD CONSTRAINT "quote_library_item_vendor_id_contact_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;