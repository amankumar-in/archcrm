-- Leads converted before the "converted" status existed: mark them converted and clear their follow-up.
UPDATE "lead" SET "status" = 'converted', "next_follow_up_at" = NULL, "unqualified_reason" = NULL
WHERE "id" IN (SELECT "lead_id" FROM "deal" WHERE "lead_id" IS NOT NULL) AND "status" <> 'converted';
