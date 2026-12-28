const pool = require('../config/database');

// The nine fields that the AI service accepts in RoadmapRequest.
const AI_PROFILE_FIELDS = [
  'academic_year',
  'course_or_department',
  'technical_skills',
  'previous_projects',
  'research_interests',
  'previous_research_experience',
  'target_goal',
  'target_goal_details',
  'available_time',
];
const EDITABLE_FIELDS = ['name', ...AI_PROFILE_FIELDS];

// password_hash is left out so it can never reach a response by accident.
const PUBLIC_COLUMNS = ['id', 'name', 'email', 'role', ...AI_PROFILE_FIELDS, 'created_at', 'updated_at'].join(', ');

async function create({ name, email, passwordHash, role }) {
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING ${PUBLIC_COLUMNS}`,
    [name, email, passwordHash, role]
  );
  return rows[0];
}

async function findById(id) {
  const { rows } = await pool.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] || null;
}

async function findCredentialsByEmail(email) {
  const { rows } = await pool.query('SELECT id, password_hash FROM users WHERE LOWER(email) = LOWER($1)', [email]);
  return rows[0] || null;
}

async function update(id, changes) {
  // Column names come from the fixed list above, never from the request.
  const fields = EDITABLE_FIELDS.filter((field) => changes[field] !== undefined);
  const assignments = fields.map((field, index) => `${field} = $${index + 2}`);
  const { rows } = await pool.query(
    `UPDATE users SET ${[...assignments, 'updated_at = NOW()'].join(', ')}
     WHERE id = $1
     RETURNING ${PUBLIC_COLUMNS}`,
    [id, ...fields.map((field) => changes[field])]
  );
  return rows[0];
}

module.exports = { AI_PROFILE_FIELDS, create, findById, findCredentialsByEmail, update };
