const { Pool } = require('pg');
const {
  databaseUrl,
  databaseSsl,
  professorDatabaseUrl,
  professorDatabaseSsl,
} = require('./env');

// Supabase and other hosted databases need SSL. Set DATABASE_SSL or
// PROFESSOR_DATABASE_SSL to true there.
function createPool(connectionString, ssl, label) {
  const pool = new Pool({
    connectionString,
    connectionTimeoutMillis: 10_000,
    ...(ssl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
  // Without this handler, a dropped idle connection would crash the process.
  pool.on('error', (error) => console.error(`Idle ${label} connection failed:`, error.message));
  return pool;
}

// Application database: users and auth. Never the read-only professor database.
const pool = createPool(databaseUrl, databaseSsl, 'application database');

// Professor database: read-only professor records (for example Supabase).
// If no separate URL is set, the application database is used.
const professorPool = professorDatabaseUrl === databaseUrl && professorDatabaseSsl === databaseSsl
  ? pool
  : createPool(professorDatabaseUrl, professorDatabaseSsl, 'professor database');

async function closeAll() {
  await professorPool.end();
  if (professorPool !== pool) await pool.end();
}

module.exports = pool;
module.exports.professorPool = professorPool;
module.exports.closeAll = closeAll;
