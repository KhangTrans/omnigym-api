import 'dotenv/config';
import { PrismaClient, RoleType, Gender, GymChainStatus, PackageType, ExerciseCategory, MuscleGroup } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as bcrypt from 'bcryptjs';

async function main() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL hoặc DIRECT_URL không tìm thấy trong file .env');
  }

  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('supabase.com')
      ? { rejectUnauthorized: false }
      : undefined,
  });

  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    console.log('🌱 Bắt đầu nạp dữ liệu khởi tạo cho OmniGym Solution (40 Bảng - Gym Chains & Online PT Booking)...');

    // ─────────────────────────────────────────────────────────────
    // 1. TẠO TÀI KHOẢN ADMIN SÀN (SystemAdmin)
    // ─────────────────────────────────────────────────────────────
    console.log('🛡️ Khởi tạo Quản trị viên Sàn (SystemAdmin)...');
    const adminPassword = await bcrypt.hash('admin123', 10);
    const adminAccount = await prisma.account.upsert({
      where: { email: 'admin@omnigym.com' },
      update: {
        passwordHash: adminPassword,
        role: RoleType.SYSTEM_ADMIN,
        isActive: true,
      },
      create: {
        email: 'admin@omnigym.com',
        passwordHash: adminPassword,
        role: RoleType.SYSTEM_ADMIN,
        phoneNumber: '0901234567',
        avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=600',
        isActive: true,
      },
    });

    await prisma.systemAdmin.upsert({
      where: { accountId: adminAccount.id },
      update: {},
      create: {
        accountId: adminAccount.id,
        adminCode: 'ADM001',
        fullName: 'Quản trị viên Nền tảng OmniGym',
      },
    });
    console.log(`✅ SystemAdmin: ${adminAccount.email} (Mã: ADM001 | Mật khẩu: admin123)`);

    // ─────────────────────────────────────────────────────────────
    // 2. TẠO NHÂN VIÊN VẬN HÀNH SÀN (SystemStaff)
    // ─────────────────────────────────────────────────────────────
    console.log('💼 Khởi tạo Nhân viên Vận hành Sàn (SystemStaff)...');
    const sysStaffPassword = await bcrypt.hash('sysstaff123', 10);
    const sysStaffAccount = await prisma.account.upsert({
      where: { email: 'sysstaff@omnigym.com' },
      update: {
        passwordHash: sysStaffPassword,
        role: RoleType.SYSTEM_STAFF,
        isActive: true,
      },
      create: {
        email: 'sysstaff@omnigym.com',
        passwordHash: sysStaffPassword,
        role: RoleType.SYSTEM_STAFF,
        phoneNumber: '0901112233',
        avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=600',
        isActive: true,
      },
    });

    const sysStaff = await prisma.systemStaff.upsert({
      where: { accountId: sysStaffAccount.id },
      update: {},
      create: {
        accountId: sysStaffAccount.id,
        staffCode: 'SYSS001',
        fullName: 'Nguyễn Bích Ngọc - Chuyên viên Thẩm định Sàn',
        department: 'OPERATIONS',
      },
    });
    console.log(`✅ SystemStaff: ${sysStaffAccount.email} (Mã: SYSS001 | Mật khẩu: sysstaff123)`);

    // ─────────────────────────────────────────────────────────────
    // 3. TẠO CHỦ CHUỖI PHÒNG GYM (Owner) & DOANH NGHIỆP CHUỖI (GymChain)
    // ─────────────────────────────────────────────────────────────
    console.log('👑 Khởi tạo Chủ chuỗi phòng gym (Owner) & Chuỗi (GymChain)...');
    const ownerPassword = await bcrypt.hash('owner123', 10);
    const ownerAccount = await prisma.account.upsert({
      where: { email: 'owner@omnigym.com' },
      update: {
        passwordHash: ownerPassword,
        role: RoleType.OWNER,
        isActive: true,
      },
      create: {
        email: 'owner@omnigym.com',
        passwordHash: ownerPassword,
        role: RoleType.OWNER,
        phoneNumber: '0909998877',
        avatarUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?q=80&w=600',
        isActive: true,
      },
    });

    const owner = await prisma.owner.upsert({
      where: { accountId: ownerAccount.id },
      update: {},
      create: {
        accountId: ownerAccount.id,
        ownerCode: 'OWN001',
        fullName: 'Trần Hoàng Long (Chủ chuỗi OmniGym Group)',
        companyName: 'Công ty Cổ phần Thể thao & Giải trí OmniFitness',
        taxCode: '0316889988',
      },
    });

    const gymChain = await prisma.gymChain.upsert({
      where: { taxCode: '0316889988' },
      update: {},
      create: {
        ownerId: owner.id,
        name: 'OmniGym Premium Fitness Chain',
        logoUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=400',
        businessLicense: 'GPKD-HCM-2026-9988',
        taxCode: '0316889988',
        website: 'https://omnigym.com',
        status: GymChainStatus.APPROVED,
        description: 'Chuỗi tổ hợp phòng tập thể hình, Yoga và huấn luyện cá nhân cao cấp chuẩn quốc tế.',
      },
    });
    console.log(`✅ Owner: ${ownerAccount.email} & GymChain: ${gymChain.name}`);

    // ─────────────────────────────────────────────────────────────
    // 4. TẠO 2 CHI NHÁNH PHÒNG TẬP (Branches)
    // ─────────────────────────────────────────────────────────────
    console.log('🏢 Khởi tạo 2 Chi nhánh phòng tập (Branches)...');
    let branch1 = await prisma.branch.findFirst({ where: { chainId: gymChain.id, name: { contains: 'Bến Thành' } } });
    if (!branch1) {
      branch1 = await prisma.branch.create({
        data: {
          chainId: gymChain.id,
          name: 'OmniGym Bến Thành - Quận 1',
          address: 'Số 123 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
          phone: '02871098881',
          email: 'benthanh@omnigym.com',
          latitude: 10.7725,
          longitude: 106.6912,
          openingTime: '05:30:00',
          closingTime: '22:00:00',
          isActive: true,
        },
      });
    }

    let branch2 = await prisma.branch.findFirst({ where: { chainId: gymChain.id, name: { contains: 'Thảo Điền' } } });
    if (!branch2) {
      branch2 = await prisma.branch.create({
        data: {
          chainId: gymChain.id,
          name: 'OmniGym Thảo Điền - TP. Thủ Đức',
          address: 'Số 45 Xuân Thủy, Phường Thảo Điền, TP. Thủ Đức, TP. Hồ Chí Minh',
          phone: '02871098882',
          email: 'thaodien@omnigym.com',
          latitude: 10.8038,
          longitude: 106.7356,
          openingTime: '05:30:00',
          closingTime: '22:00:00',
          isActive: true,
        },
      });
    }
    console.log(`✅ Đã tạo 2 chi nhánh: [1] ${branch1.name} & [2] ${branch2.name}`);

    // ─────────────────────────────────────────────────────────────
    // 5. TẠO QUẢN LÝ CHI NHÁNH (Manager) & LỄ TÂN (Staff)
    // ─────────────────────────────────────────────────────────────
    console.log('👔 Khởi tạo Quản lý chi nhánh (Manager) & Lễ tân (Staff)...');
    const managerPassword = await bcrypt.hash('manager123', 10);
    const managerAccount = await prisma.account.upsert({
      where: { email: 'manager@omnigym.com' },
      update: {
        passwordHash: managerPassword,
        role: RoleType.MANAGER,
        isActive: true,
      },
      create: {
        email: 'manager@omnigym.com',
        passwordHash: managerPassword,
        role: RoleType.MANAGER,
        phoneNumber: '0908889999',
        avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=600',
        isActive: true,
      },
    });

    await prisma.manager.upsert({
      where: { accountId: managerAccount.id },
      update: { branchId: branch1.id },
      create: {
        accountId: managerAccount.id,
        branchId: branch1.id,
        managerCode: 'MGR001',
        fullName: 'Lê Văn Nam (Quản lý CN Bến Thành)',
        identityCard: '079090112233',
      },
    });

    const staffPassword = await bcrypt.hash('staff123', 10);
    const staffAccount = await prisma.account.upsert({
      where: { email: 'staff@omnigym.com' },
      update: {
        passwordHash: staffPassword,
        role: RoleType.STAFF,
        isActive: true,
      },
      create: {
        email: 'staff@omnigym.com',
        passwordHash: staffPassword,
        role: RoleType.STAFF,
        phoneNumber: '0907778888',
        avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=600',
        isActive: true,
      },
    });

    await prisma.staff.upsert({
      where: { accountId: staffAccount.id },
      update: { branchId: branch1.id },
      create: {
        accountId: staffAccount.id,
        branchId: branch1.id,
        staffCode: 'STF001',
        fullName: 'Nguyễn Thị Mai (Lễ tân CN Bến Thành)',
        position: 'RECEPTIONIST',
      },
    });
    console.log(`✅ Manager: ${managerAccount.email} & Staff: ${staffAccount.email} tại chi nhánh 1.`);

    // ─────────────────────────────────────────────────────────────
    // 6. TẠO 5 HUẤN LUYỆN VIÊN (Trainers) & KHUNG GIỜ RẢNH (Online PT Booking)
    // ─────────────────────────────────────────────────────────────
    console.log('🏋️ Khởi tạo 5 Huấn luyện viên & Khung giờ rảnh đặt lịch online...');
    const trainerData = [
      { email: 'pt.hoangnam@omnigym.com', code: 'TRN001', name: 'Nguyễn Hoàng Nam', spec: ['Tăng cơ', 'Powerlifting'], rate: 500000, branch: branch1.id },
      { email: 'pt.thutrang@omnigym.com', code: 'TRN002', name: 'Trần Thu Trang', spec: ['Giảm cân', 'Pilates'], rate: 450000, branch: branch1.id },
      { email: 'pt.minhduc@omnigym.com', code: 'TRN003', name: 'Lê Minh Đức', spec: ['Thể hình Cổ điển', 'Dinh dưỡng'], rate: 600000, branch: branch2.id },
      { email: 'pt.honganh@omnigym.com', code: 'TRN004', name: 'Vũ Thị Hồng Ánh', spec: ['Yoga Fitness', 'Core'], rate: 400000, branch: branch2.id },
      { email: 'pt.quocbao@omnigym.com', code: 'TRN005', name: 'Phạm Quốc Bảo', spec: ['Tăng cơ nhanh', 'Phá ngưỡng chững tạ'], rate: 700000, branch: branch1.id },
    ];

    const trainerPassword = await bcrypt.hash('trainer123', 10);
    const createdTrainers: any[] = [];

    for (const t of trainerData) {
      const acc = await prisma.account.upsert({
        where: { email: t.email },
        update: { passwordHash: trainerPassword, role: RoleType.TRAINER, isActive: true },
        create: {
          email: t.email,
          passwordHash: trainerPassword,
          role: RoleType.TRAINER,
          phoneNumber: `090300000${t.code.slice(-1)}`,
          avatarUrl: 'https://images.unsplash.com/photo-1567013127542-490d757e51fc?q=80&w=600',
          isActive: true,
        },
      });

      const trn = await prisma.trainer.upsert({
        where: { accountId: acc.id },
        update: { branchId: t.branch, hourlyRate: t.rate },
        create: {
          accountId: acc.id,
          branchId: t.branch,
          trainerCode: t.code,
          fullName: t.name,
          bio: `HLV chuyên nghiệp ${t.name} với hơn 5 năm kinh nghiệm huấn luyện 1-kèm-1.`,
          specializations: t.spec,
          yearsOfExperience: 5,
          hourlyRate: t.rate,
          ratingAvg: 5.0,
          ratingCount: 20,
        },
      });

      // Tạo chứng chỉ mẫu
      await prisma.trainerCertificate.createMany({
        data: [{
          trainerId: trn.id,
          certName: 'NASM Certified Personal Trainer',
          issuingOrg: 'National Academy of Sports Medicine (USA)',
          issueDate: new Date('2022-01-15'),
          certImageUrl: 'https://images.unsplash.com/photo-1606326608606-aa0b62935f2b?q=80&w=600',
          isVerified: true,
          verifiedByStaffId: sysStaff.id,
        }],
        skipDuplicates: true,
      });

      // Đăng ký khung giờ rảnh đặt lịch online (Thứ 2, 4, 6 từ 08:00 - 11:00 và 15:00 - 18:00)
      await prisma.trainerAvailability.createMany({
        data: [
          { trainerId: trn.id, branchId: t.branch, dayOfWeek: 1, startTime: '08:00:00', endTime: '11:00:00', isActive: true },
          { trainerId: trn.id, branchId: t.branch, dayOfWeek: 3, startTime: '08:00:00', endTime: '11:00:00', isActive: true },
          { trainerId: trn.id, branchId: t.branch, dayOfWeek: 5, startTime: '15:00:00', endTime: '18:00:00', isActive: true },
        ],
        skipDuplicates: true,
      });

      createdTrainers.push(trn);
    }
    console.log('✅ Đã tạo 5 HLV, chứng chỉ thẩm định và khung giờ rảnh phục vụ Online PT Booking.');

    // ─────────────────────────────────────────────────────────────
    // 7. TẠO HỘI VIÊN MẪU (Customer)
    // ─────────────────────────────────────────────────────────────
    console.log('👤 Khởi tạo Hội viên mẫu (Customer)...');
    const customerPassword = await bcrypt.hash('customer123', 10);
    const customerAccount = await prisma.account.upsert({
      where: { email: 'customer@omnigym.com' },
      update: {
        passwordHash: customerPassword,
        role: RoleType.CUSTOMER,
        isActive: true,
      },
      create: {
        email: 'customer@omnigym.com',
        passwordHash: customerPassword,
        role: RoleType.CUSTOMER,
        phoneNumber: '0905556666',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=600',
        isActive: true,
      },
    });

    const customer = await prisma.customer.upsert({
      where: { accountId: customerAccount.id },
      update: {},
      create: {
        accountId: customerAccount.id,
        customerCode: 'CUS001',
        fullName: 'Nguyễn Văn An (Học viên mẫu)',
        gender: Gender.MALE,
        dateOfBirth: new Date('1998-05-20'),
        address: 'Quận 1, TP. Hồ Chí Minh',
      },
    });
    console.log(`✅ Customer: ${customerAccount.email} (Mã: CUS001 | Mật khẩu: customer123)`);

    // Khảo sát thể trạng & Khung giờ rảnh học viên khai báo để PT xếp lịch
    await prisma.userAssessment.deleteMany({ where: { customerId: customer.id } });
    await prisma.userAssessment.create({
      data: {
        customerId: customer.id,
        fitnessGoal: 'MUSCLE_GAIN',
        experienceLevel: 'INTERMEDIATE',
        medicalConditions: 'Từng có tiền sử mỏi cơ lưng dưới nhẹ khi ngồi lâu',
        targetWeightKg: 72.5,
      },
    });

    await prisma.customerAvailability.deleteMany({ where: { customerId: customer.id } });
    await prisma.customerAvailability.createMany({
      data: [
        { customerId: customer.id, dayOfWeek: 1, startTime: '18:00:00', endTime: '19:30:00' }, // Thứ 2
        { customerId: customer.id, dayOfWeek: 3, startTime: '18:00:00', endTime: '19:30:00' }, // Thứ 4
        { customerId: customer.id, dayOfWeek: 5, startTime: '18:00:00', endTime: '19:30:00' }, // Thứ 6
      ],
    });
    console.log('✅ Đã khởi tạo Khảo sát thể trạng & 3 Khung giờ rảnh (T2-T4-T6) để PT chủ động xếp lịch!');

    // ─────────────────────────────────────────────────────────────
    // 8. TẠO TIỆN ÍCH, GÓI TẬP & PHÂN BỔ CHI NHÁNH
    // ─────────────────────────────────────────────────────────────
    console.log('🏊 Khởi tạo Tiện ích, Gói tập & Liên kết Chi nhánh...');
    await prisma.branchFacility.deleteMany();
    await prisma.package.deleteMany();
    await prisma.facility.deleteMany();
    await prisma.exercise.deleteMany();

    const facSauna = await prisma.facility.create({
      data: {
        name: 'Phòng xông hơi Sauna & Đá muối Himalaya',
        iconUrl: 'https://cdn-icons-png.flaticon.com/512/2972/2972049.png',
        description: 'Giúp giải độc cơ thể, thư giãn cơ bắp sau các bài tập nặng.',
      },
    });

    const facPool = await prisma.facility.create({
      data: {
        name: 'Bể bơi bốn mùa vô cực',
        iconUrl: 'https://cdn-icons-png.flaticon.com/512/2972/2972100.png',
        description: 'Nhiệt độ nước tiêu chuẩn 28 độ C quanh năm.',
      },
    });

    const facLocker = await prisma.facility.create({
      data: {
        name: 'Tủ Locker thông minh & Phòng tắm VIP',
        iconUrl: 'https://cdn-icons-png.flaticon.com/512/2972/2972115.png',
        description: 'Khóa từ thông minh FaceID/RFID an toàn tuyệt đối.',
        isCustom: false,
      },
    });

    // Tiện ích độc quyền do Chủ chuỗi (Owner) tự tạo thêm (is_custom = true, chain_id = gymChain.id)
    const facColdPlunge = await prisma.facility.create({
      data: {
        chainId: gymChain.id,
        name: 'Khu bồn tắm băng lạnh phục hồi cơ bắp (Cold Plunge VIP)',
        iconUrl: 'https://cdn-icons-png.flaticon.com/512/2972/2972050.png',
        description: 'Tiện ích độc quyền của chuỗi OmniGym giúp giảm viêm và phục hồi cơ siêu tốc sau khi tập.',
        isCustom: true,
      },
    });

    // Gán tiện ích vào Chi nhánh (Bến Thành có cả 4 tiện ích, Thảo Điền có 3 tiện ích)
    await prisma.branchFacility.createMany({
      data: [
        { branchId: branch1.id, facilityId: facSauna.id },
        { branchId: branch1.id, facilityId: facPool.id },
        { branchId: branch1.id, facilityId: facLocker.id },
        { branchId: branch1.id, facilityId: facColdPlunge.id },
        { branchId: branch2.id, facilityId: facSauna.id },
        { branchId: branch2.id, facilityId: facLocker.id },
      ],
    });

    // Gói Membership Toàn Chuỗi (All-Club)
    const pkgAllClub = await prisma.package.create({
      data: {
        chainId: gymChain.id,
        packageCode: 'PKG-ALL-1Y',
        name: 'Gói Thẻ VIP Toàn Chuỗi 1 Năm (All-Club Access)',
        type: PackageType.MEMBERSHIP,
        price: 15000000,
        durationDays: 365,
        totalSessions: 0,
        isActive: true,
      },
    });

    // Gói PT 1-1 Toàn Chuỗi (30 Buổi)
    const pkgPT30 = await prisma.package.create({
      data: {
        chainId: gymChain.id,
        packageCode: 'PKG-PT-30S',
        name: 'Gói Huấn Luyện Viên 1 Kèm 1 (30 Buổi Toàn Chuỗi)',
        type: PackageType.TRAINER,
        price: 18000000,
        durationDays: 90,
        totalSessions: 30,
        isActive: true,
      },
    });

    // ─────────────────────────────────────────────────────────────
    // 9. THƯ VIỆN BÀI TẬP (Exercises - Master + UC-63.5 Custom)
    // ─────────────────────────────────────────────────────────────
    console.log('🏋️ Khởi tạo Thư viện bài tập (Exercises)...');
    await prisma.exercise.create({
      data: {
        name: 'Barbell Bench Press',
        category: ExerciseCategory.STRENGTH,
        primaryMuscle: MuscleGroup.CHEST,
        secondaryMuscles: ['TRICEPS', 'FRONT_DELTOID'],
        videoUrl: 'https://www.youtube.com/watch?v=rT7DgCr-3pg',
        instructions: 'Nằm phẳng trên ghế, nắm đòn tạ rộng hơn vai, hạ tạ kiểm soát chạm ngực dưới và đẩy dứt khoát lên.',
        isCustom: false,
      },
    });

    await prisma.exercise.create({
      data: {
        name: 'Barbell Back Squat',
        category: ExerciseCategory.STRENGTH,
        primaryMuscle: MuscleGroup.LEGS,
        secondaryMuscles: ['GLUTES', 'CORE'],
        videoUrl: 'https://www.youtube.com/watch?v=bEv6CCg2BC8',
        instructions: 'Đặt thanh đòn ngang vai sau, siết cơ bụng và hông hạ xuống song song mặt sàn.',
        isCustom: false,
      },
    });

    // Bài tập bí kíp riêng của PT Quốc Bảo (UC-63.5)
    await prisma.exercise.create({
      data: {
        name: 'Bảo Special Pause-Squat & Band Resistance',
        category: ExerciseCategory.STRENGTH,
        primaryMuscle: MuscleGroup.LEGS,
        secondaryMuscles: ['CORE', 'ADDUCTORS'],
        instructions: 'Kỹ thuật giữ 3 giây dưới đáy kết hợp dây kháng lực giúp phá vỡ ngưỡng chững tạ độc quyền của PT Quốc Bảo.',
        isCustom: true,
        trainerId: createdTrainers[4].id,
      },
    });

    console.log('\n🎉 Chúc mừng! Toàn bộ 40 bảng CSDL OmniGym Solution (Gym Chains & Online PT Booking) đã được khởi tạo và nạp dữ liệu chuẩn thành công!');
  } catch (error) {
    console.error('❌ Lỗi khi gieo dữ liệu:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
