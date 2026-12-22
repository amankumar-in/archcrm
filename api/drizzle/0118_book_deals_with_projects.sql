-- Deals whose project was started before starting a project booked the deal stay open on the board (click-through
-- review [21]). Move each open deal that has a project to its pipeline's first Won stage, as starting a project does now.
WITH targets AS (
  SELECT d.id AS deal_id, d.workspace_id, s.name AS from_name, w.id AS won_id, w.name AS won_name, p.number AS project_number
  FROM deal d
  JOIN pipeline_stage s ON s.id = d.stage_id AND s.kind = 'open'
  JOIN LATERAL (SELECT number FROM project WHERE project.deal_id = d.id ORDER BY created_at LIMIT 1) p ON true
  JOIN LATERAL (SELECT id, name FROM pipeline_stage ws WHERE ws.pipeline_id = d.pipeline_id AND ws.kind = 'won' ORDER BY position LIMIT 1) w ON true
),
moved AS (
  UPDATE deal SET stage_id = t.won_id, stage_changed_at = now(), closed_at = coalesce(deal.closed_at, now()),
    booked_on = coalesce(deal.booked_on, (now() at time zone 'Asia/Kolkata')::date), lost_reason = NULL, lost_to = NULL, revisit_on = NULL
  FROM targets t WHERE deal.id = t.deal_id
  RETURNING deal.id
)
INSERT INTO deal_activity (workspace_id, deal_id, type, body)
SELECT t.workspace_id, t.deal_id, 'stage', 'Moved from ' || t.from_name || ' to ' || t.won_name || ' (project P-' || lpad(t.project_number::text, 4, '0') || ' had already started)'
FROM targets t WHERE t.deal_id IN (SELECT id FROM moved);
