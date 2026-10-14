import 'dotenv/config';
import { Pool } from 'pg';
import * as bcrypt from 'bcryptjs';

async function seedAccounts() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL hoặc DIRECT_URL không tìm thấy trong file .env');
  }

  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('supabase.com') ? { rejectUnauthorized: false } : undefined,
  });

  const passwordHash = await bcrypt.hash('Password123@', 10);

  try {
    console.log('🚀 Đang khởi tạo tài khoản Admin, Staff, Trainer, Manager...');

    // 1. ADMIN
    const adminRes = await pool.query(
      `INSERT INTO accounts (acc_id, email, phone, password_hash, avatar_url, status)
       VALUES (gen_random_uuid(), 'admin@omnigym.com', '0901234567', $1, 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET password_hash = $1, status = 'ACTIVE'
       RETURNING acc_id;`,
      [passwordHash],
    );
    const adminId = adminRes.rows[0].acc_id;
    await pool.query(
      `INSERT INTO system_admins (admin_id, full_name)
       VALUES ($1, 'Quản Trị Viên OmniGym')
       ON CONFLICT (admin_id) DO UPDATE SET full_name = 'Quản Trị Viên OmniGym';`,
      [adminId],
    );
    console.log('✅ Admin: admin@omnigym.com | Password: Password123@');

    // 2. STAFF
    const staffRes = await pool.query(
      `INSERT INTO accounts (acc_id, email, phone, password_hash, avatar_url, status)
       VALUES (gen_random_uuid(), 'staff@omnigym.com', '0901234568', $1, 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET password_hash = $1, status = 'ACTIVE'
       RETURNING acc_id;`,
      [passwordHash],
    );
    const staffId = staffRes.rows[0].acc_id;
    await pool.query(
      `INSERT INTO staff (staff_id, full_name, staff_code)
       VALUES ($1, 'Nhân Viên Lễ Tân OmniGym', 'STF001')
       ON CONFLICT (staff_id) DO UPDATE SET full_name = 'Nhân Viên Lễ Tân OmniGym', staff_code = 'STF001';`,
      [staffId],
    );
    console.log('✅ Staff: staff@omnigym.com | Password: Password123@');

    // 3. TRAINER
    const trainerRes = await pool.query(
      `INSERT INTO accounts (acc_id, email, phone, password_hash, avatar_url, status)
       VALUES (gen_random_uuid(), 'trainer@omnigym.com', '0901234569', $1, 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=400', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET password_hash = $1, status = 'ACTIVE'
       RETURNING acc_id;`,
      [passwordHash],
    );
    const trainerId = trainerRes.rows[0].acc_id;
    await pool.query(
      `INSERT INTO trainers (trn_id, full_name, specialization, trainer_tier, bio, approval_status, rating_avg)
       VALUES ($1, 'Master PT Lê Minh Tú', 'Hypertrophy Tăng Cơ & Sức Mạnh', 'MASTER'::trainer_tier_enum, 'Tốt nghiệp chuyên ngành Giáo dục Thể chất, sở hữu chứng chỉ NASM quốc tế. Master Tú đã đào tạo hơn 600 học viên đạt mục tiêu thể hình.', 'APPROVED', 5.0)
       ON CONFLICT (trn_id) DO UPDATE SET full_name = 'Master PT Lê Minh Tú', specialization = 'Hypertrophy Tăng Cơ & Sức Mạnh', trainer_tier = 'MASTER'::trainer_tier_enum, approval_status = 'APPROVED';`,
      [trainerId],
    );
    console.log('✅ Trainer: trainer@omnigym.com | Password: Password123@');

    // 4. MANAGER
    const managerRes = await pool.query(
      `INSERT INTO accounts (acc_id, email, phone, password_hash, avatar_url, status)
       VALUES (gen_random_uuid(), 'manager@omnigym.com', '0901234570', $1, 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET password_hash = $1, status = 'ACTIVE'
       RETURNING acc_id;`,
      [passwordHash],
    );
    const managerId = managerRes.rows[0].acc_id;
    await pool.query(
      `INSERT INTO managers (mgr_id, full_name, manager_code, gender, dob, hometown)
       VALUES ($1, 'Quản Lý Cơ Sở OmniGym', 'MGR001', 'MALE', '1990-01-15', 'Thành phố Hà Nội')
       ON CONFLICT (mgr_id) DO UPDATE SET full_name = 'Quản Lý Cơ Sở OmniGym', manager_code = 'MGR001', gender = 'MALE', dob = '1990-01-15', hometown = 'Thành phố Hà Nội';`,
      [managerId],
    );
    console.log('✅ Manager: manager@omnigym.com | Password: Password123@');

    // 5. CUSTOMER 1
    const cus1Res = await pool.query(
      `INSERT INTO accounts (acc_id, email, phone, password_hash, avatar_url, status)
       VALUES (gen_random_uuid(), 'customer1@omnigym.com', '0901234571', $1, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET password_hash = $1, status = 'ACTIVE'
       RETURNING acc_id;`,
      [passwordHash],
    );
    const cus1Id = cus1Res.rows[0].acc_id;
    await pool.query(
      `INSERT INTO customers (cus_id, full_name, customer_code, gender, dob, address)
       VALUES ($1, 'Trần Duy Khang', 'CUS-2026-001', 'MALE', '1998-10-05', 'Thành phố Hồ Chí Minh')
       ON CONFLICT (cus_id) DO UPDATE SET full_name = 'Trần Duy Khang', customer_code = 'CUS-2026-001', gender = 'MALE', dob = '1998-10-05', address = 'Thành phố Hồ Chí Minh';`,
      [cus1Id],
    );
    console.log('✅ Customer 1: customer1@omnigym.com | Password: Password123@');

    // 6. CUSTOMER 2
    const cus2Res = await pool.query(
      `INSERT INTO accounts (acc_id, email, phone, password_hash, avatar_url, status)
       VALUES (gen_random_uuid(), 'customer2@omnigym.com', '0901234572', $1, 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET password_hash = $1, status = 'ACTIVE'
       RETURNING acc_id;`,
      [passwordHash],
    );
    const cus2Id = cus2Res.rows[0].acc_id;
    await pool.query(
      `INSERT INTO customers (cus_id, full_name, customer_code, gender, dob, address)
       VALUES ($1, 'Nguyễn Thị Thùy Linh', 'CUS-2026-002', 'FEMALE', '2000-03-20', 'Thành phố Cần Thơ')
       ON CONFLICT (cus_id) DO UPDATE SET full_name = 'Nguyễn Thị Thùy Linh', customer_code = 'CUS-2026-002', gender = 'FEMALE', dob = '2000-03-20', address = 'Thành phố Cần Thơ';`,
      [cus2Id],
    );
    console.log('✅ Customer 2: customer2@omnigym.com | Password: Password123@');

    console.log('🎉 Hoàn tất nạp tài khoản thành công!');
  } catch (error) {
    console.error('❌ Lỗi khi khởi tạo tài khoản:', error);
  } finally {
    await pool.end();
  }
}

seedAccounts();
