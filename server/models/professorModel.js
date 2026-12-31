const { professorPool: pool } = require('../config/database');

const PUBLIC_COLUMNS = `source_key AS id, full_name, designation, institution, institution_short,
  department_raw, tracks, research_areas, lab_name, email, profile_url, scholar_or_dblp_url,
  accepting_students`;

function escapeLike(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

function buildWhere({ track, institution, q }) {
  const conditions = ["status <> 'stale'"];
  const values = [];

  if (track) {
    values.push(JSON.stringify([track]));
    conditions.push(`tracks @> $${values.length}::jsonb`);
  }
  if (institution) {
    values.push(institution);
    conditions.push(`LOWER(institution_short) = LOWER($${values.length})`);
  }
  if (q) {
    values.push(`%${escapeLike(q)}%`);
    conditions.push(`(full_name ILIKE $${values.length} OR EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(research_areas) AS area WHERE area ILIKE $${values.length}
    ))`);
  }
  return { where: conditions.join(' AND '), values };
}

async function search({ page, limit, ...filters }) {
  const { where, values } = buildWhere(filters);
  const [list, count] = await Promise.all([
    pool.query(
      `SELECT ${PUBLIC_COLUMNS} FROM professors WHERE ${where}
       ORDER BY full_name, source_key
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, (page - 1) * limit]
    ),
    pool.query(`SELECT COUNT(*)::int AS total FROM professors WHERE ${where}`, values),
  ]);
  return { professors: list.rows, total: count.rows[0].total };
}

// Matching also compares projects and domains. The API leaves them out: they are raw scraped text.
async function findForMatching(filters, limit) {
  const { where, values } = buildWhere(filters);
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}, research_domains, projects FROM professors WHERE ${where}
     ORDER BY full_name, source_key
     LIMIT $${values.length + 1}`,
    [...values, limit]
  );
  return rows;
}

async function findById(id) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_COLUMNS} FROM professors WHERE source_key = $1 AND status <> 'stale'`,
    [id]
  );
  return rows[0] || null;
}

module.exports = { search, findForMatching, findById };
