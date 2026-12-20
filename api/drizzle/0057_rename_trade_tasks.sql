-- Trade tasks made before booked projects were named properly took the quotation's default subject.
UPDATE "task" t SET "title" = split_part(t."title", ': ', 1) || ': ' || p."name"
FROM "project" p
WHERE t."project_id" = p."id" AND t."title" LIKE '%: Quotation' AND p."name" <> 'Quotation';
