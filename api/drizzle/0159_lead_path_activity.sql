-- A lead and its place in the pipeline are one path now: "Converted from lead L-0001" said nothing on the lead itself.
DELETE FROM deal_activity WHERE type = 'created' AND body LIKE 'Converted from lead L-%';
