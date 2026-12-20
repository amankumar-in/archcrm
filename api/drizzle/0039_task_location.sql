ALTER TABLE "task" ADD COLUMN "location" text;--> statement-breakpoint
-- Every firm gets a Blocked column at the end of the task board (shown collapsed), unless it already has one.
INSERT INTO "task_status" ("workspace_id", "name", "category", "position")
SELECT w.id, 'Blocked', 'doing', coalesce((SELECT max(s.position) + 1 FROM "task_status" s WHERE s.workspace_id = w.id), 0)
FROM "workspace" w
WHERE EXISTS (SELECT 1 FROM "task_status" s WHERE s.workspace_id = w.id)
  AND NOT EXISTS (SELECT 1 FROM "task_status" s WHERE s.workspace_id = w.id AND lower(s.name) = 'blocked');
