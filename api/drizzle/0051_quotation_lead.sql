ALTER TABLE "quotation" ADD COLUMN "lead_id" uuid;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
UPDATE "quotation" q SET "lead_id" = d."lead_id" FROM "deal" d WHERE q."deal_id" = d."id" AND q."lead_id" IS NULL;
