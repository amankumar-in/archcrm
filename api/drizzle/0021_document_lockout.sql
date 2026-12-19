ALTER TABLE "task" ADD COLUMN "document_id" uuid;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "failed_checks" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "locked_until" timestamp with time zone;--> statement-breakpoint
UPDATE "document" d SET "status" = COALESCE((SELECT r."decision" FROM "document_response" r WHERE r."document_id" = d."id" AND r."revision" = d."shared_revision" ORDER BY r."created_at" DESC LIMIT 1), 'for_approval') WHERE d."status" = 'draft' AND d."shared_revision" IS NOT NULL;
