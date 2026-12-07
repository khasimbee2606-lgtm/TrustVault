import { prisma } from '../src/lib/prisma.js';
import { seedDevAccounts } from '../src/services/seedDevAccounts.js';

async function main() {
  const created = await seedDevAccounts();
  console.log(`[TrustVault Seed] Verified dev test accounts (${created} newly created).`);
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error('[TrustVault Seed] Error:', err.message);
  await prisma.$disconnect();
  process.exit(1);
});
