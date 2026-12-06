const config = require('./config');
const { waitForDb, migrate, pool } = require('./db');
const seed = require('./seed');
const app = require('./app');

async function main() {
  await waitForDb();
  await migrate();
  await seed();
  const server = app.listen(config.port, () => console.log(`API listening on :${config.port}`));

  const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
