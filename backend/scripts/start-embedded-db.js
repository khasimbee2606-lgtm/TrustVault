import EmbeddedPostgres from 'embedded-postgres';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../.pgdata');

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'postgres',
  port: 5432,
  persistent: true,
});

async function main() {
  try {
    await pg.initialise();
  } catch (err) {
    if (!String(err?.message || '').includes('already exists')) {
      // Directory may already be initialized; start() will proceed
    }
  }

  await pg.start();
  try {
    await pg.createDatabase('trustvault');
    console.log('[TrustVault DB] Created database "trustvault".');
  } catch {
    console.log('[TrustVault DB] Database "trustvault" already exists.');
  }

  console.log('[TrustVault DB] PostgreSQL running on postgresql://postgres:postgres@localhost:5432/trustvault');

  const shutdown = async () => {
    console.log('\n[TrustVault DB] Stopping PostgreSQL...');
    await pg.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[TrustVault DB] Failed to start embedded PostgreSQL:', err);
  process.exit(1);
});
