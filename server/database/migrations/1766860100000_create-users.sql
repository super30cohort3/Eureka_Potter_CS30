-- Up Migration

-- academic_year to available_time mirror RoadmapRequest in the AI service.
CREATE TABLE users (
  id                           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                         TEXT NOT NULL,
  email                        TEXT NOT NULL,
  password_hash                TEXT NOT NULL,
  role                         TEXT NOT NULL CHECK (role IN ('student', 'researcher', 'professor')),
  academic_year                TEXT,
  course_or_department         TEXT,
  technical_skills             TEXT[] NOT NULL DEFAULT '{}',
  previous_projects            TEXT[] NOT NULL DEFAULT '{}',
  research_interests           TEXT[] NOT NULL DEFAULT '{}',
  previous_research_experience TEXT,
  target_goal                  TEXT CHECK (target_goal IN (
    'publish_paper', 'research_internship', 'professor_collaboration', 'graduate_study', 'other'
  )),
  target_goal_details          TEXT,
  available_time               TEXT,
  created_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX users_email_unique ON users (LOWER(email));

-- Down Migration

DROP TABLE users;
