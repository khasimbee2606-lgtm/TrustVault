import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { seedDevAccounts } from './services/seedDevAccounts.js';

const app = createApp();

const server = app.listen(env.PORT, async () => {
  console.log(`[TrustVault API] Listening on http://localhost:${env.PORT}`);
  if (env.NODE_ENV === 'development') {
    try {
      const created = await seedDevAccounts();
      if (created > 0) {
        console.log(`[TrustVault Seed] Provisioned ${created} development test account(s).`);
      }
    } catch (err) {
      console.warn('[TrustVault Seed] Skipped automatic dev seed:', err.message);
    }
  }
});

async function shutdown() {
  console.log('[TrustVault API] Shutting down...');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
