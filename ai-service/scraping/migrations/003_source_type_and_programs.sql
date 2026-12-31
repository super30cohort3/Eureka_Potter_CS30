-- 003_source_type_and_programs.sql
-- Adds source_type and programs columns plus supporting indexes to professors.
-- Safe to run on top of 002_global_and_dropdown_fields.sql (idempotent).

ALTER TABLE professors
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'faculty_directory',
  ADD COLUMN IF NOT EXISTS programs jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_professors_source_type
  ON professors (source_type);

CREATE INDEX IF NOT EXISTS idx_professors_programs_gin
  ON professors USING gin (programs);

CREATE OR REPLACE FUNCTION set_professors_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_professors_updated_at ON professors;
CREATE TRIGGER trg_professors_updated_at
  BEFORE UPDATE ON professors
  FOR EACH ROW
  EXECUTE FUNCTION set_professors_updated_at();
```[cite: 1]