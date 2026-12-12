const { PORT, DB_FILE, SEED_IF_EMPTY } = require('./config/env');
const app = require('./app');
const { get } = require('./config/db');
const { closeExpiredAttempts } = require('./utils/examGrading');

async function start() {
  if (!get('SELECT COUNT(*) AS n FROM users').n) {
    if (SEED_IF_EMPTY) await require('../scripts/seed')({ quick: true });
    else console.log('The database is empty. Run: npm run seed');
  }

  const server = app.listen(PORT, (err) => {
    if (err) {
      console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Change PORT in .env` : err);
      process.exit(1);
    }
    console.log(`API running on http://localhost:${PORT}/api/health`);
    console.log(`Database: ${DB_FILE}`);
  });

  // Every 15 seconds, submit the attempts of students whose exam time is over.
  setInterval(() => {
    try {
      closeExpiredAttempts();
    } catch (err) {
      console.error('Auto-submit failed:', err.message);
    }
  }, 15000).unref();

  // Ctrl+C sends SIGINT, a cloud host sends SIGTERM.
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
}

start().catch((err) => {
  console.error('The server could not start:', err.message);
  process.exit(1);
});
