import 'dotenv/config';
import { PrismaClient, checkin_method_enum, checkin_status_enum, session_status_enum, customer_package_status_enum, plan_status_enum, plateau_alert_status_enum, sender_type_enum } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL hoặc DIRECT_URL không tồn tại.');
const pool = new Pool({ connectionString, ssl: connectionString.includes('supabase.com') ? { rejectUnauthorized: false } : undefined });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const EMAIL = 'minhcongnguyen23102004@gmail.com';
const DEMO_MARKER = '[DEMO-MINH-PROGRESS]';
const height = 174;

const metrics = [
  ['2026-10-02', 59.8, 19.8, 30.2],
  ['2026-10-09', 60.2, 19.6, 30.5],
  ['2026-10-16', 60.6, 19.4, 30.8],
  ['2026-10-29', 61.5, 19.1, 31.2],
  ['2026-11-04', 62.2, 18.9, 31.7],
  ['2026-11-09', 62.8, 18.7, 32.0],
  ['2026-11-14', 63.4, 18.5, 32.4],
  ['2026-11-22', 64.1, 18.3, 32.8],
  ['2026-11-26', 64.5, 18.2, 33.0],
] as const;

function bmi(weight: number) {
  return Number((weight / ((height / 100) ** 2)).toFixed(1));
}
function at(date: string, time: string) {
  return new Date(`${date}T${time}+07:00`);
}

async function main() {
  const account = await prisma.account.findUnique({ where: { email: EMAIL }, include: { customers: true } });
  if (!account?.customers) throw new Error(`Không tìm thấy customer với email ${EMAIL}`);
  const customer = account.customers;

  const currentPackage = await prisma.customer_packages.findFirst({
    where: { cus_id: customer.id, status: customer_package_status_enum.ACTIVE, packages: { type: 'PT' } },
    orderBy: { start_date: 'desc' },
    include: { packages: true, trainers: true },
  });
  if (!currentPackage?.trn_id) throw new Error('Customer chưa có gói PT ACTIVE có trainer.');

  const trainer = currentPackage.trainers!;
  const activePlan = await prisma.workoutPlan.findFirst({
    where: { cus_id: customer.id, trainerId: trainer.id, status: plan_status_enum.ACTIVE },
    orderBy: { version: 'desc' },
    include: { workout_plan_details: { include: { exercises: true } } },
  });
  if (!activePlan) throw new Error('Customer chưa có workout plan ACTIVE.');

  const bench = activePlan.workout_plan_details.find((d) => d.exercises.name.toLowerCase().includes('bench press'));
  const incline = activePlan.workout_plan_details.find((d) => d.exercises.name.toLowerCase().includes('incline'));
  const pull = activePlan.workout_plan_details.find((d) => d.exercises.name.toLowerCase().includes('lat pull'));
  const shoulder = activePlan.workout_plan_details.find((d) => d.exercises.name.toLowerCase().includes('shoulder press'));
  const details = [bench, incline, pull, shoulder].filter(Boolean) as typeof activePlan.workout_plan_details;
  if (details.length < 3) throw new Error('Workout plan không có đủ bài tập để tạo workout log.');

  // Làm cho gói PT hiện tại phản ánh đúng một lộ trình đang diễn ra từ đầu tháng 10.
  await prisma.customer_packages.update({
    where: { cpkg_id: currentPackage.cpkg_id },
    data: { start_date: new Date('2026-10-01'), end_date: new Date('2027-01-01'), total_sessions: 36, remaining_sessions: 25 },
  });

  // Cập nhật/điền các mốc InBody theo tiến trình tăng cơ vừa phải, không tạo bản ghi trùng ngày.
  for (const [date, weight, fat, muscle] of metrics) {
    const recordedDate = new Date(date);
    const data = { recordedDate, weightKg: weight, heightCm: height, body_fat_percentage: fat, muscleMassKg: muscle, bmi: bmi(weight) };
    const existing = await prisma.bodyMetric.findFirst({ where: { customerId: customer.id, recordedDate } });
    if (existing) await prisma.bodyMetric.update({ where: { id: existing.id }, data });
    else await prisma.bodyMetric.create({ data: { customerId: customer.id, ...data } });
  }

  const staff = await prisma.staff.findFirst();
  const sessionDays = [
    ['2026-10-02', '42.5', '7.5'],
    ['2026-10-09', '42.5', '7.5'],
    ['2026-10-16', '45', '8'],
    ['2026-10-23', '45', '8'],
    ['2026-10-30', '45', '8.2'],
    ['2026-11-06', '45', '8.4'],
    ['2026-11-13', '45', '8.5'],
    ['2026-11-20', '45', '8.6'],
  ] as const;

  let createdSessions = 0;
  let createdLogs = 0;
  let createdCheckins = 0;
  for (const [date, benchWeight, rpe] of sessionDays) {
    const startTime = at(date, '18:00:00');
    const endTime = at(date, '19:15:00');
    const note = `${DEMO_MARKER} Buổi Push/Pull hypertrophy — theo dõi tiến bộ Bench Press.`;
    let session = await prisma.workoutSession.findFirst({ where: { cus_id: customer.id, session_notes: note } });
    if (!session) {
      session = await prisma.workoutSession.create({
        data: {
          cpkg_id: currentPackage.cpkg_id,
          trn_id: trainer.id,
          cus_id: customer.id,
          plan_id: activePlan.id,
          startTime,
          endTime,
          status: session_status_enum.COMPLETED,
          session_notes: note,
          trainer_feedback: JSON.stringify({ techniqueScore: 8, focusScore: 8, enduranceScore: 8, rpeScore: Number(rpe), strengths: 'Giữ form ổn định, kiểm soát tốt pha hạ tạ.', improvements: 'Tăng nhẹ volume phụ trợ và ưu tiên hồi phục vai.', recoveryAdvice: 'Bổ sung đủ đạm, uống nước và ngủ tối thiểu 7 giờ.', submittedAt: new Date(date + 'T19:30:00+07:00').toISOString() }),
          customer_feedback: 'Buổi tập vừa sức, được HLV chỉnh form kỹ và cảm thấy tiến bộ rõ hơn.',
          completed_at: at(date, '19:30:00'),
          verify_method: 'CUSTOMER_CONFIRMATION',
          completion_requested_at: at(date, '19:20:00'),
        },
      });
      createdSessions++;
    }

    const weights = [Number(benchWeight), 27.5, 35, 20];
    for (let i = 0; i < details.length; i++) {
      const detail = details[i];
      for (let set = 1; set <= 3; set++) {
        const exists = await prisma.workout_logs.findFirst({ where: { sess_id: session.sess_id, pld_id: detail.pld_id, set_number: set } });
        if (!exists) {
          await prisma.workout_logs.create({ data: { sess_id: session.sess_id, pld_id: detail.pld_id, set_number: set, actual_weight_kg: weights[i], actual_reps: i === 0 ? 8 : i === 1 ? 10 : 10, is_completed: true } });
          createdLogs++;
        }
      }
    }

    if (staff) {
      const checkInTime = at(date, '17:45:00');
      const existingCheckin = await prisma.checkInLog.findFirst({ where: { customerId: customer.id, customerPackageId: currentPackage.cpkg_id, checkInTime } });
      if (!existingCheckin) {
        await prisma.checkInLog.create({ data: { customerId: customer.id, customerPackageId: currentPackage.cpkg_id, staffId: staff.id, checkInTime, checkOutTime: at(date, '19:35:00'), method: checkin_method_enum.QR, status: checkin_status_enum.SUCCESS } });
        createdCheckins++;
      }
    }
  }

  // Giữ một cảnh báo ACTIVE duy nhất cho Bench Press để màn hình Plateau hiển thị đúng ngữ cảnh.
  const existingAlert = await prisma.plateauAlert.findFirst({ where: { customerId: customer.id, exerciseId: bench!.ex_id, alertStatus: plateau_alert_status_enum.ACTIVE } });
  if (existingAlert) {
    await prisma.plateauAlert.update({ where: { id: existingAlert.id }, data: { trainerId: trainer.id, triggeredAt: new Date('2026-11-26T19:40:00+07:00'), consecutiveWeeks: 3, avgRpe: 8.5, stagnantVolume: 1080, estimated1rm: 57, adjustmentNote: null } });
  } else {
    await prisma.plateauAlert.create({ data: { customerId: customer.id, trainerId: trainer.id, exerciseId: bench!.ex_id, triggeredAt: new Date('2026-11-26T19:40:00+07:00'), consecutiveWeeks: 3, avgRpe: 8.5, stagnantVolume: 1080, estimated1rm: 57, alertStatus: plateau_alert_status_enum.ACTIVE } });
  }

  const reviewMarker = `${DEMO_MARKER} Review sau lộ trình tăng cơ.`;
  const reviewExists = await prisma.trainerReview.findFirst({ where: { customerId: customer.id, comment: reviewMarker } });
  if (!reviewExists) {
    await prisma.trainerReview.create({ data: { customerId: customer.id, trainerId: trainer.id, cpkg_id: currentPackage.cpkg_id, pkg_id: currentPackage.pkg_id, rating: 5, comment: reviewMarker, reply_comment: 'Cảm ơn bạn đã duy trì đều đặn. Chúng ta sẽ điều chỉnh volume để vượt plateau ở Bench Press.', createdAt: new Date('2026-11-27T20:00:00+07:00') } });
  }

  console.log(JSON.stringify({ customer: customer.fullName, email: EMAIL, trainer: trainer.fullName, package: currentPackage.packages.name, packageId: currentPackage.cpkg_id, activePlan: activePlan.plan_name, insertedSessions: createdSessions, insertedLogs: createdLogs, insertedCheckins: createdCheckins, metrics: metrics.length, plateauExercise: bench!.exercises.name, packageRemainingSessions: 25 }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); await pool.end(); });
