const { professorPool: pool } = require('../config/database');

const MAX_AREAS = 8;

// Institutions are not a table of their own: they are counted from the professors.
async function list() {
  const { rows } = await pool.query(
    `WITH active AS (
       SELECT LOWER(institution_short) AS key, * FROM professors WHERE status <> 'stale'
     ),
     areas AS (
       SELECT key, MIN(area) AS area,
              ROW_NUMBER() OVER (PARTITION BY key ORDER BY COUNT(*) DESC, LOWER(area)) AS position
       FROM active, jsonb_array_elements_text(research_areas) AS area
       GROUP BY key, LOWER(area)
     )
     SELECT MIN(institution_short) AS code,
            MODE() WITHIN GROUP (ORDER BY institution) AS name,
            MODE() WITHIN GROUP (ORDER BY country) AS country,
            COUNT(*)::int AS professor_count,
            COUNT(*) FILTER (WHERE accepting_students)::int AS accepting_students_count,
            ARRAY(
              SELECT DISTINCT track FROM active AS a, jsonb_array_elements_text(a.tracks) AS track
              WHERE a.key = active.key ORDER BY track
            ) AS tracks,
            ARRAY(
              SELECT area FROM areas WHERE areas.key = active.key AND position <= $1 ORDER BY position
            ) AS research_areas
     FROM active
     GROUP BY key
     ORDER BY professor_count DESC, name`,
    [MAX_AREAS]
  );
  return rows;
}

module.exports = { list };
