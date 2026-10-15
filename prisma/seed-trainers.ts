import 'dotenv/config';
import { Pool } from 'pg';
import * as bcrypt from 'bcryptjs';

interface CertificateData {
  name: string;
  org: string;
  issueDate: string;
  expiryDate?: string;
}

interface TrainerData {
  email: string;
  phone: string;
  fullName: string;
  specialization: string;
  experienceYears: number;
  ratingAvg: number;
  avatarUrl: string;
  bio: string;
  certificates: CertificateData[];
}

const TRAINERS_LIST: TrainerData[] = [
  {
    email: 'trainer@omnigym.com',
    phone: '0901234569',
    fullName: 'Master PT Lê Minh Tú',
    specialization: 'Hypertrophy Tăng Cơ & Sức Mạnh',
    experienceYears: 9,
    ratingAvg: 5.0,
    avatarUrl: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
    bio: 'Tốt nghiệp Đại học Thể dục Thể thao chuyên ngành Huấn luyện thể hình. Sở hữu hơn 9 năm kinh nghiệm thực chiến, đồng hành cùng hơn 600 học viên đạt mục tiêu tăng cơ, giảm mỡ bền vững. Chuyên sâu về biomechanics (cơ sinh học cử động) và dinh dưỡng thể thao đỉnh cao.',
    certificates: [
      {
        name: 'NASM Certified Personal Trainer (NASM-CPT)',
        org: 'National Academy of Sports Medicine (USA)',
        issueDate: '2017-06-15',
        expiryDate: '2027-06-15',
      },
      {
        name: 'CSCS - Certified Strength & Conditioning Specialist',
        org: 'National Strength and Conditioning Association (NSCA)',
        issueDate: '2019-09-20',
        expiryDate: '2029-09-20',
      },
      {
        name: 'Precision Nutrition Level 1 (Pn1)',
        org: 'Precision Nutrition',
        issueDate: '2020-04-10',
      },
    ],
  },
  {
    email: 'trainer.hoangnam@omnigym.com',
    phone: '0902111222',
    fullName: 'HLV Hoàng Quốc Nam',
    specialization: 'Giảm Mỡ Siết Nét & Body Recomposition',
    experienceYears: 6,
    ratingAvg: 4.9,
    avatarUrl: 'https://images.unsplash.com/photo-1567013127542-490d757e51fc?w=600&auto=format&fit=crop&q=80',
    bio: 'Chuyên gia thiết kế lộ trình siết mỡ, tăng cơ nạc cho người bận rộn và dân văn phòng. Từng giúp hơn 400 học viên cải thiện chỉ số body fat từ 25-30% xuống 12-15% một cách khoa học, không kiêng khem cực đoan.',
    certificates: [
      {
        name: 'ACE Certified Personal Trainer (ACE-CPT)',
        org: 'American Council on Exercise (USA)',
        issueDate: '2019-03-12',
        expiryDate: '2027-03-12',
      },
      {
        name: 'Fitness Nutrition Specialist',
        org: 'International Sports Sciences Association (ISSA)',
        issueDate: '2020-08-18',
      },
    ],
  },
  {
    email: 'trainer.maiphuong@omnigym.com',
    phone: '0903222333',
    fullName: 'HLV Trần Mai Phương',
    specialization: 'Pilates Mat, Vóc Dáng Nữ & Chỉnh Dáng (Posture)',
    experienceYears: 5,
    ratingAvg: 5.0,
    avatarUrl: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
    bio: 'HLV chuyên sâu về vóc dáng nữ giới, khắc phục các vấn đề võng lưng, gù lưng, lệch xương chậu sau sinh hoặc do thói quen ngồi máy tính. Phương pháp kết hợp nhuần nhuyễn giữa Pilates Mat và kháng lực nhẹ nhàng.',
    certificates: [
      {
        name: 'STOTT Pilates Matwork Certified Instructor',
        org: 'Merrithew International',
        issueDate: '2020-05-10',
        expiryDate: '2028-05-10',
      },
      {
        name: 'ACE Group Fitness Instructor',
        org: 'American Council on Exercise',
        issueDate: '2021-02-14',
      },
    ],
  },
  {
    email: 'trainer.thanhtung@omnigym.com',
    phone: '0904333444',
    fullName: 'HLV Đặng Thanh Tùng',
    specialization: 'Powerlifting & Sức Mạnh Tuyệt Đối',
    experienceYears: 8,
    ratingAvg: 4.9,
    avatarUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
    bio: 'Vận động viên Powerlifting kỳ cựu, từng đạt huy chương Vàng giải vô địch Powerlifting quốc gia. Sở trường huấn luyện các bài cử chính (Squat, Bench Press, Deadlift) chuẩn phom kỹ thuật, phòng tránh chấn thương tối đa.',
    certificates: [
      {
        name: 'USAPL Coaching Certification Level 2',
        org: 'USA Powerlifting (USAPL)',
        issueDate: '2018-11-05',
        expiryDate: '2028-11-05',
      },
      {
        name: 'Poliquin International Certification Program (PICP Level 2)',
        org: 'Poliquin Group',
        issueDate: '2020-01-20',
      },
    ],
  },
  {
    email: 'trainer.thaolinh@omnigym.com',
    phone: '0905444555',
    fullName: 'HLV Nguyễn Thảo Linh',
    specialization: 'Yoga Trị Liệu & Phục Hồi Cơ Khớp (Mobility)',
    experienceYears: 7,
    ratingAvg: 5.0,
    avatarUrl: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
    bio: 'Chuyên gia phục hồi vận động cơ khớp và Yoga trị liệu. Đã hỗ trợ thành công hàng trăm học viên giải tỏa đau cổ vai gáy, thoát vị đĩa đệm giai đoạn đầu và cải thiện độ linh hoạt biên độ khớp (ROM).',
    certificates: [
      {
        name: 'Yoga Alliance E-RYT 500 (Experienced Registered Yoga Teacher)',
        org: 'Yoga Alliance USA',
        issueDate: '2018-04-15',
      },
      {
        name: 'Functional Movement Screen (FMS) Certified Level 2',
        org: 'FMS International',
        issueDate: '2021-06-20',
        expiryDate: '2027-06-20',
      },
    ],
  },
  {
    email: 'trainer.khaihoan@omnigym.com',
    phone: '0906555666',
    fullName: 'HLV Vũ Khải Hoàn',
    specialization: 'Kickboxing & Thể Lực Cường Độ Cao (Combat HIIT)',
    experienceYears: 6,
    ratingAvg: 4.8,
    avatarUrl: 'https://images.unsplash.com/photo-1549476464-37392f717541?w=600&auto=format&fit=crop&q=80',
    bio: 'Huấn luyện viên Kickboxing và Boxing thể lực chuyên nghiệp. Lớp học của thầy Hoàn luôn bùng nổ năng lượng, giúp học viên đốt cháy 700 - 900 calo/buổi, rèn luyện phản xạ tự vệ và giải tỏa căng thẳng tột đỉnh.',
    certificates: [
      {
        name: 'WAKO Certified Kickboxing Coach Level 2',
        org: 'World Association of Kickboxing Organizations',
        issueDate: '2019-10-10',
      },
      {
        name: 'CrossFit Level 1 Trainer (CF-L1)',
        org: 'CrossFit Inc.',
        issueDate: '2021-07-25',
        expiryDate: '2026-07-25',
      },
    ],
  },
  {
    email: 'trainer.haidang@omnigym.com',
    phone: '0907666777',
    fullName: 'HLV Bùi Hải Đăng',
    specialization: 'Calisthenics & Thể Hình Tự Nhiên (Street Workout)',
    experienceYears: 5,
    ratingAvg: 4.9,
    avatarUrl: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
    bio: 'Chuyên gia thể hình bằng trọng lượng cơ thể (Calisthenics). Làm chủ các kỹ năng đỉnh cao như Muscle-up, Front Lever, Handstand Push-up. Giáo trình khoa học giúp học viên xây dựng cơ bắp săn chắc, dẻo dai và kiểm soát cơ thể hoàn hảo.',
    certificates: [
      {
        name: 'World Street Workout & Calisthenics Academy Certified Coach',
        org: 'WSWCF International',
        issueDate: '2020-09-15',
      },
      {
        name: 'NASM Certified Personal Trainer (NASM-CPT)',
        org: 'National Academy of Sports Medicine',
        issueDate: '2022-03-10',
        expiryDate: '2028-03-10',
      },
    ],
  },
  {
    email: 'trainer.quynhnga@omnigym.com',
    phone: '0908777888',
    fullName: 'HLV Phạm Quỳnh Nga',
    specialization: 'HIIT Cardio & Siết Eo Booty Nữ',
    experienceYears: 5,
    ratingAvg: 4.9,
    avatarUrl: 'https://images.unsplash.com/photo-1548690312-e3b507d8c110?w=600&auto=format&fit=crop&q=80',
    bio: 'Huấn luyện viên truyền cảm hứng chuyên sâu về các bài tập phát triển vòng 3, siết eo thon và tim mạch sức bền cho nữ. Đam mê mang lại năng lượng tích cực, sự tự tin và lối sống lành mạnh cho phái đẹp.',
    certificates: [
      {
        name: 'Les Mills BODYPUMP & GRIT Certified Instructor',
        org: 'Les Mills International',
        issueDate: '2020-11-20',
      },
      {
        name: 'ISSA Certified Personal Trainer',
        org: 'International Sports Sciences Association',
        issueDate: '2021-05-18',
        expiryDate: '2027-05-18',
      },
    ],
  },
  {
    email: 'trainer.minhduc@omnigym.com',
    phone: '0909888999',
    fullName: 'HLV Nguyễn Minh Đức',
    specialization: 'Phục Hồi Chấn Thương & Cải Thiện Thể Lực',
    experienceYears: 10,
    ratingAvg: 5.0,
    avatarUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=600&auto=format&fit=crop&q=80',
    bio: 'Cựu HLV thể lực cho đội tuyển thể thao trẻ. Thạc sĩ Khoa học Thể dục Thể thao, chuyên sâu về phòng ngừa chấn thương, hồi phục chức năng vận động và nâng cao hiệu suất thi đấu thể thao chuyên nghiệp.',
    certificates: [
      {
        name: 'EXOS Performance Specialist (XPS)',
        org: 'EXOS Human Performance',
        issueDate: '2016-08-20',
      },
      {
        name: 'CSCS - Certified Strength & Conditioning Specialist',
        org: 'National Strength and Conditioning Association (NSCA)',
        issueDate: '2018-05-15',
        expiryDate: '2028-05-15',
      },
      {
        name: 'FMS Level 2 Certified',
        org: 'Functional Movement Systems',
        issueDate: '2019-11-12',
      },
    ],
  },
];

async function seedTrainers() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL hoặc DIRECT_URL không tìm thấy trong file .env');
  }

  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('supabase.com') ? { rejectUnauthorized: false } : undefined,
  });

  const defaultPassword = 'Password123@';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  try {
    console.log('🚀 Bắt đầu tạo danh sách tài khoản & hồ sơ Trainer lên database...');

    // Lấy manager đầu tiên để gán duyệt chứng chỉ nếu có
    const mgrRes = await pool.query('SELECT mgr_id FROM managers LIMIT 1;');
    const managerId = mgrRes.rows.length > 0 ? mgrRes.rows[0].mgr_id : null;

    // Lấy danh sách khách hàng để tạo đánh giá mẫu
    const cusRes = await pool.query('SELECT cus_id FROM customers LIMIT 2;');
    const customerIds = cusRes.rows.map((r) => r.cus_id);

    for (const item of TRAINERS_LIST) {
      // 1. Upsert Account
      const accRes = await pool.query(
        `INSERT INTO accounts (acc_id, email, phone, password_hash, avatar_url, status)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'ACTIVE')
         ON CONFLICT (email) DO UPDATE SET 
            phone = EXCLUDED.phone,
            password_hash = $3,
            avatar_url = EXCLUDED.avatar_url,
            status = 'ACTIVE'
         RETURNING acc_id;`,
        [item.email, item.phone, passwordHash, item.avatarUrl],
      );
      const trainerId = accRes.rows[0].acc_id;

      // 2. Upsert Trainer Profile
      const tier = item.experienceYears >= 7 ? 'MASTER' : item.experienceYears >= 3 ? 'SENIOR' : 'JUNIOR';
      await pool.query(
        `INSERT INTO trainers (trn_id, full_name, specialization, trainer_tier, bio, approval_status, rating_avg)
         VALUES ($1, $2, $3, $4::trainer_tier_enum, $5, 'APPROVED', $6)
         ON CONFLICT (trn_id) DO UPDATE SET
            full_name = EXCLUDED.full_name,
            specialization = EXCLUDED.specialization,
            trainer_tier = EXCLUDED.trainer_tier,
            bio = EXCLUDED.bio,
            approval_status = 'APPROVED',
            rating_avg = EXCLUDED.rating_avg;`,
        [
          trainerId,
          item.fullName,
          item.specialization,
          tier,
          item.bio,
          item.ratingAvg,
        ],
      );

      // 3. Certificates
      // Xoá chứng chỉ cũ để nạp mới đầy đủ
      await pool.query('DELETE FROM trainer_certificates WHERE trn_id = $1;', [trainerId]);

      for (const cert of item.certificates) {
        await pool.query(
          `INSERT INTO trainer_certificates (cert_id, trn_id, certificate_name, issuing_org, issue_date, expiry_date, status, mgr_id)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 'APPROVED', $6);`,
          [
            trainerId,
            cert.name,
            cert.org,
            cert.issueDate,
            cert.expiryDate || null,
            managerId,
          ],
        );
      }

      // 4. Sample Reviews (nếu có khách hàng trong DB)
      if (customerIds.length > 0) {
        await pool.query('DELETE FROM trainer_reviews WHERE trn_id = $1;', [trainerId]);
        const sampleReviews = [
          {
            cusId: customerIds[0],
            rating: 5,
            comment: `HLV ${item.fullName} hướng dẫn cực kỳ nhiệt tình, chỉnh từng lỗi sai tư thế và lên giáo án dinh dưỡng rất chi tiết!`,
            reply: 'Cảm ơn bạn đã luôn nỗ lực và kiên trì trong từng buổi tập!',
          },
        ];
        if (customerIds.length > 1) {
          sampleReviews.push({
            cusId: customerIds[1],
            rating: 5,
            comment: `Tập cùng thầy/cô thấy cải thiện rõ rệt sau 1 tháng. Rất hài lòng với dịch vụ tại OmniGym.`,
            reply: 'OmniGym và mình sẽ luôn đồng hành để bạn đạt đỉnh phong độ tốt nhất!',
          });
        }

        for (const rev of sampleReviews) {
          await pool.query(
            `INSERT INTO trainer_reviews (trev_id, cus_id, trn_id, rating, comment, reply_comment, created_at)
             VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, NOW());`,
            [rev.cusId, trainerId, rev.rating, rev.comment, rev.reply],
          );
        }
      }

      console.log(`✅ [TRAINER] ${item.fullName.padEnd(24)} | ${item.email} | Mật khẩu: ${defaultPassword}`);
    }

    console.log(`\n🎉 ĐÃ ĐẨY THÀNH CÔNG ${TRAINERS_LIST.length} TÀI KHOẢN VÀ HỒ SƠ TRAINER LÊN DATABASE!`);
  } catch (error) {
    console.error('❌ Lỗi khi khởi tạo tài khoản Trainer:', error);
  } finally {
    await pool.end();
  }
}

seedTrainers();
