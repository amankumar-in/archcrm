-- Projects started before contract values included GST: use the accepted quotation's total where there is one.
UPDATE "project" p SET "contract_value" = ROUND(q."total")
FROM (
  SELECT DISTINCT ON ("deal_id") "deal_id", "total" FROM "quotation" WHERE "status" = 'accepted' AND "deal_id" IS NOT NULL ORDER BY "deal_id", "version" DESC
) q
WHERE p."deal_id" = q."deal_id" AND (p."contract_value" IS NULL OR p."contract_value" < ROUND(q."total"));
--> statement-breakpoint
-- Role descriptions that promised screens that do not exist yet.
UPDATE "role" SET "description" = 'Runs work on site: measurements, daily progress reports and deliveries.' WHERE "key" = 'site_supervisor' AND "description" = 'Runs work on site: measurements, daily progress, material requests and labour.';
--> statement-breakpoint
UPDATE "role" SET "description" = 'Handles client payments and purchase orders.' WHERE "key" = 'accounts' AND "description" = 'Handles invoices, payments, purchase orders and vendor bills.';
