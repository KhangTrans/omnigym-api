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

  const sessions = await prisma.workoutSession.findMany({
    where: { cus_id: 'f98e5189-a4e2-4803-9c5f-4a5a6358d7a1' },
    include: {
      workout_logs: {
        include: { workout_plan_details: true },
      },
    },
    orderBy: { startTime: 'desc' },
  });
  console.log('Sessions count:', sessions.length);
  for (const s of sessions) {
    console.log(`Session: ${s.sess_id} | Status: ${s.status} | Start: ${s.startTime.toISOString()}`);
    for (const l of s.workout_logs) {
      console.log(`  Log: ex_id=${l.workout_plan_details?.ex_id} weight=${l.actual_weight_kg} reps=${l.actual_reps} completed=${l.is_completed}`);
    }
  }
  await prisma.$disconnect();
  await pool.end();
}

run();
