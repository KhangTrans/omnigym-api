import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

async function run() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  const pool = new Pool({
    connectionString,
    ssl: connectionString?.includes('supabase.com') ? { rejectUnauthorized: false } : undefined,
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const trainers = await prisma.trainer.findMany({
      select: {
        id: true,
        fullName: true,
        accounts: { select: { id: true, email: true } },
        customer_packages: {
          where: { status: 'ACTIVE' },
          select: {
            cus_id: true,
            customers: { select: { id: true, fullName: true, customerCode: true } },
          },
        },
      },
    });
    console.log('Trainers & assigned customers:');
    for (const t of trainers) {
      console.log(`- Trainer: ${t.fullName} (${t.accounts?.email}) [ID: ${t.id}]`);
      console.log(`  Assigned customers (${t.customer_packages.length}):`);
      for (const cp of t.customer_packages) {
        console.log(`    * ${cp.customers.fullName} (${cp.customers.customerCode}) [ID: ${cp.cus_id}]`);
      }
    }
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

run();
