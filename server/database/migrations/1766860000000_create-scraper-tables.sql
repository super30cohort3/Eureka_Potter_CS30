-- Up Migration

-- Written by ai-service/scraping/loaders/postgres_upsert.py. The columns must
-- match that loader. IF NOT EXISTS keeps tables that were created by hand.
CREATE TABLE IF NOT EXISTS professors (
  source_key          TEXT PRIMARY KEY,
  full_name           TEXT NOT NULL,
  designation         TEXT,
  institution         TEXT NOT NULL,
  institution_short   TEXT NOT NULL,
  institution_type    TEXT,
  state_or_city       TEXT,
  country             TEXT NOT NULL DEFAULT 'India',
  department_raw      TEXT,
  tracks              JSONB NOT NULL DEFAULT '[]',
  research_areas      JSONB NOT NULL DEFAULT '[]',
  lab_name            TEXT,
  email               TEXT,
  profile_url         TEXT,
  scholar_or_dblp_url TEXT,
  accepting_students  BOOLEAN,
  embedding_text      TEXT,
  source              TEXT,
  source_url          TEXT,
  scraped_at          TIMESTAMPTZ,
  raw_hash            TEXT,
  status              TEXT NOT NULL DEFAULT 'active',
  payload             JSONB,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS professors_tracks_idx ON professors USING GIN (tracks);
CREATE INDEX IF NOT EXISTS professors_institution_short_idx ON professors (LOWER(institution_short));

CREATE TABLE IF NOT EXISTS scrape_runs (
  run_id     TEXT PRIMARY KEY,
  manifest   JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Down Migration

DROP TABLE scrape_runs;
DROP TABLE professors;
