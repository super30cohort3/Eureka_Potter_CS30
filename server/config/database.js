const { Pool } = require('pg');
const { databaseUrl } = require('./env');

const pool = new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 10_000 });

// Without this handler, a dropped idle connection would crash the process.
pool.on('error', (error) => console.error('Idle database connection failed:', error.message));

module.exports = pool;
