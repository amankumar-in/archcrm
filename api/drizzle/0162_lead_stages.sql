-- The set of stages someone chose for a lead before its first stage. Empty: the one its kind of work goes to.
ALTER TABLE lead ADD COLUMN pipeline_id uuid REFERENCES pipeline(id) ON DELETE SET NULL;
