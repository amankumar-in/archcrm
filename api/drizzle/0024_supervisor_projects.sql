-- Site supervisors write daily progress reports: give the default supervisor role create and edit on projects.
UPDATE "role" SET "permissions" = (
  SELECT array_agg(DISTINCT p) FROM unnest("permissions" || ARRAY['projects.view','projects.create','projects.edit']::text[]) AS p
) WHERE "key" = 'site_supervisor';
