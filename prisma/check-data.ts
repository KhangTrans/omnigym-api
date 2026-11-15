import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

async function main() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  const pool = new Pool({
    connectionString,
    ssl: connectionString?.includes('supabase.com')
      ? { rejectUnauthorized: false }
      : undefined,
  });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const trainers = await prisma.trainer.findMany({
      select: { id: true, fullName: true, accounts: { select: { email: true } } },
      take: 5,
    });
    console.log('Trainers:', JSON.stringify(trainers, null, 2));

    const customers = await prisma.customer.findMany({
      select: { id: true, fullName: true, customerCode: true, accounts: { select: { email: true } } },
      take: 5,
    });
    console.log('Customers:', JSON.stringify(customers, null, 2));

    const exercises = await prisma.exercise.findMany({
      select: { id: true, name: true, muscle_group: true },
      take: 5,
    });
    console.log('Exercises:', JSON.stringify(exercises, null, 2));

    const customerPackages = await prisma.customer_packages.findMany({
      where: { status: 'ACTIVE' },
      select: { cpkg_id: true, cus_id: true, trn_id: true, status: true },
      take: 5,
    });
    console.log('Active Customer Packages:', JSON.stringify(customerPackages, null, 2));

    const alerts = await (prisma as any).plateauAlert.findMany({
      take: 10,
    });
    console.log('Existing Plateau Alerts count:', alerts.length);
    console.log('Existing Plateau Alerts:', JSON.stringify(alerts, null, 2));
  } catch (err) {
    console.error('Error checking DB:', err);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
