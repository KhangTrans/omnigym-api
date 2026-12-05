import 'dotenv/config';
import {
  PrismaClient,
  checkin_method_enum,
  checkin_status_enum,
  session_status_enum,
  customer_package_status_enum,
  plan_status_enum,
  plateau_alert_status_enum,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) throw new Error('Missing database URL');
const pool = new Pool({
  connectionString: url,
  ssl: url.includes('supabase.com') ? { rejectUnauthorized: false } : undefined,
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const EMAIL = 'minhcongnguyen23102004@gmail.com';
const MARKER = '[DEMO-MINH-PROGRESS]';
const at = (date: string, time: string) => new Date(`${date}T${time}+07:00`);

async function main() {
  const account = await prisma.account.findUnique({
    where: { email: EMAIL },
    include: { customers: true },
  });
  if (!account?.customers) throw new Error('Target customer not found');
  const customer = account.customers;

  // Restore the package changed by the first, incorrect run.
  const wrongPackage = await prisma.customer_packages.findUnique({
    where: { cpkg_id: '0a72befc-0a44-4dbc-afe0-325c6626c1c4' },
  });
  if (wrongPackage) {
    await prisma.customer_packages.update({
      where: { cpkg_id: wrongPackage.cpkg_id },
      data: {
        start_date: new Date('2027-01-11'),
        end_date: new Date('2027-03-12'),
        total_sessions: 10,
        remaining_sessions: 6,
      },
    });
  }

  // Remove only records carrying the marker created by the first incorrect run.
  const badSessions = await prisma.workoutSession.findMany({
    where: { cus_id: customer.id, session_notes: { startsWith: MARKER } },
    select: { sess_id: true },
  });
  for (const session of badSessions) {
    await prisma.workout_logs.deleteMany({ where: { sess_id: session.sess_id } });
    await prisma.workoutSession.delete({ where: { sess_id: session.sess_id } });
  }
  await prisma.checkInLog.deleteMany({
    where: {
      customerId: customer.id,
      customerPackageId: '0a72befc-0a44-4dbc-afe0-325c6626c1c4',
      checkInTime: {
        gte: new Date('2026-10-01'),
        lt: new Date('2026-11-29T23:59:59+07:00'),
      },
    },
  });

  const pkg = await prisma.customer_packages.findFirst({
    where: {
      cus_id: customer.id,
      status: customer_package_status_enum.ACTIVE,
      packages: { type: 'PT', name: { contains: 'Total Transformation' } },
    },
    include: { packages: true, trainers: true },
  });
  if (!pkg?.trn_id || !pkg.trainers) {
    throw new Error('Target Total Transformation active package not found');
  }

  const plan = await prisma.workoutPlan.findFirst({
    where: { cus_id: customer.id, trainerId: pkg.trn_id, status: plan_status_enum.ACTIVE },
    orderBy: { version: 'desc' },
    include: { workout_plan_details: { include: { exercises: true } } },
  });
  if (!plan) throw new Error('Active plan not found');

  const details = [
    plan.workout_plan_details.find((d) => d.exercises.name.toLowerCase().includes('bench press')),
    plan.workout_plan_details.find((d) => d.exercises.name.toLowerCase().includes('incline')),
    plan.workout_plan_details.find((d) => d.exercises.name.toLowerCase().includes('lat pull')),
    plan.workout_plan_details.find((d) => d.exercises.name.toLowerCase().includes('shoulder press')),
  ].filter(Boolean) as typeof plan.workout_plan_details;
  const staff = await prisma.staff.findFirst();
  const days = [
    ['2026-10-02', '42.5', '7.5'],
    ['2026-10-09', '42.5', '7.5'],
    ['2026-10-16', '45', '8'],
    ['2026-10-23', '45', '8'],
    ['2026-10-30', '45', '8.2'],
    ['2026-11-06', '45', '8.4'],
    ['2026-11-13', '45', '8.5'],
    ['2026-11-20', '45', '8.6'],
  ] as const;

  await prisma.customer_packages.update({
    where: { cpkg_id: pkg.cpkg_id },
    data: {
      start_date: new Date('2026-10-01'),
      end_date: new Date('2027-01-01'),
      total_sessions: 36,
      remaining_sessions: 25,
    },
  });

  for (const [date, benchWeight, rpe] of days) {
    const note = `${MARKER} ${date} — Buổi Push/Pull hypertrophy theo dõi Bench Press.`;
    const existing = await prisma.workoutSession.findFirst({
      where: { cus_id: customer.id, session_notes: note },
    });
    const session = existing ?? (await prisma.workoutSession.create({
      data: {
        cpkg_id: pkg.cpkg_id,
        trn_id: pkg.trn_id,
        cus_id: customer.id,
        plan_id: plan.id,
        startTime: at(date, '18:00:00'),
        endTime: at(date, '19:15:00'),
        status: session_status_enum.COMPLETED,
        session_notes: note,
        trainer_feedback: JSON.stringify({
          techniqueScore: 8,
          focusScore: 8,
          enduranceScore: 8,
          rpeScore: Number(rpe),
          strengths: 'Giữ form ổn định, kiểm soát tốt pha hạ tạ.',
          improvements: 'Tăng nhẹ volume phụ trợ và ưu tiên hồi phục vai.',
          recoveryAdvice: 'Bổ sung đủ đạm, uống nước và ngủ tối thiểu 7 giờ.',
          submittedAt: at(date, '19:30:00').toISOString(),
        }),
        customer_feedback: 'Buổi tập vừa sức, được HLV chỉnh form kỹ và cảm thấy tiến bộ rõ hơn.',
        completed_at: at(date, '19:30:00'),
        verify_method: 'CUSTOMER_CONFIRMATION',
        completion_requested_at: at(date, '19:20:00'),
      },
    }));

    const weights = [Number(benchWeight), 27.5, 35, 20];
    for (let i = 0; i < details.length; i++) {
      for (let set = 1; set <= 3; set++) {
        const existsLog = await prisma.workout_logs.findFirst({
          where: { sess_id: session.sess_id, pld_id: details[i].pld_id, set_number: set },
        });
        if (!existsLog) {
          await prisma.workout_logs.create({
            data: {
              sess_id: session.sess_id,
              pld_id: details[i].pld_id,
              set_number: set,
              actual_weight_kg: weights[i],
              actual_reps: i === 0 ? 8 : i === 1 ? 10 : 10,
              is_completed: true,
            },
          });
        }
      }
    }

    if (staff) {
      const checkInTime = at(date, '17:45:00');
      const existsCheckin = await prisma.checkInLog.findFirst({
        where: { customerId: customer.id, customerPackageId: pkg.cpkg_id, checkInTime },
      });
      if (!existsCheckin) {
        await prisma.checkInLog.create({
          data: {
            customerId: customer.id,
            customerPackageId: pkg.cpkg_id,
            staffId: staff.id,
            checkInTime,
            checkOutTime: at(date, '19:35:00'),
            method: checkin_method_enum.QR,
            status: checkin_status_enum.SUCCESS,
          },
        });
      }
    }
  }

  const markerReview = `${MARKER} Review sau lộ trình tăng cơ.`;
  await prisma.trainerReview.updateMany({
    where: { customerId: customer.id, comment: markerReview },
    data: { cpkg_id: pkg.cpkg_id, pkg_id: pkg.pkg_id, trainerId: pkg.trn_id },
  });

  const bench = details[0];
  const alert = await prisma.plateauAlert.findFirst({
    where: { customerId: customer.id, exerciseId: bench.ex_id, alertStatus: plateau_alert_status_enum.ACTIVE },
  });
  if (alert) {
    await prisma.plateauAlert.update({
      where: { id: alert.id },
      data: {
        trainerId: pkg.trn_id,
        triggeredAt: at('2026-11-26', '19:40:00'),
        consecutiveWeeks: 3,
        avgRpe: 8.5,
        stagnantVolume: 1080,
        estimated1rm: 57,
        adjustmentNote: null,
      },
    });
  } else {
    await prisma.plateauAlert.create({
      data: {
        customerId: customer.id,
        trainerId: pkg.trn_id,
        exerciseId: bench.ex_id,
        triggeredAt: at('2026-11-26', '19:40:00'),
        consecutiveWeeks: 3,
        avgRpe: 8.5,
        stagnantVolume: 1080,
        estimated1rm: 57,
        alertStatus: plateau_alert_status_enum.ACTIVE,
      },
    });
  }

  console.log(JSON.stringify({
    customer: customer.fullName,
    package: pkg.packages.name,
    packageId: pkg.cpkg_id,
    trainer: pkg.trainers.fullName,
    plan: plan.plan_name,
    sessionsInserted: days.length,
    logsPerSession: details.length * 3,
    checkinsInserted: staff ? days.length : 0,
    plateau: bench.exercises.name,
  }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); await pool.end(); });
