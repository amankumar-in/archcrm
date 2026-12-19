-- Answers given before per-revision history existed: keep them as history rows (not phone-checked)
-- and restore the document's status where a later build reset it to waiting.
INSERT INTO "document_response" ("document_id", "revision", "decision", "name", "note", "verified_by", "created_at")
SELECT d."id", d."client_response_revision",
  CASE WHEN d."client_response_note" IS NULL THEN 'approved' ELSE 'changes_requested' END,
  COALESCE(d."client_response_by", 'Client'), d."client_response_note", 'none', d."client_response_at"
FROM "document" d
WHERE d."client_response_at" IS NOT NULL AND d."client_response_revision" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "document_response" r WHERE r."document_id" = d."id" AND r."revision" = d."client_response_revision");
--> statement-breakpoint
UPDATE "document" d SET "status" = (
  SELECT r."decision" FROM "document_response" r WHERE r."document_id" = d."id" AND r."revision" = d."shared_revision" ORDER BY r."created_at" DESC LIMIT 1)
WHERE d."status" = 'for_approval' AND d."shared_revision" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "document_response" r WHERE r."document_id" = d."id" AND r."revision" = d."shared_revision"
    AND (d."sent_at" IS NULL OR r."created_at" > d."sent_at"));
