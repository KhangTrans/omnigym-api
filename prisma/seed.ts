import 'dotenv/config';
import { PrismaClient, Gender } from '@prisma/client';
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
    console.log('🌱 Bắt đầu khởi tạo dữ liệu chuẩn cho hệ thống OmniGym (RBAC + UUID)...');

    // ─────────────────────────────────────────────────────────────
    // 1. TẠO CÁC VAI TRÒ HỆ THỐNG (ROLES)
    // ─────────────────────────────────────────────────────────────
    console.log('👑 Khởi tạo các vai trò (Roles)...');
    const roleAdmin = await prisma.role.upsert({
      where: { code: 'ADMIN' },
      update: {},
      create: {
        code: 'ADMIN',
        name: 'Quản trị viên Hệ thống',
        description: 'Toàn quyền cấu hình, vận hành và quản lý hệ thống OmniGym',
      },
    });

    const roleStaff = await prisma.role.upsert({
      where: { code: 'STAFF' },
      update: {},
      create: {
        code: 'STAFF',
        name: 'Nhân viên Lễ tân / Vận hành',
        description: 'Check-in học viên, quản lý cơ sở vật chất, tiếp đón khách hàng',
      },
    });

    const roleTrainer = await prisma.role.upsert({
      where: { code: 'TRAINER' },
      update: {},
      create: {
        code: 'TRAINER',
        name: 'Huấn luyện viên Thể hình (PT)',
        description: 'Lên giáo án, hướng dẫn buổi tập, đánh giá thể trạng học viên',
      },
    });

    const roleCustomer = await prisma.role.upsert({
      where: { code: 'CUSTOMER' },
      update: {},
      create: {
        code: 'CUSTOMER',
        name: 'Hội viên / Học viên Gym',
        description: 'Đăng ký gói tập, đặt lịch PT, ghi nhật ký tập luyện và đánh giá',
      },
    });
    console.log('✅ Đã tạo 4 vai trò: ADMIN, STAFF, TRAINER, CUSTOMER.');

    // ─────────────────────────────────────────────────────────────
    // 2. TẠO CHI NHÁNH MẪU (Branches)
    // ─────────────────────────────────────────────────────────────
    console.log('🏢 Khởi tạo danh sách chi nhánh (Branches)...');
    const branch1 = await prisma.branch.upsert({
      where: { branchCode: 'BRN-000001' },
      update: {},
      create: {
        branchCode: 'BRN-000001',
        name: 'OmniGym Flagship Center - Quận 1',
        address: 'Số 123 Nguyễn Thị Minh Khai, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
        phoneNumber: '02871098888',
        openingTime: '06:00',
        closingTime: '22:00',
        images: [
          'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1200',
          'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?q=80&w=1200',
        ],
        isActive: true,
      },
    });

    const branch2 = await prisma.branch.upsert({
      where: { branchCode: 'BRN-000002' },
      update: {},
      create: {
        branchCode: 'BRN-000002',
        name: 'OmniGym Premium Hub - Cầu Giấy',
        address: 'Tòa nhà Discovery Complex, 302 Cầu Giấy, Dịch Vọng, Cầu Giấy, Hà Nội',
        phoneNumber: '02471099999',
        openingTime: '06:00',
        closingTime: '22:30',
        images: [
          'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?q=80&w=1200',
        ],
        isActive: true,
      },
    });

    const branch3 = await prisma.branch.upsert({
      where: { branchCode: 'BRN-000003' },
      update: {},
      create: {
        branchCode: 'BRN-000003',
        name: 'OmniGym Wellness & Fitness - Quận 7',
        address: 'Số 456 Nguyễn Lương Bằng, Phường Tân Phú, Quận 7, TP. Hồ Chí Minh',
        phoneNumber: '02871097777',
        openingTime: '06:00',
        closingTime: '22:00',
        images: [
          'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?q=80&w=1200',
        ],
        isActive: true,
      },
    });
    console.log('✅ Đã tạo 3 chi nhánh với mã BRN-000001, BRN-000002, BRN-000003.');

    // ─────────────────────────────────────────────────────────────
    // 3. TẠO TÀI KHOẢN ADMIN (SystemAdmin)
    // ─────────────────────────────────────────────────────────────
    console.log('🛡️ Tạo tài khoản Quản trị viên (Admin)...');
    const adminPassword = await bcrypt.hash('admin123', 10);
    const adminAccount = await prisma.account.upsert({
      where: { email: 'admin@omnigym.com' },
      update: {
        password: adminPassword,
        isActive: true,
      },
      create: {
        email: 'admin@omnigym.com',
        password: adminPassword,
        phoneNumber: '0901234567',
        avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=600',
        isActive: true,
      },
    });

    await prisma.accountRole.upsert({
      where: {
        accountId_roleId: {
          accountId: adminAccount.id,
          roleId: roleAdmin.id,
        },
      },
      update: {},
      create: {
        accountId: adminAccount.id,
        roleId: roleAdmin.id,
      },
    });

    await prisma.systemAdmin.upsert({
      where: { accountId: adminAccount.id },
      update: {},
      create: {
        accountId: adminAccount.id,
        adminCode: 'ADM-000001',
        fullName: 'Quản trị viên Hệ thống',
      },
    });
    console.log(`✅ Admin: ${adminAccount.email} (Mã: ADM-000001 | Mật khẩu: admin123)`);

    // ─────────────────────────────────────────────────────────────
    // 4. TẠO TÀI KHOẢN NHÂN VIÊN (Staff)
    // ─────────────────────────────────────────────────────────────
    console.log('📋 Tạo tài khoản Nhân viên Lễ tân (Staff)...');
    const staffPassword = await bcrypt.hash('staff123', 10);
    const staffAccount = await prisma.account.upsert({
      where: { email: 'staff@omnigym.com' },
      update: {
        password: staffPassword,
        isActive: true,
      },
      create: {
        email: 'staff@omnigym.com',
        password: staffPassword,
        phoneNumber: '0907654321',
        avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=600',
        isActive: true,
      },
    });

    await prisma.accountRole.upsert({
      where: {
        accountId_roleId: {
          accountId: staffAccount.id,
          roleId: roleStaff.id,
        },
      },
      update: {},
      create: {
        accountId: staffAccount.id,
        roleId: roleStaff.id,
      },
    });

    await prisma.staff.upsert({
      where: { accountId: staffAccount.id },
      update: {},
      create: {
        accountId: staffAccount.id,
        staffCode: 'STF-000001',
        branchId: branch1.id,
        fullName: 'Lê Thùy Dung',
        department: 'Lễ tân & CSKH',
      },
    });
    console.log(`✅ Staff: ${staffAccount.email} (Mã: STF-000001 | Mật khẩu: staff123)`);

    // ─────────────────────────────────────────────────────────────
    // 5. TẠO 5 HUẤN LUYỆN VIÊN (Trainers) KÈM PROFILE CHI TIẾT
    // ─────────────────────────────────────────────────────────────
    console.log('🏋️‍♂️ Tạo 5 tài khoản Huấn luyện viên (Trainers) chuẩn quốc tế...');
    const trainerDefaultPassword = await bcrypt.hash('trainer123', 10);

    const trainersData = [
      {
        trainerCode: 'PT-000001',
        email: 'pt.hoangnam@omnigym.com',
        fullName: 'Nguyễn Hoàng Nam',
        phoneNumber: '0912345671',
        avatarUrl: 'https://images.unsplash.com/photo-1567013127542-490d757e51fc?q=80&w=600',
        branchId: branch1.id,
        bio: 'Chuyên gia huấn luyện thể hình cá nhân hơn 7 năm kinh nghiệm. Đạt chứng chỉ quốc tế NASM-CPT và ISSA Bodybuilding Specialist. Đã huấn luyện thành công cho hơn 150+ học viên đạt mục tiêu tăng cơ, giảm mỡ bền vững.',
        specializations: [
          'Tăng cơ - Hypertrophy',
          'Giảm mỡ cấp tốc',
          'Powerlifting',
          'Dinh dưỡng thể hình',
        ],
        experienceYears: 7,
        ratingAvg: 4.9,
        totalReviews: 48,
      },
      {
        trainerCode: 'PT-000002',
        email: 'pt.thutrang@omnigym.com',
        fullName: 'Trần Thu Trang',
        phoneNumber: '0912345672',
        avatarUrl: 'https://images.unsplash.com/photo-1594381898411-846e7d193883?q=80&w=600',
        branchId: branch1.id,
        bio: 'HLV thể hình nữ chuyên sâu về điều chỉnh vóc dáng (Booty & Core Builder), giảm mỡ sau sinh và rèn luyện độ dẻo dai với chứng chỉ ACE-CPT. Phong cách huấn luyện truyền cảm hứng, kỷ luật nhưng tận tâm.',
        specializations: [
          'Tạo hình vóc dáng nữ',
          'Booty & Core Builder',
          'Giảm mỡ sau sinh',
          'Pilates & Dẻo dai',
        ],
        experienceYears: 5,
        ratingAvg: 5.0,
        totalReviews: 62,
      },
      {
        trainerCode: 'PT-000003',
        email: 'pt.ducquang@omnigym.com',
        fullName: 'Lê Đức Quang',
        phoneNumber: '0912345673',
        avatarUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?q=80&w=600',
        branchId: branch2.id,
        bio: 'Chuyên gia phục hồi chức năng vận động và điều chỉnh sai lệch tư thế (Corrective Exercise Specialist - NASM-CES). Giúp học viên tập luyện an toàn, vượt qua đau mỏi vai gáy, thoát vị đĩa đệm và chấn thương thể thao.',
        specializations: [
          'Phục hồi chấn thương',
          'Sửa sai tư thế khớp',
          'Tập luyện chức năng - Functional',
          'Mobility & Khớp',
        ],
        experienceYears: 8,
        ratingAvg: 4.9,
        totalReviews: 54,
      },
      {
        trainerCode: 'PT-000004',
        email: 'pt.minhanh@omnigym.com',
        fullName: 'Võ Minh Anh',
        phoneNumber: '0912345674',
        avatarUrl: 'https://images.unsplash.com/photo-1548690312-e3b507d8c110?q=80&w=600',
        branchId: branch2.id,
        bio: 'Cựu vận động viên thể thao và HLV chuyên nghiệp về Calisthenics & Strength Conditioning. Tốt nghiệp ĐH Sư phạm Thể dục Thể thao, chuyên thiết kế giáo án tăng sức bền tim mạch (HIIT) và tối ưu tỷ lệ cơ nạc.',
        specializations: [
          'HIIT & Đốt mỡ thừa',
          'Calisthenics',
          'Sức bền & Tim mạch',
          'Dinh dưỡng giảm cân',
        ],
        experienceYears: 4,
        ratingAvg: 4.8,
        totalReviews: 36,
      },
      {
        trainerCode: 'PT-000005',
        email: 'pt.quocbao@omnigym.com',
        fullName: 'Phạm Quốc Bảo',
        phoneNumber: '0912345675',
        avatarUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=600',
        branchId: branch3.id,
        bio: 'Huấn luyện viên Powerbuilding (kết hợp Sức mạnh và Thể hình). Chuyên gia phân tích kỹ thuật Squat, Bench Press, Deadlift chuẩn form theo góc quay cơ sinh học, tối ưu hóa khối lượng tạ vượt ngưỡng chững.',
        specializations: [
          'Powerbuilding',
          'Kỹ thuật Squat - Bench - Deadlift',
          'Vượt ngưỡng chững tạ',
          'Tăng sức mạnh tối đa',
        ],
        experienceYears: 6,
        ratingAvg: 5.0,
        totalReviews: 42,
      },
    ];

    for (const item of trainersData) {
      const account = await prisma.account.upsert({
        where: { email: item.email },
        update: {
          password: trainerDefaultPassword,
          phoneNumber: item.phoneNumber,
          avatarUrl: item.avatarUrl,
          isActive: true,
        },
        create: {
          email: item.email,
          password: trainerDefaultPassword,
          phoneNumber: item.phoneNumber,
          avatarUrl: item.avatarUrl,
          isActive: true,
        },
      });

      await prisma.accountRole.upsert({
        where: {
          accountId_roleId: {
            accountId: account.id,
            roleId: roleTrainer.id,
          },
        },
        update: {},
        create: {
          accountId: account.id,
          roleId: roleTrainer.id,
        },
      });

      await prisma.trainer.upsert({
        where: { accountId: account.id },
        update: {
          trainerCode: item.trainerCode,
          fullName: item.fullName,
          branchId: item.branchId,
          bio: item.bio,
          specializations: item.specializations,
          experienceYears: item.experienceYears,
          ratingAvg: item.ratingAvg,
          totalReviews: item.totalReviews,
        },
        create: {
          accountId: account.id,
          trainerCode: item.trainerCode,
          fullName: item.fullName,
          branchId: item.branchId,
          bio: item.bio,
          specializations: item.specializations,
          experienceYears: item.experienceYears,
          ratingAvg: item.ratingAvg,
          totalReviews: item.totalReviews,
        },
      });

      console.log(`   + [${item.trainerCode}] ${item.fullName} (${item.email}) - Mật khẩu: trainer123`);
    }

    // ─────────────────────────────────────────────────────────────
    // 6. TẠO HỘI VIÊN MẪU (Customer)
    // ─────────────────────────────────────────────────────────────
    console.log('👤 Tạo tài khoản học viên mẫu...');
    const customerPassword = await bcrypt.hash('customer123', 10);
    const customerAccount = await prisma.account.upsert({
      where: { email: 'customer@omnigym.com' },
      update: {
        password: customerPassword,
        isActive: true,
      },
      create: {
        email: 'customer@omnigym.com',
        password: customerPassword,
        phoneNumber: '0988776655',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=600',
        isActive: true,
      },
    });

    await prisma.accountRole.upsert({
      where: {
        accountId_roleId: {
          accountId: customerAccount.id,
          roleId: roleCustomer.id,
        },
      },
      update: {},
      create: {
        accountId: customerAccount.id,
        roleId: roleCustomer.id,
      },
    });

    await prisma.customer.upsert({
      where: { accountId: customerAccount.id },
      update: {},
      create: {
        accountId: customerAccount.id,
        customerCode: 'CUS-000001',
        fullName: 'Nguyễn Văn An',
        gender: Gender.MALE,
        dateOfBirth: new Date('2000-01-15'),
        address: 'Quận 1, TP. Hồ Chí Minh',
      },
    });
    console.log(`✅ Customer: ${customerAccount.email} (Mã: CUS-000001 | Mật khẩu: customer123)`);

    console.log('\n🎉 Chúc mừng! Đã gieo dữ liệu thành công toàn bộ hệ thống OmniGym!');
  } catch (error) {
    console.error('❌ Lỗi khi gieo dữ liệu:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
