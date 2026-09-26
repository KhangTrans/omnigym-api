import 'dotenv/config';
import { Pool } from 'pg';

interface MembershipPackageSeed {
  name: string;
  type: string;
  price: number;
  durationDays: number;
  totalSessions: number;
  isActive: boolean;
}

const MEMBERSHIP_PACKAGES: MembershipPackageSeed[] = [
  {
    name: 'Gói Hội Viên Trải Nghiệm (1 Tháng)',
    type: 'MEMBERSHIP',
    price: 350000,
    durationDays: 30,
    totalSessions: 0,
    isActive: true,
  },
  {
    name: 'Gói Hội Viên Tiêu Chuẩn (3 Tháng)',
    type: 'MEMBERSHIP',
    price: 850000,
    durationDays: 90,
    totalSessions: 0,
    isActive: true,
  },
  {
    name: 'Gói Hội Viên Bán Niên (6 Tháng)',
    type: 'MEMBERSHIP',
    price: 1500000,
    durationDays: 180,
    totalSessions: 0,
    isActive: true,
  },
  {
    name: 'Gói Hội Viên Toàn Diện (12 Tháng)',
    type: 'MEMBERSHIP',
    price: 2600000,
    durationDays: 365,
    totalSessions: 0,
    isActive: true,
  },
];

async function seedPackages() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL hoặc DIRECT_URL không tìm thấy trong file .env');
  }

  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('supabase.com') ? { rejectUnauthorized: false } : undefined,
  });

  try {
    console.log('🚀 Đang khởi tạo các gói thẻ hội viên (Membership Packages) vào Database...');

    for (const pkg of MEMBERSHIP_PACKAGES) {
      // Kiểm tra gói đã tồn tại theo tên chưa
      const checkRes = await pool.query(
        'SELECT pkg_id FROM packages WHERE name = $1 LIMIT 1',
        [pkg.name],
      );

      if (checkRes.rows.length > 0) {
        // Cập nhật giá và thời hạn nếu đã có
        await pool.query(
          `UPDATE packages
           SET price = $1, duration_days = $2, total_sessions = $3, is_active = $4, type = $5::package_type_enum
           WHERE name = $6`,
          [pkg.price, pkg.durationDays, pkg.totalSessions, pkg.isActive, pkg.type, pkg.name],
        );
        console.log(`🔄 Cập nhật thành công: ${pkg.name} - Giá: ${pkg.price.toLocaleString('vi-VN')} VNĐ`);
      } else {
        // Thêm mới
        await pool.query(
          `INSERT INTO packages (pkg_id, name, type, price, duration_days, total_sessions, is_active)
           VALUES (gen_random_uuid(), $1, $2::package_type_enum, $3, $4, $5, $6)`,
          [pkg.name, pkg.type, pkg.price, pkg.durationDays, pkg.totalSessions, pkg.isActive],
        );
        console.log(`✅ Thêm mới thành công: ${pkg.name} - Giá: ${pkg.price.toLocaleString('vi-VN')} VNĐ`);
      }
    }

    console.log('🎉 Hoàn tất nạp dữ liệu các gói thẻ hội viên!');
  } catch (error) {
    console.error('❌ Lỗi khi seed packages:', error);
  } finally {
    await pool.end();
  }
}

seedPackages();
