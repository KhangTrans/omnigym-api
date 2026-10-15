import 'dotenv/config';
import { Pool } from 'pg';

interface PackageSeed {
  name: string;
  type: 'MEMBERSHIP' | 'PT';
  price: number;
  durationDays: number;
  totalSessions: number;
  description: string;
  benefits: string[];
  facilityPrivileges: string[];
  isActive: boolean;
}

const MEMBERSHIP_PACKAGES: PackageSeed[] = [
  {
    name: 'Gói Hội Viên Trải Nghiệm (1 Tháng)',
    type: 'MEMBERSHIP',
    price: 350000,
    durationDays: 30,
    totalSessions: 0,
    description:
      'Gói trải nghiệm linh hoạt 30 ngày, thích hợp cho người mới bắt đầu làm quen với môi trường tập luyện chuyên nghiệp.',
    benefits: [
      'Tập luyện không giới hạn khung giờ từ 05:30 - 22:00 hàng ngày',
      'Điểm danh check-in tiện lợi qua FaceID và mã QR cá nhân',
      'Đo và phân tích chỉ số cơ thể InBody miễn phí 01 lần',
      'Sử dụng tủ đồ cá nhân thông minh và phòng tắm nóng lạnh',
    ],
    facilityPrivileges: [
      'Khu tạ tự do (Free Weights Zone)',
      'Khu máy kháng lực chuyên sâu',
      'Khu máy Cardio tim mạch cao cấp',
    ],
    isActive: true,
  },
  {
    name: 'Gói Hội Viên Tiêu Chuẩn (3 Tháng)',
    type: 'MEMBERSHIP',
    price: 850000,
    durationDays: 90,
    totalSessions: 0,
    description:
      'Lựa chọn phổ biến cho người tập định hình thói quen vận động với chi phí tiết kiệm hơn so với gói tháng cơ bản.',
    benefits: [
      'Tập luyện không giới hạn số lượt và khung giờ mỗi ngày',
      'Điểm danh nhanh chóng qua FaceID hoặc QR code trên app',
      'Đo chỉ số cơ mỡ InBody định kỳ hàng tháng',
      'Tủ đồ cá nhân an toàn và phòng tắm nóng lạnh tiện nghi',
      'Hỗ trợ bảo lưu ngày tập khi có việc bận chính đáng',
    ],
    facilityPrivileges: [
      'Khu tạ tự do (Free Weights Zone)',
      'Khu máy kháng lực chuyên sâu',
      'Khu Cardio tim mạch cao cấp',
      'Khu vực giãn cơ và Functional Training',
    ],
    isActive: true,
  },
  {
    name: 'Gói Hội Viên Bán Niên (6 Tháng)',
    type: 'MEMBERSHIP',
    price: 1500000,
    durationDays: 180,
    totalSessions: 0,
    description:
      'Gói tập trung hạn 6 tháng giúp xây dựng hình thể bền vững với ưu đãi tiết kiệm tới 30% so với gói tháng lẻ.',
    benefits: [
      'Tập luyện không giới hạn khung giờ toàn bộ các ngày trong tuần',
      'Check-in FaceID & QR độc quyền trên ứng dụng OmniGym',
      'Đo InBody và tư vấn định hướng tập luyện 2 tuần/lần',
      'Hỗ trợ 01 lần bảo lưu tối đa 30 ngày hoàn toàn miễn phí',
      'Tủ đồ cá nhân thông minh và phòng xông hơi khô Sauna',
    ],
    facilityPrivileges: [
      'Toàn quyền sử dụng tất cả phân khu tập luyện của phòng gym',
      'Phòng xông hơi khô Sauna thư giãn phục hồi',
      'Khu tập Functional Training & Boxing zone',
    ],
    isActive: true,
  },
  {
    name: 'Gói Hội Viên Toàn Diện (12 Tháng)',
    type: 'MEMBERSHIP',
    price: 2600000,
    durationDays: 365,
    totalSessions: 0,
    description:
      'Đặc quyền hội viên cao cấp trọn năm với mức chi phí tối ưu nhất, cam kết đồng hành cùng bạn bứt phá mọi giới hạn.',
    benefits: [
      'Tập luyện không giới hạn 365 ngày từ 05:30 - 22:00',
      'Điểm danh nhận diện FaceID & mã QR tức thì',
      'Đo InBody và theo dõi chỉ số tiến trình không giới hạn',
      'Hỗ trợ 02 lần bảo lưu tối đa 60 ngày miễn phí',
      'Tặng 01 buổi định hướng tập luyện cùng Huấn luyện viên cá nhân',
      'Miễn phí sử dụng phòng xông hơi Sauna & tủ đồ VIP',
    ],
    facilityPrivileges: [
      'Toàn quyền sử dụng 100% trang thiết bị và tiện ích cao cấp',
      'Phòng xông hơi khô/ướt Sauna & Jacuzzi thư giãn',
      'Khu vực Private Stretching & Functional Training',
    ],
    isActive: true,
  },
];

const PT_PACKAGES: PackageSeed[] = [
  {
    name: 'Gói PT Trải Nghiệm - 3 Buổi (14 Ngày)',
    type: 'PT',
    price: 600000,
    durationDays: 14,
    totalSessions: 3,
    description:
      'Trải nghiệm phương pháp tập luyện kèm 1-1 chuyên nghiệp, kiểm tra thể lực toàn diện và định hình mục tiêu cùng HLV.',
    benefits: [
      '3 buổi tập kèm 1-1 trực tiếp chỉnh dáng và form chuẩn',
      'Đo và phân tích chi tiết chỉ số cơ mỡ InBody ban đầu',
      'Tư vấn định hướng phương pháp tập luyện và chế độ ăn phù hợp',
      'Làm quen với các nhóm bài tập cơ bản phòng ngừa chấn thương',
    ],
    facilityPrivileges: [
      'Khu tạ tự do (Free Weights Zone)',
      'Khu máy Cardio tim mạch cao cấp',
      'Tủ đồ cá nhân thông minh và phòng tắm nóng lạnh',
    ],
    isActive: true,
  },
  {
    name: 'Gói PT Nhập Môn - 12 Buổi (30 Ngày)',
    type: 'PT',
    price: 3600000,
    durationDays: 30,
    totalSessions: 12,
    description:
      'Khởi động và làm quen với phương pháp tập luyện bài bản cùng Huấn luyện viên cá nhân 1-1, tối ưu form dáng cho người mới bắt đầu.',
    benefits: [
      '12 buổi tập kèm 1-1 trực tiếp cùng Huấn luyện viên cá nhân',
      'Kiểm tra thể lực và phân tích chi tiết chỉ số InBody',
      'Thiết lập lộ trình tập luyện và hướng dẫn dinh dưỡng cơ bản',
      'Chỉnh sửa kỹ thuật động tác chuẩn xác, phòng ngừa chấn thương',
      'Được đo lại chỉ số InBody sau khi hoàn thành 12 buổi',
    ],
    facilityPrivileges: [
      'Khu tạ tự do (Free Weights Zone)',
      'Khu máy kháng lực chuyên sâu',
      'Khu Cardio tim mạch cao cấp',
      'Tủ đồ cá nhân thông minh và phòng tắm nóng lạnh',
    ],
    isActive: true,
  },
  {
    name: 'Gói PT Tăng Cơ Giảm Mỡ - 24 Buổi (60 Ngày)',
    type: 'PT',
    price: 6800000,
    durationDays: 60,
    totalSessions: 24,
    description:
      'Lộ trình 2 tháng chuyên sâu tối ưu hóa đốt mỡ thừa, xây dựng cơ bắp săn chắc và bứt phá giới hạn thể lực cùng HLV.',
    benefits: [
      '24 buổi tập kèm 1-1 chuyên sâu cùng Huấn luyện viên',
      'Giáo án tập luyện cá nhân hóa theo từng giai đoạn tiến độ',
      'Theo dõi calo và xây dựng thực đơn macro chi tiết hàng ngày',
      'Đo chỉ số cơ mỡ InBody định kỳ 2 tuần/lần',
      'Hỗ trợ giải đáp thắc mắc và điều chỉnh kế hoạch tập 24/7',
      'Cam kết thay đổi số đo và tỷ lệ cơ mỡ rõ rệt sau lộ trình',
    ],
    facilityPrivileges: [
      'Toàn quyền sử dụng tất cả phân khu tập luyện của phòng gym',
      'Khu vực Functional Training & Thảm tập chuyên dụng',
      'Phòng xông hơi khô/ướt Sauna thư giãn phục hồi cơ bắp',
      'Tủ đồ cá nhân VIP và khăn tập sạch miễn phí mỗi buổi',
    ],
    isActive: true,
  },
  {
    name: 'Gói PT Chuyển Hóa Toàn Diện - 36 Buổi (90 Ngày)',
    type: 'PT',
    price: 9900000,
    durationDays: 90,
    totalSessions: 36,
    description:
      'Chương trình chuyển hóa hình thể ngoạn mục trong 3 tháng, đồng hành cùng Master Trainer cam kết đạt mục tiêu vóc dáng lý tưởng.',
    benefits: [
      '36 buổi tập kèm 1-1 cùng Huấn luyện viên cấp Master',
      'Toàn quyền lựa chọn và đổi Huấn luyện viên theo mong muốn',
      'Lộ trình chuyển hóa hình thể cam kết kết quả rõ rệt',
      'Kế hoạch dinh dưỡng cao cấp chuyên biệt theo từng thể trạng',
      'Đo InBody hàng tuần & phân tích biểu đồ tiến trình',
      'Miễn phí nước điện giải & khăn lạnh cao cấp mỗi buổi tập',
      'Ưu tiên đặt lịch tập linh hoạt theo thời gian biểu cá nhân',
    ],
    facilityPrivileges: [
      'Toàn quyền sử dụng 100% trang thiết bị và tiện ích cao cấp',
      'Phân khu VIP & Private Training Zone',
      'Khu xông hơi Sauna & Bể sục Jacuzzi thư giãn phục hồi',
      'Ưu tiên đặt lịch tập linh hoạt theo thời gian biểu cá nhân',
    ],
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
    console.log('🚀 Đang khởi tạo các gói tập (Membership & PT Packages) vào Database...');

    const allPackages = [...MEMBERSHIP_PACKAGES, ...PT_PACKAGES];

    for (const pkg of allPackages) {
      // Kiểm tra gói đã tồn tại theo tên chưa
      const checkRes = await pool.query(
        'SELECT pkg_id FROM packages WHERE name = $1 LIMIT 1',
        [pkg.name],
      );

      if (checkRes.rows.length > 0) {
        // Cập nhật giá, thời hạn, mô tả, quyền lợi nếu đã có
        await pool.query(
          `UPDATE packages
           SET price = $1, duration_days = $2, total_sessions = $3, is_active = $4,
               type = $5::package_type_enum, description = $6,
               benefits = $7::jsonb, facility_privileges = $8::jsonb
           WHERE name = $9`,
          [
            pkg.price,
            pkg.durationDays,
            pkg.totalSessions,
            pkg.isActive,
            pkg.type,
            pkg.description,
            JSON.stringify(pkg.benefits),
            JSON.stringify(pkg.facilityPrivileges),
            pkg.name,
          ],
        );
        console.log(`🔄 Cập nhật thành công: [${pkg.type}] ${pkg.name} - Giá: ${pkg.price.toLocaleString('vi-VN')} VNĐ (${pkg.totalSessions} buổi)`);
      } else {
        // Thêm mới
        await pool.query(
          `INSERT INTO packages (pkg_id, name, type, price, duration_days, total_sessions, is_active, description, benefits, facility_privileges)
           VALUES (gen_random_uuid(), $1, $2::package_type_enum, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb)`,
          [
            pkg.name,
            pkg.type,
            pkg.price,
            pkg.durationDays,
            pkg.totalSessions,
            pkg.isActive,
            pkg.description,
            JSON.stringify(pkg.benefits),
            JSON.stringify(pkg.facilityPrivileges),
          ],
        );
        console.log(`✅ Thêm mới thành công: [${pkg.type}] ${pkg.name} - Giá: ${pkg.price.toLocaleString('vi-VN')} VNĐ (${pkg.totalSessions} buổi)`);
      }
    }

    console.log('🎉 Hoàn tất nạp dữ liệu toàn bộ các gói tập (Membership & PT)!');
  } catch (error) {
    console.error('❌ Lỗi khi seed packages:', error);
  } finally {
    await pool.end();
  }
}

seedPackages();
