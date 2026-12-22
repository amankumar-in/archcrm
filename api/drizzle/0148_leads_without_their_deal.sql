-- Leads marked Converted whose deal has since been deleted go back to Qualified. New deletions do this as they happen.
UPDATE "lead" l SET "status" = 'qualified' WHERE l."status" = 'converted' AND NOT EXISTS (SELECT 1 FROM "deal" d WHERE d."lead_id" = l."id");
