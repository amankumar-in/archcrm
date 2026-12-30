ALTER TABLE "task_label" ADD COLUMN "icon" text;
--> statement-breakpoint
-- Every organization gets the five kinds of task; one that already has a tag of that name keeps it and gains the picture.
WITH kinds(name, color, icon) AS (VALUES ('Call', 'green', 'call'), ('Meeting', 'blue', 'meeting'), ('Discussion', 'teal', 'discussion'), ('Site visit', 'orange', 'visit'), ('Reminder', 'yellow', 'reminder')),
named AS (UPDATE "task_label" l SET "icon" = k.icon FROM kinds k WHERE lower(l."name") = lower(k.name) RETURNING l."workspace_id", lower(l."name") AS name)
INSERT INTO "task_label" ("workspace_id", "name", "color", "icon")
SELECT w."id", k.name, k.color, k.icon FROM "workspace" w CROSS JOIN kinds k
WHERE NOT EXISTS (SELECT 1 FROM "task_label" l WHERE l."workspace_id" = w."id" AND lower(l."name") = lower(k.name));
