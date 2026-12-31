const { port } = require('./config/env');
const pool = require('./config/database');
const { professorPool, closeAll } = require('./config/database');
const app = require('./app');
const { checkAiConnection } = require('./services/aiClient');

async function start() {
  await pool.query('SELECT 1');
  console.log('Database connected');
  try {
    await professorPool.query('SELECT 1');
    console.log('Professor database connected');
  } catch (error) {
    console.warn('Professor database is not ready:', error.message || error.code);
  }

  const server = app.listen(port, (error) => {
    if (error) {
      console.error('Could not start the server:', error.message);
      process.exit(1);
    }
    console.log(`Server running on port ${port}`);
    checkAiConnection();
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => closeAll()));
  }
}

start().catch((error) => {
  console.error('Could not connect to the database:', error.message || error.code);
  process.exit(1);
});
