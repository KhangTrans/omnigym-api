import 'dotenv/config';
import { PrismaClient, session_status_enum, customer_package_status_enum, plan_status_enum, dayoff_status_enum } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({
  connectionString,
  ssl: connectionString?.includes('supabase.com')
    ? { rejectUnauthorized: false }
    : undefined,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function seedSchedules() {
  console.log('🚀 Bắt đầu tạo dữ liệu thời khóa biểu & ca dạy Huấn luyện viên...');

  // 1. Lấy danh sách HLV, Hội viên và Gói tập PT
  const trainers = await prisma.trainer.findMany({ take: 6 });
  const customers = await prisma.customer.findMany({ take: 5 });
  const ptPackages = await prisma.package.findMany({ where: { type: 'PT' } });

  if (trainers.length === 0 || customers.length === 0 || ptPackages.length === 0) {
    console.error('❌ Thiếu dữ liệu nền tảng (cần tối thiểu 1 Trainer, 1 Customer, 1 PT Package)');
    return;
  }

  // 2. Tạo hợp đồng gói tập PT (customer_packages)
  console.log('📦 Đang tạo hợp đồng gói tập cho học viên...');
  const createdCPkgs: any[] = [];

  for (let i = 0; i < customers.length; i++) {
    const cus = customers[i];
    const trn = trainers[i % trainers.length];
    const pkg = ptPackages[i % ptPackages.length];

    const cpkg = await prisma.customer_packages.create({
      data: {
        cus_id: cus.id,
        pkg_id: pkg.id,
        trn_id: trn.id,
        actual_price: 5000000 + i * 1500000,
        start_date: new Date('2026-09-01'),
        end_date: new Date('2026-12-31'),
        total_sessions: pkg.totalSessions || 20,
        remaining_sessions: Math.max(2, (pkg.totalSessions || 20) - (i + 4)),
        status: customer_package_status_enum.ACTIVE,
      },
    });
    createdCPkgs.push({ cpkg, cus, trn, pkg });
  }

  // 3. Tạo giáo án tập luyện mẫu (Workout Plans)
  console.log('📋 Đang tạo giáo án huấn luyện thể hình...');
  const workoutPlans: any[] = [];
  const planTitles = [
    { title: 'Giáo án Tăng Cơ Hypertrophy 8 tuần', goal: 'Tăng cơ giảm mỡ' },
    { title: 'Chương trình Giảm Mỡ Siết Nét (Lean Cut)', goal: 'Giảm mỡ toàn thân' },
    { title: 'Kế hoạch Phục Hồi Thể Lực & Mobility', goal: 'Phục hồi chức năng' },
    { title: 'Giáo án Sức Mạnh Nền Tảng Power Strength', goal: 'Tăng cường sức mạnh' },
  ];

  for (let i = 0; i < planTitles.length; i++) {
    const item = planTitles[i];
    const trn = trainers[i % trainers.length];
    const cus = customers[i % customers.length];

    const plan = await prisma.workoutPlan.create({
      data: {
        trainerId: trn.id,
        cus_id: cus.id,
        plan_name: item.title,
        goal: item.goal,
        durationWeeks: 8,
        version: 1,
        status: plan_status_enum.ACTIVE,
      },
    });
    workoutPlans.push(plan);
  }

  // 4. Tạo các ca dạy (Workout Sessions)
  console.log('⏰ Đang tạo danh sách ca dạy thực tế...');

  const sessionTemplates = [
    // --- NGÀY HÔM NAY: 2026-10-04 (Chủ Nhật) ---
    {
      dayOffset: 0,
      startH: 7,
      startM: 0,
      endH: 8,
      endM: 0,
      trnIdx: 0,
      cusIdx: 0,
      status: session_status_enum.COMPLETED,
      notes: 'Khởi động kỹ xoay khớp vai, tập bài Barbell Bench Press 4 hiệp x 10 reps',
      rpe: 8,
    },
    {
      dayOffset: 0,
      startH: 8,
      startM: 30,
      endH: 9,
      endM: 30,
      trnIdx: 1,
      cusIdx: 1,
      status: session_status_enum.COMPLETED,
      notes: 'Yoga trị liệu giãn cơ đùi sau và lưng dưới, cải thiện tư thế đứng',
      rpe: 6,
    },
    {
      dayOffset: 0,
      startH: 10,
      startM: 0,
      endH: 11,
      endM: 0,
      trnIdx: 2,
      cusIdx: 2,
      status: session_status_enum.COMPLETED,
      notes: 'Tập bổ trợ khớp gối, Romanian Deadlift với tạ đòn 50kg',
      rpe: 7,
    },
    {
      dayOffset: 0,
      startH: 14,
      startM: 0,
      endH: 15,
      endM: 0,
      trnIdx: 3,
      cusIdx: 3,
      status: session_status_enum.SCHEDULED,
      notes: 'Tập tổ hợp Kickboxing đấm thẳng 1-2 và né đòn phản công',
      rpe: null,
    },
    {
      dayOffset: 0,
      startH: 16,
      startM: 0,
      endH: 17,
      endM: 0,
      trnIdx: 4,
      cusIdx: 4,
      status: session_status_enum.SCHEDULED,
      notes: 'HIIT Tabata 20s/10s siết mỡ bụng và bài Hip Thrust kích hoạt cơ mông',
      rpe: null,
    },
    {
      dayOffset: 0,
      startH: 18,
      startM: 0,
      endH: 19,
      endM: 0,
      trnIdx: 0,
      cusIdx: 1,
      status: session_status_enum.SCHEDULED,
      notes: 'Giờ cao điểm tối: Chỉnh kỹ thuật Squat và Overhead Press',
      rpe: null,
    },
    {
      dayOffset: 0,
      startH: 18,
      startM: 30,
      endH: 19,
      endM: 30,
      trnIdx: 2,
      cusIdx: 0,
      status: session_status_enum.SCHEDULED,
      notes: 'Giờ cao điểm tối: Cardio leo dốc và xà đơn bổ trợ xô lưng',
      rpe: null,
    },
    {
      dayOffset: 0,
      startH: 20,
      startM: 0,
      endH: 21,
      endM: 0,
      trnIdx: 1,
      cusIdx: 3,
      status: session_status_enum.SCHEDULED,
      notes: 'Bài tập Core bụng và giãn cơ trước khi nghỉ ngơi',
      rpe: null,
    },

    // --- CÁC NGÀY TRƯỚC TRONG TUẦN HIỆN TẠI (2026-09-28 đến 2026-10-03) ---
    {
      dayOffset: -6, // Thứ 2 28/09
      startH: 8,
      startM: 0,
      endH: 9,
      endM: 0,
      trnIdx: 0,
      cusIdx: 0,
      status: session_status_enum.COMPLETED,
      notes: 'Đầu tuần test 1RM bài Bench Press, học viên đạt 75kg',
      rpe: 9,
    },
    {
      dayOffset: -6,
      startH: 18,
      startM: 0,
      endH: 19,
      endM: 0,
      trnIdx: 1,
      cusIdx: 2,
      status: session_status_enum.COMPLETED,
      notes: 'Thực hiện 5 hiệp Squat và 4 hiệp Leg Extension',
      rpe: 8,
    },
    {
      dayOffset: -5, // Thứ 3 29/09
      startH: 9,
      startM: 0,
      endH: 10,
      endM: 0,
      trnIdx: 2,
      cusIdx: 3,
      status: session_status_enum.COMPLETED,
      notes: 'Khởi động tim mạch và tập xà kép Dips',
      rpe: 7,
    },
    {
      dayOffset: -5,
      startH: 17,
      startM: 30,
      endH: 18,
      endM: 30,
      trnIdx: 3,
      cusIdx: 4,
      status: session_status_enum.RESCHEDULED,
      notes: 'Học viên xin đổi giờ từ chiều sang tối',
      rpe: null,
    },
    {
      dayOffset: -4, // Thứ 4 30/09
      startH: 8,
      startM: 0,
      endH: 9,
      endM: 0,
      trnIdx: 4,
      cusIdx: 1,
      status: session_status_enum.COMPLETED,
      notes: 'Tập cơ lưng xô: Lat Pulldown và Dumbbell Row',
      rpe: 8,
    },
    {
      dayOffset: -4,
      startH: 18,
      startM: 0,
      endH: 19,
      endM: 0,
      trnIdx: 0,
      cusIdx: 2,
      status: session_status_enum.COMPLETED,
      notes: 'Huấn luyện kỹ thuật Deadlift chuẩn form không đau lưng',
      rpe: 8,
    },
    {
      dayOffset: -3, // Thứ 5 01/10
      startH: 10,
      startM: 0,
      endH: 11,
      endM: 0,
      trnIdx: 1,
      cusIdx: 3,
      status: session_status_enum.COMPLETED,
      notes: 'Tập chân và mông: Bulgarian Split Squat',
      rpe: 9,
    },
    {
      dayOffset: -3,
      startH: 19,
      startM: 0,
      endH: 20,
      endM: 0,
      trnIdx: 2,
      cusIdx: 0,
      status: session_status_enum.CANCELLED,
      notes: 'Học viên bận công tác đột xuất, báo hủy ca trước 24h',
      rpe: null,
    },
    {
      dayOffset: -2, // Thứ 6 02/10
      startH: 8,
      startM: 30,
      endH: 9,
      endM: 30,
      trnIdx: 3,
      cusIdx: 2,
      status: session_status_enum.COMPLETED,
      notes: 'Tập vai và tay trước: Military Press + Bicep Curl',
      rpe: 7,
    },
    {
      dayOffset: -2,
      startH: 18,
      startM: 0,
      endH: 19,
      endM: 0,
      trnIdx: 4,
      cusIdx: 4,
      status: session_status_enum.COMPLETED,
      notes: 'Cardio chạy dốc 30 phút và plank liên hoàn',
      rpe: 8,
    },
    {
      dayOffset: -1, // Thứ 7 03/10
      startH: 9,
      startM: 0,
      endH: 10,
      endM: 0,
      trnIdx: 0,
      cusIdx: 4,
      status: session_status_enum.COMPLETED,
      notes: 'Cuối tuần tổng kết tiến độ thể hình, cân đo InBody',
      rpe: 7,
    },
    {
      dayOffset: -1,
      startH: 15,
      startM: 0,
      endH: 16,
      endM: 0,
      trnIdx: 1,
      cusIdx: 0,
      status: session_status_enum.COMPLETED,
      notes: 'Giãn cơ Foam Roller toàn thân',
      rpe: 6,
    },

    // --- TUẦN KẾ TIẾP (2026-10-05 đến 2026-10-10) ---
    {
      dayOffset: 1, // Thứ 2 05/10
      startH: 8,
      startM: 0,
      endH: 9,
      endM: 0,
      trnIdx: 0,
      cusIdx: 0,
      status: session_status_enum.SCHEDULED,
      notes: 'Mở đầu tuần mới: Tập ngực với Tạ đơn Incline Dumbbell Press',
      rpe: null,
    },
    {
      dayOffset: 1,
      startH: 18,
      startM: 0,
      endH: 19,
      endM: 0,
      trnIdx: 2,
      cusIdx: 1,
      status: session_status_enum.SCHEDULED,
      notes: 'Ca tối giờ cao điểm: Tập thân dưới Leg Day',
      rpe: null,
    },
    {
      dayOffset: 2, // Thứ 3 06/10
      startH: 10,
      startM: 0,
      endH: 11,
      endM: 0,
      trnIdx: 3,
      cusIdx: 2,
      status: session_status_enum.SCHEDULED,
      notes: 'Tập boxing phản xạ và di chuyển chân footwork',
      rpe: null,
    },
    {
      dayOffset: 3, // Thứ 4 07/10
      startH: 17,
      startM: 0,
      endH: 18,
      endM: 0,
      trnIdx: 4,
      cusIdx: 3,
      status: session_status_enum.SCHEDULED,
      notes: 'Siết eo và kích hoạt cơ mông chuyên sâu',
      rpe: null,
    },
    {
      dayOffset: 4, // Thứ 5 08/10
      startH: 8,
      startM: 30,
      endH: 9,
      endM: 30,
      trnIdx: 0,
      cusIdx: 4,
      status: session_status_enum.SCHEDULED,
      notes: 'Bài tập lưng xô và tay sau',
      rpe: null,
    },
    {
      dayOffset: 5, // Thứ 6 09/10
      startH: 18,
      startM: 30,
      endH: 19,
      endM: 30,
      trnIdx: 1,
      cusIdx: 0,
      status: session_status_enum.SCHEDULED,
      notes: 'Tập toàn thân Full-Body và kéo giãn cơ',
      rpe: null,
    },
  ];

  const nowBase = new Date('2026-10-04T00:00:00+07:00');

  let sessionCount = 0;
  for (const t of sessionTemplates) {
    const sessionDate = new Date(nowBase);
    sessionDate.setDate(nowBase.getDate() + t.dayOffset);

    const startTime = new Date(sessionDate);
    startTime.setHours(t.startH, t.startM, 0, 0);

    const endTime = new Date(sessionDate);
    endTime.setHours(t.endH, t.endM, 0, 0);

    const contract = createdCPkgs[t.cusIdx % createdCPkgs.length];
    const trn = trainers[t.trnIdx % trainers.length];
    const plan = workoutPlans[t.cusIdx % workoutPlans.length];

    await prisma.workoutSession.create({
      data: {
        cpkg_id: contract.cpkg.cpkg_id,
        trn_id: trn.id,
        cus_id: contract.cus.id,
        plan_id: plan.id,
        startTime,
        endTime,
        status: t.status,
        session_notes: t.notes,
        trainer_feedback: t.rpe ? JSON.stringify({ rpeScore: t.rpe, strengths: 'Hội viên hoàn thành tốt buổi tập.' }) : null,
      },
    });
    sessionCount++;
  }

  // 5. Tạo ngày nghỉ phép của HLV (Trainer Day-off)
  console.log('🏖️ Đang tạo lịch nghỉ phép đã phê duyệt của HLV...');
  const dayOff1 = await prisma.trainerDayOff.create({
    data: {
      trainerId: trainers[0].id,
      off_date: new Date('2026-10-06'),
      reason: 'Nghỉ phép cá nhân giải quyết việc gia đình',
      status: dayoff_status_enum.APPROVED,
    },
  });

  const dayOff2 = await prisma.trainerDayOff.create({
    data: {
      trainerId: trainers[1].id,
      off_date: new Date('2026-10-08'),
      reason: 'Nghỉ định kỳ tham gia khóa tập huấn chứng chỉ quốc tế',
      status: dayoff_status_enum.APPROVED,
    },
  });

  console.log(`✅ Hoàn thành khởi tạo dữ liệu!
  - Đã tạo: ${createdCPkgs.length} hợp đồng gói tập PT (customer_packages)
  - Đã tạo: ${workoutPlans.length} giáo án tập luyện (workout_plans)
  - Đã tạo: ${sessionCount} ca dạy huấn luyện (workout_sessions)
  - Đã tạo: 2 lịch nghỉ phép của HLV (trainer_day_offs)
  `);
}

seedSchedules()
  .catch((err) => {
    console.error('❌ Lỗi khi seed dữ liệu:', err);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
