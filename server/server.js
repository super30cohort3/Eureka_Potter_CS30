const { port } = require('./config/env');
const pool = require('./config/database');
const app = require('./app');
const { checkAiConnection } = require('./services/aiClient');

async function start() {
  await pool.query('SELECT 1');
  console.log('Database connected');

  const server = app.listen(port, (error) => {
    if (error) {
      console.error('Could not start the server:', error.message);
      process.exit(1);
    }
    console.log(`Server running on port ${port}`);
    checkAiConnection();
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => pool.end()));
  }
}

start().catch((error) => {
  console.error('Could not connect to the database:', error.message || error.code);
  process.exit(1);
});
