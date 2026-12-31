ALTER TABLE professors
  ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS institution_type text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'faculty_directory',
  ADD COLUMN IF NOT EXISTS lab_name text,
  ADD COLUMN IF NOT EXISTS opening_summary text,
  ADD COLUMN IF NOT EXISTS research_domains jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS programs jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS projects jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT NOW();

-- Relax legacy 4-school pilot CHECK constraint if one exists.
DO $$
DECLARE
  c_name text;
BEGIN
  SELECT con.conname INTO c_name
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  WHERE rel.relname = 'professors'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) ILIKE '%institution_type%';

  IF c_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE professors DROP CONSTRAINT %I', c_name);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_professors_country ON professors (country);
CREATE INDEX IF NOT EXISTS idx_professors_source_type ON professors (source_type);
CREATE INDEX IF NOT EXISTS idx_professors_research_domains_gin ON professors USING gin (research_domains);
CREATE INDEX IF NOT EXISTS idx_professors_programs_gin ON professors USING gin (programs);
CREATE INDEX IF NOT EXISTS idx_professors_projects_gin ON professors USING gin (projects);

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