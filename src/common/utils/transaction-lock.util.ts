import { Prisma } from '@prisma/client';

/** Take locks in a consistent order; PostgreSQL releases them at transaction end. */
export async function lockTransactionKeys(
  tx: Prisma.TransactionClient,
  keys: string[],
): Promise<void> {
  for (const key of [...new Set(keys)].sort()) {
    // Return an integer because Prisma cannot deserialize PostgreSQL's void type.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${key}::text, 0))`;
  }
}
