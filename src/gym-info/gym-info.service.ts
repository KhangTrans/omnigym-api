import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGymInfoDto } from './dto/create-gym-info.dto';
import { UpdateGymInfoDto } from './dto/update-gym-info.dto';

@Injectable()
export class GymInfoService {
  private readonly logger = new Logger(GymInfoService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Dữ liệu mặc định ban đầu đồng bộ với Frontend Mock
   */
  private readonly defaultGymData = {
    name: 'OmniGym Fitness & Yoga Center',
    slogan: 'Nâng tầm thể lực - Bứt phá mọi giới hạn',
    description:
      'OmniGym là trung tâm thể hình & yoga cao cấp hàng đầu với diện tích hơn 2.500m², trang bị 100% hệ thống máy tập chuẩn Olympic nhập khẩu trực tiếp từ Châu Âu (Technogym, Life Fitness). Kết hợp hệ sinh thái AI thông minh hỗ trợ phân tích động tác và đo lường chỉ số cơ thể tự động.',
    logoUrl: '/images/logo.png',
    bannerUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=1600&auto=format&fit=crop&q=80',
    address: 'Số 123 Đường 3/2, Phường Xuân Khánh, Quận Ninh Kiều, TP. Cần Thơ',
    mapEmbedUrl: 'https://maps.google.com',
    hotline: '1900 8899',
    phone: '0292 388 9988',
    email: 'contact@omnigym.vn',
    website: 'https://omnigym.vn',
    facebook: 'https://facebook.com/omnigymvietnam',
    instagram: 'https://instagram.com/omnigym_official',
    totalArea: '2,500 m²',
    establishedYear: 2024,
    capacity: 350,
    operatingHours: {
      weekdayOpen: '05:30',
      weekdayClose: '22:00',
      weekendOpen: '06:00',
      weekendClose: '21:00',
      peakHoursMorning: '06:30 - 08:30',
      peakHoursEvening: '17:30 - 20:00',
      holidayNote: 'Mở cửa tất cả các ngày lễ (trừ Tết Âm Lịch đóng cửa 3 ngày).',
    },
    amenities: [
      { id: 'free_weights', name: 'Khu tạ tự do (Free Weights)', description: 'Tạ đơn từ 1kg - 60kg, Squat Racks, Olympic Barbell', icon: 'dumbbell', enabled: true },
      { id: 'cardio_zone', name: 'Khu Cardio Panoramic', description: 'Máy chạy bộ Technogym màn hình HD, máy leo cầu thang, elliptical', icon: 'flame', enabled: true },
      { id: 'yoga_groupx', name: 'Studio Yoga & GroupX', description: 'Sàn gỗ cách âm tiêu chuẩn, ánh sáng thiền định, lớp học đa dạng', icon: 'sparkles', enabled: true },
      { id: 'sauna', name: 'Xông hơi Đá muối Himalaya & Khô/Ướt', description: 'Hỗ trợ phục hồi cơ bắp, thư giãn và thải độc sau buổi tập', icon: 'flame', enabled: true },
      { id: 'inbody', name: 'Máy đo chỉ số InBody 770 cao cấp', description: 'Đo mỡ, cơ, nước, khoáng chất miễn phí định kỳ hàng tháng cho hội viên', icon: 'heartPulse', enabled: true },
      { id: 'lockers', name: 'Tủ Locker FaceID & Mã PIN thông minh', description: 'Bảo mật tuyệt đối, trang bị ổ khóa từ điện tử riêng từng ngăn', icon: 'lock', enabled: true },
      { id: 'parking', name: 'Bãi đỗ xe ô tô & xe máy miễn phí', description: 'Bảo vệ túc trực 24/7, có mái che và camera giám sát toàn diện', icon: 'car', enabled: true },
      { id: 'protein_bar', name: 'Quầy Protein Shake & Nước ion kiềm', description: 'Phục vụ Whey protein, Pre-workout và nước uống ion kiềm miễn phí', icon: 'coffee', enabled: true },
      { id: 'wifi', name: 'Wifi tốc độ cao phủ sóng toàn sàn', description: 'Kết nối mạng mượt mà, phục vụ nghe nhạc và theo dõi lịch tập', icon: 'wifi', enabled: true },
    ],
    gallery: [
      { id: '1', title: 'Sảnh lễ tân OmniGym', url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=60' },
      { id: '2', title: 'Khu vực Cardio Technogym', url: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=800&auto=format&fit=crop&q=60' },
      { id: '3', title: 'Khu tạ tự do & Kháng lực', url: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=800&auto=format&fit=crop&q=60' },
      { id: '4', title: 'Studio Yoga & Khởi động', url: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&auto=format&fit=crop&q=60' },
    ],
    workoutZones: [
      {
        id: 'free-weights',
        name: 'Khu Tạ Tự Do (Olympic Free Weights Zone)',
        area: '800 m²',
        tag: 'weights',
        image: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=800&auto=format&fit=crop&q=80',
        description: 'Trang bị đầy đủ hệ thống giàn Squat Racks chuẩn thi đấu IPF, ghế đẩy ngực Olympic Flat/Incline/Decline, dàn tạ tay cao su nguyên khối từ 1kg đến 60kg và sàn nâng tạ Deadlift giảm chấn chuyên dụng.',
        highlights: [
          '10+ Giàn Squat & Power Racks cao cấp',
          'Dàn Dumbbell thép bọc cao su 1kg - 60kg',
          'Sàn Deadlift gỗ tự nhiên bọc cao su chống rung',
          'Đòn tạ chuẩn Olympic Eleiko & Rogue',
        ],
        equipments: ['Eleiko Olympic Barbell', 'Rogue Squat Rack', 'Ziva Rubber Dumbbells', 'Flat Bench Technogym'],
      },
      {
        id: 'cardio-panoramic',
        name: 'Khu Cardio Toàn Cảnh (Panoramic Cardio Zone)',
        area: '500 m²',
        tag: 'cardio',
        image: 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?w=800&auto=format&fit=crop&q=80',
        description: 'Tọa lạc với tầm nhìn toàn cảnh thoáng đãng. Hệ thống hơn 40 máy chạy bộ Technogym Skillrun, máy leo cầu thang StairMaster và xe đạp trượt tuyết Synchro tích hợp màn hình cảm ứng kết nối Netflix, YouTube và mô phỏng lộ trình thực tế.',
        highlights: [
          '40+ Máy Cardio Technogym tích hợp màn hình HD',
          'Cảm biến đo nhịp tim & Calo tiêu hao tự động',
          'Quạt làm mát cá nhân từng máy chạy',
          'Không gian thoáng khí tươi đối lưu 100%',
        ],
        equipments: ['Technogym Skillrun', 'StairMaster 8Gx', 'Technogym Synchro', 'Concept2 Rower'],
      },
      {
        id: 'yoga-groupx',
        name: 'Studio Yoga & GroupX Cao Cấp',
        area: '400 m²',
        tag: 'studio',
        image: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&auto=format&fit=crop&q=80',
        description: 'Không gian sàn gỗ chống trượt cao cấp cách âm tuyệt đối với hệ thống đèn LED đổi màu theo giai điệu bài tập. Cung cấp các lớp Yoga Ấn Độ, Zumba, BodyPump, RPM, Pilates hàng ngày cùng Master HLV.',
        highlights: [
          'Sàn gỗ chống trượt đạt tiêu chuẩn vũ đạo quốc tế',
          'Hệ thống âm thanh vòm ánh sáng cảm xúc đỉnh cao',
          'Trang bị sẵn thảm Liforme, bóng tập và tạ GroupX',
          'Hơn 30+ lớp học miễn phí mỗi tuần cho hội viên',
        ],
        equipments: ['Thảm tập Liforme', 'Bóng Pilates Thụy Sĩ', 'Bộ tạ Les Mills SmartBar', 'Võng Yoga không trung'],
      },
      {
        id: 'sauna-recovery',
        name: 'Khu Phục Hồi & Xông Hơi Đá Muối Himalaya',
        area: '350 m²',
        tag: 'recovery',
        image: 'https://images.unsplash.com/photo-1507652313519-d4e9174996dd?w=800&auto=format&fit=crop&q=80',
        description: 'Khu vực trị liệu phục hồi cơ bắp tiêu chuẩn spa 5 sao gồm phòng xông hơi khô đá muối Himalaya, xông hơi ướt tinh dầu sả chanh, bồn ngâm đá lạnh Ice Bath hỗ trợ giảm viêm cơ và tăng tốc độ tái tạo thể lực.',
        highlights: [
          'Xông hơi khô Đá muối khoáng Himalaya ion âm',
          'Phòng xông hơi ướt thảo dược tự nhiên',
          'Bồn ngâm lạnh Ice Bath 10-12°C phục hồi thần kinh',
          'Phòng tắm nóng lạnh riêng tư, khăn bông miễn phí',
        ],
        equipments: ['Phòng sauna gỗ thông Phần Lan', 'Bồn ngâm Ice Bath lạnh', 'Máy sấy Dyson & Amenities'],
      },
      {
        id: 'inbody-lab',
        name: 'Phòng Đo InBody & Phân Tích Chỉ Số AI',
        area: '150 m²',
        tag: 'ai-lab',
        image: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=800&auto=format&fit=crop&q=80',
        description: 'Phòng kiểm tra thể chất ứng dụng công nghệ quét InBody 770 chuyên sâu kết hợp camera AI Omni-Vision phân tích sai lệch tư thế cột sống và tỷ lệ mỡ/cơ từng nhóm cơ thể hoàn toàn miễn phí.',
        highlights: [
          'Máy đo InBody 770 y khoa độ chính xác 98.4%',
          'Phân tích mỡ nội tạng, cơ xương, nước tế bào',
          'Camera AI quét góc lệch vai, vẹo cột sống, gù lưng',
          'In phiếu kết quả & đồng bộ dữ liệu lên OmniGym App',
        ],
        equipments: ['InBody 770 Medical Scanner', 'Hệ thống AI OmniVision', 'Thước đo chuyên dụng y tế'],
      },
      {
        id: 'protein-lounge',
        name: 'Quầy Bar Protein & Khu Thư Giãn',
        area: '300 m²',
        tag: 'lounge',
        image: 'https://images.unsplash.com/photo-1579613832125-5d34a13fe2a1?w=800&auto=format&fit=crop&q=80',
        description: 'Khu vực thư giãn trước và sau tập với thực đơn Whey Protein Shake, BCAA bù điện giải, sinh tố detox sạch và cà phê nguyên chất, cùng wifi tốc độ cao phục vụ hội viên làm việc hay giao lưu.',
        highlights: [
          'Whey Protein Isolate nhập khẩu pha chế thơm ngon',
          'Nước ép detox thanh lọc và BCAA bù khoáng',
          'Ghế sofa massage thư giãn lưng sau buổi tập nặng',
          'Không gian giao lưu cộng đồng gymer năng động',
        ],
        equipments: ['Máy pha cà phê Ý Nuova Simonelli', 'Máy xay sinh tố công nghiệp Blendtec', 'Ghế massage công thái học'],
      },
    ],
    rules: [
      'Mang giày thể thao chuyên dụng sạch đế khi vào khu vực sàn tập.',
      'Trang phục tập luyện lịch sự, gọn gàng, thấm hút mồ hôi tốt.',
      'Bắt buộc dùng khăn tập cá nhân để trải trên đệm ghế và lau mồ hôi sau khi sử dụng thiết bị.',
      'Cất tạ và phụ kiện về đúng giá đỡ sau khi kết thúc hiệp tập.',
      'Không tự ý dẫn Huấn luyện viên bên ngoài vào dạy khi chưa có sự cho phép của Ban quản lý.',
      'Học viên tự chịu trách nhiệm bảo quản tư trang cá nhân, sử dụng tủ khóa điện tử theo quy định.',
    ],
    settings: {
      autoCancelMinutes: 15,
      maxReschedulesPerMonth: 2,
      checkinEarlyMinutes: 30,
      allowFaceCheckin: true,
      allowQrCheckin: true,
      allowManualPhoneCheckin: true,
      enableAiCoach: true,
      enablePlateauAlert: true,
      plateauWeeksThreshold: 3,
      notifyZaloBeforeHours: 2,
      notifyExpiryDays: 7,
      autoCongratulateGoal: true,
      require2FAForStaff: true,
      sessionTimeoutHours: 24,
      allowPtViewRevenue: false,
      auditLogging: true,
    },
  };

  /**
   * UC-42.3 & UC-12: View Gym Information (Public read-only / Admin inspection)
   * BR-001: General Access (Khách vãng lai và Admin đều xem được)
   */
  async getGymInfo() {
    let gym = await this.prisma.gymInformation.findFirst({
      orderBy: { createdAt: 'asc' },
    });

    if (!gym) {
      this.logger.log('Khởi tạo dữ liệu phòng gym mặc định ban đầu...');
      gym = await this.prisma.gymInformation.create({
        data: this.defaultGymData,
      });
    }

    // Lấy danh sách Huấn luyện viên thực tế từ DB
    const trainers = await this.prisma.trainer.findMany({
      where: {
        approval_status: 'APPROVED',
      },
      include: {
        accounts: {
          select: {
            avatarUrl: true,
            email: true,
            phone: true,
          },
        },
        certificates: {
          where: { status: 'APPROVED' },
        },
      },
      take: 20,
    });

    // Lấy danh sách đánh giá phòng gym thực tế từ DB
    const reviews = await this.prisma.gym_reviews.findMany({
      orderBy: { created_at: 'desc' },
      take: 10,
      include: {
        customers: {
          select: {
            fullName: true,
          },
        },
      },
    });

    return {
      statusCode: 200,
      message: 'Lấy thông tin phòng gym thành công.',
      data: {
        ...gym,
        trainers: trainers.map(t => ({
          id: t.id,
          name: t.fullName,
          role: t.specialization || 'Huấn Luyện Viên Cá Nhân',
          rating: t.ratingAvg ? String(t.ratingAvg) : '5.0',
          exp: t.experience_years ? `${t.experience_years} năm kinh nghiệm` : 'Nhiều năm kinh nghiệm',
          avatarUrl: t.accounts?.avatarUrl || null,
          email: t.accounts?.email || null,
          phone: t.accounts?.phone || null,
          bio: t.bio || 'Huấn luyện viên chuyên nghiệp tại OmniGym, tận tâm hỗ trợ học viên đạt được thể hình và sức khỏe tối ưu.',
          certs: t.certificates?.map(c => c.certificate_name) || ['Chứng chỉ HLV Thể Hình Quốc Gia'],
          specs: t.specialization ? [t.specialization] : ['Thể hình & Fitness'],
          schedule: '06:00 - 12:00 & 15:00 - 21:00',
        })),
        reviews: reviews.map(r => ({
          id: r.grev_id,
          user: r.customers?.fullName || 'Hội viên OmniGym',
          rating: r.rating,
          comment: r.comment,
          reply: r.reply_comment,
          date: new Date(r.created_at).toLocaleDateString('vi-VN'),
        })),
      },
    };
  }

  /**
   * UC-42.1: Add Gym Information (Admin thiết lập ban đầu)
   * BR-072: Ghi nhật ký vết thay đổi hệ thống (Audit Trail)
   */
  async createGymInfo(dto: CreateGymInfoDto, userId?: string, ipAddress?: string) {
    const existing = await this.prisma.gymInformation.findFirst();

    if (existing) {
      // Nếu đã có bản ghi, cập nhật thay vì tạo trùng lặp
      return this.updateGymInfo(dto, userId, ipAddress);
    }

    const created = await this.prisma.gymInformation.create({
      data: {
        ...dto,
        updatedBy: userId,
      },
    });

    this.logger.log(
      `[BR-072 AUDIT] UC-42.1 Add Gym Information - Actor: ${userId || 'SYSTEM'} - IP: ${ipAddress || 'unknown'} - GymId: ${created.id}`,
    );

    return {
      statusCode: 201,
      message: 'Thiết lập thông tin phòng gym thành công.',
      data: created,
    };
  }

  /**
   * UC-42.2: Update Gym Information (Admin cập nhật thông tin)
   * BR-072: Ghi nhật ký vết thay đổi hệ thống (Audit Trail)
   */
  async updateGymInfo(dto: UpdateGymInfoDto, userId?: string, ipAddress?: string) {
    let existing = await this.prisma.gymInformation.findFirst();

    if (!existing) {
      existing = await this.prisma.gymInformation.create({
        data: {
          ...this.defaultGymData,
          ...dto,
          updatedBy: userId,
        },
      });
    } else {
      existing = await this.prisma.gymInformation.update({
        where: { id: existing.id },
        data: {
          ...dto,
          updatedBy: userId,
          updatedAt: new Date(),
        },
      });
    }

    this.logger.log(
      `[BR-072 AUDIT] UC-42.2 Update Gym Information - Actor: ${userId || 'SYSTEM'} - IP: ${ipAddress || 'unknown'} - GymId: ${existing.id}`,
    );

    return {
      statusCode: 200,
      message: 'Cập nhật thông tin phòng gym thành công.',
      data: existing,
    };
  }
}
