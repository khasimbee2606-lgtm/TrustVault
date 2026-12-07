import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';

export const DEV_TEST_ACCOUNTS = [
  {
    name: 'Vault Owner',
    email: 'owner@trustvault.test',
    password: 'Owner@123',
  },
  {
    name: 'User A',
    email: 'user1@trustvault.test',
    password: 'User@123',
  },
  {
    name: 'User B',
    email: 'user2@trustvault.test',
    password: 'User@123',
  },
];

/**
 * Seeds development test accounts ONLY in development or test environments.
 * Never creates default accounts in production.
 */
export async function seedDevAccounts() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed development test accounts in production environment.');
  }

  let createdCount = 0;

  for (const account of DEV_TEST_ACCOUNTS) {
    const email = account.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) continue;

    const passwordHash = await bcrypt.hash(account.password, 12);
    await prisma.user.create({
      data: {
        name: account.name,
        email,
        passwordHash,
      },
    });
    createdCount += 1;
  }

  return createdCount;
}
