-- Jira-style default: the In progress column holds at most 5 cards, where the firm hasn't set a limit.
UPDATE "task_status" SET "wip_limit" = 5 WHERE "name" = 'In progress' AND "wip_limit" IS NULL;
