-- Up Migration

-- The scraper's loader writes these columns, and the chatbot and matching read them.
-- IF NOT EXISTS: databases that already ran the scraper's own migrations have some of them.
ALTER TABLE professors
  ADD COLUMN IF NOT EXISTS source_type      TEXT NOT NULL DEFAULT 'faculty_directory',
  ADD COLUMN IF NOT EXISTS opening_summary  TEXT,
  ADD COLUMN IF NOT EXISTS research_domains JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS programs         JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS projects         JSONB NOT NULL DEFAULT '[]';

-- Down Migration

ALTER TABLE professors
  DROP COLUMN projects,
  DROP COLUMN programs,
  DROP COLUMN research_domains,
  DROP COLUMN opening_summary,
  DROP COLUMN source_type;
