import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ChatEncryptionService } from './chat-encryption.service';
import { CloudinaryService } from '../../cloudinary/cloudinary.service';
import { SendMessageDto } from '../dto/send-message.dto';
import { customer_package_status_enum, sender_type_enum } from '@prisma/client';

export interface ConversationSummary {
  partnerId: string;
  partnerName: string;
  partnerAvatar: string | null;
  partnerCode?: string;
  partnerRole: 'CUSTOMER' | 'TRAINER';
  specialization?: string | null;
  lastMessage: string | null;
  lastMessageTime: Date | null;
  unreadCount: number;
  canChat: boolean;
  isReadOnly: boolean;
  packageStatus?: 'ACTIVE' | 'EXPIRED' | 'NO_PACKAGE' | 'NO_REMAINING_SESSIONS';
}

export interface FormattedMessage {
  id: string;
  cusId: string;
  trnId: string;
  senderType: sender_type_enum;
  content: string;
  attachmentUrl: string | null;
  isRead: boolean;
  sentAt: Date;
  isMe: boolean;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly encryptionService: ChatEncryptionService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  /**
   * Kiểm tra điều kiện gói tập cá nhân giữa Khách hàng và Huấn luyện viên (BR-114, BR-115)
   */
  async checkPackageEligibility(
    customerId: string,
    trainerId: string,
  ): Promise<{
    canChat: boolean;
    isReadOnly: boolean;
    reason: 'ACTIVE' | 'EXPIRED' | 'NO_PACKAGE' | 'NO_REMAINING_SESSIONS';
    packageInfo?: {
      id: string;
      endDate: Date;
      remainingSessions: number;
      status: customer_package_status_enum;
    };
  }> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const packages =
      (await this.prisma.customer_packages.findMany({
        where: {
          cus_id: customerId,
          trn_id: trainerId,
        },
        orderBy: { end_date: 'desc' },
      })) || [];

    if (packages.length === 0) {
      return {
        canChat: false,
        isReadOnly: true,
        reason: 'NO_PACKAGE',
      };
    }

    // 1. Kiểm tra gói hợp lệ: ACTIVE, end_date >= today, remaining_sessions > 0 (BR-114)
    const activePackage = packages.find((pkg) => {
      const pkgEnd = new Date(pkg.end_date);
      pkgEnd.setHours(23, 59, 59, 999);
      return (
        pkg.status === customer_package_status_enum.ACTIVE &&
        pkgEnd >= today &&
        pkg.remaining_sessions > 0
      );
    });

    if (activePackage) {
      return {
        canChat: true,
        isReadOnly: false,
        reason: 'ACTIVE',
        packageInfo: {
          id: activePackage.cpkg_id,
          endDate: activePackage.end_date,
          remainingSessions: activePackage.remaining_sessions,
          status: activePackage.status,
        },
      };
    }

    // 2. Không có gói hợp lệ -> Xác định lý do đóng băng cuộc trò chuyện theo BR-115
    const latestPkg = packages[0];
    const latestEnd = new Date(latestPkg.end_date);
    latestEnd.setHours(23, 59, 59, 999);

    let reason: 'EXPIRED' | 'NO_REMAINING_SESSIONS' = 'EXPIRED';
    if (latestPkg.remaining_sessions <= 0) {
      reason = 'NO_REMAINING_SESSIONS';
    } else if (
      latestEnd < today ||
      latestPkg.status !== customer_package_status_enum.ACTIVE
    ) {
      reason = 'EXPIRED';
    }

    return {
      canChat: false,
      isReadOnly: true,
      reason,
      packageInfo: {
        id: latestPkg.cpkg_id,
        endDate: latestPkg.end_date,
        remainingSessions: latestPkg.remaining_sessions,
        status: latestPkg.status,
      },
    };
  }

  /**
   * Lấy danh sách cuộc trò chuyện của người dùng hiện tại (Customer hoặc Trainer)
   * Tuân thủ BR-073: Chỉ lấy đối tác có liên quan trực tiếp đến người dùng.
   */
  async getConversations(
    userId: string,
    role: string,
  ): Promise<ConversationSummary[]> {
    const normalizedRole = role?.toUpperCase();

    if (normalizedRole === 'CUSTOMER') {
      return this.getCustomerConversations(userId);
    } else if (normalizedRole === 'TRAINER') {
      return this.getTrainerConversations(userId);
    } else {
      throw new ForbiddenException(
        'Privacy restriction: Only Members and Trainers can access the chat portal.',
      );
    }
  }

  /**
   * Lấy danh sách hội thoại cho Khách hàng
   */
  private async getCustomerConversations(
    customerId: string,
  ): Promise<ConversationSummary[]> {
    // 1. Tìm các HLV đã từng có tin nhắn với khách hàng này
    const messagedTrainers = await this.prisma.message.findMany({
      where: { cus_id: customerId },
      select: { trn_id: true },
      distinct: ['trn_id'],
    });

    // 2. Tìm các HLV được phân công trong gói tập (customer_packages)
    const assignedPackages = await this.prisma.customer_packages.findMany({
      where: { cus_id: customerId, trn_id: { not: null } },
      select: { trn_id: true },
      distinct: ['trn_id'],
    });

    const trainerIdSet = new Set<string>([
      ...messagedTrainers.map((m) => m.trn_id),
      ...assignedPackages
        .map((p) => p.trn_id)
        .filter((id): id is string => Boolean(id)),
    ]);

    // Nếu khách hàng mới chưa từng chat và chưa có gói, gợi ý các HLV đang hoạt động
    if (trainerIdSet.size === 0) {
      const activeTrainers = await this.prisma.trainer.findMany({
        where: { approval_status: 'APPROVED' },
        take: 5,
        select: { id: true },
      });
      activeTrainers.forEach((t) => trainerIdSet.add(t.id));
    }

    const trainerIds = Array.from(trainerIdSet);
    if (trainerIds.length === 0) return [];

    const trainers = await this.prisma.trainer.findMany({
      where: { id: { in: trainerIds } },
      include: {
        accounts: {
          select: { avatarUrl: true },
        },
      },
    });

    const trainerMap = new Map(trainers.map((t) => [t.id, t]));
    const conversations: ConversationSummary[] = [];

    for (const trnId of trainerIds) {
      const trainer = trainerMap.get(trnId);
      if (!trainer) continue;

      // Lấy tin nhắn gần nhất
      const lastMsg = await this.prisma.message.findFirst({
        where: { cus_id: customerId, trn_id: trnId },
        orderBy: { sentAt: 'desc' },
      });

      // Đếm tin nhắn chưa đọc gửi từ HLV
      const unreadCount = await this.prisma.message.count({
        where: {
          cus_id: customerId,
          trn_id: trnId,
          sender_type: sender_type_enum.TRAINER,
          isRead: false,
        },
      });

      // BR-114, BR-115: Kiểm tra điều kiện gói tập
      const eligibility = await this.checkPackageEligibility(customerId, trnId);

      conversations.push({
        partnerId: trainer.id,
        partnerName: trainer.fullName,
        partnerAvatar: trainer.accounts?.avatarUrl || null,
        partnerRole: 'TRAINER',
        specialization: trainer.specialization,
        lastMessage: lastMsg
          ? this.encryptionService.decrypt(lastMsg.content)
          : null,
        lastMessageTime: lastMsg ? lastMsg.sentAt : null,
        unreadCount,
        canChat: eligibility.canChat,
        isReadOnly: eligibility.isReadOnly,
        packageStatus: eligibility.reason,
      });
    }

    // Sắp xếp các hội thoại có tin nhắn mới nhất lên đầu
    return conversations.sort((a, b) => {
      const timeA = a.lastMessageTime
        ? new Date(a.lastMessageTime).getTime()
        : 0;
      const timeB = b.lastMessageTime
        ? new Date(b.lastMessageTime).getTime()
        : 0;
      return timeB - timeA;
    });
  }

  /**
   * Lấy danh sách hội thoại cho Huấn luyện viên
   */
  private async getTrainerConversations(
    trainerId: string,
  ): Promise<ConversationSummary[]> {
    // 1. Tìm các Học viên đã từng có tin nhắn với HLV này
    const messagedCustomers = await this.prisma.message.findMany({
      where: { trn_id: trainerId },
      select: { cus_id: true },
      distinct: ['cus_id'],
    });

    // 2. Tìm các Học viên được phân công trong gói tập của HLV này
    const assignedPackages = await this.prisma.customer_packages.findMany({
      where: { trn_id: trainerId },
      select: { cus_id: true },
      distinct: ['cus_id'],
    });

    const customerIdSet = new Set<string>([
      ...messagedCustomers.map((m) => m.cus_id),
      ...assignedPackages.map((p) => p.cus_id),
    ]);

    const customerIds = Array.from(customerIdSet);
    if (customerIds.length === 0) return [];

    const customers = await this.prisma.customer.findMany({
      where: { id: { in: customerIds } },
      include: {
        accounts: {
          select: { avatarUrl: true },
        },
      },
    });

    const customerMap = new Map(customers.map((c) => [c.id, c]));
    const conversations: ConversationSummary[] = [];

    for (const cusId of customerIds) {
      const customer = customerMap.get(cusId);
      if (!customer) continue;

      const lastMsg = await this.prisma.message.findFirst({
        where: { cus_id: cusId, trn_id: trainerId },
        orderBy: { sentAt: 'desc' },
      });

      // Đếm tin nhắn chưa đọc gửi từ Học viên
      const unreadCount = await this.prisma.message.count({
        where: {
          cus_id: cusId,
          trn_id: trainerId,
          sender_type: sender_type_enum.CUSTOMER,
          isRead: false,
        },
      });

      // BR-114, BR-115: Kiểm tra điều kiện gói tập
      const eligibility = await this.checkPackageEligibility(cusId, trainerId);

      conversations.push({
        partnerId: customer.id,
        partnerName: customer.fullName,
        partnerAvatar: customer.accounts?.avatarUrl || null,
        partnerCode: customer.customerCode,
        partnerRole: 'CUSTOMER',
        lastMessage: lastMsg
          ? this.encryptionService.decrypt(lastMsg.content)
          : null,
        lastMessageTime: lastMsg ? lastMsg.sentAt : null,
        unreadCount,
        canChat: eligibility.canChat,
        isReadOnly: eligibility.isReadOnly,
        packageStatus: eligibility.reason,
      });
    }

    return conversations.sort((a, b) => {
      const timeA = a.lastMessageTime
        ? new Date(a.lastMessageTime).getTime()
        : 0;
      const timeB = b.lastMessageTime
        ? new Date(b.lastMessageTime).getTime()
        : 0;
      return timeB - timeA;
    });
  }

  /**
   * Lấy tổng số tin nhắn chưa đọc của người dùng hiện tại
   */
  async getUnreadCount(userId: string, role: string) {
    const normalizedRole = role?.toUpperCase();
    if (normalizedRole === 'CUSTOMER') {
      const count = await this.prisma.message.count({
        where: {
          cus_id: userId,
          sender_type: sender_type_enum.TRAINER,
          isRead: false,
        },
      });
      return { unreadCount: count };
    } else if (normalizedRole === 'TRAINER') {
      const count = await this.prisma.message.count({
        where: {
          trn_id: userId,
          sender_type: sender_type_enum.CUSTOMER,
          isRead: false,
        },
      });
      return { unreadCount: count };
    }
    return { unreadCount: 0 };
  }

  /**
   * Lấy lịch sử tin nhắn với đối tác (tự động giải mã AES-256 theo BR-058)
   * Đồng thời tự động cập nhật is_read = true cho các tin nhắn nhận được.
   */
  async getMessages(
    userId: string,
    role: string,
    partnerId: string,
    limit = 100,
  ) {
    const normalizedRole = role?.toUpperCase();
    let cusId: string;
    let trnId: string;
    let partnerInfo: {
      id: string;
      name: string;
      avatar: string | null;
      role: 'CUSTOMER' | 'TRAINER';
      code?: string;
    };

    if (normalizedRole === 'CUSTOMER') {
      cusId = userId;
      trnId = partnerId;
      const trainer = await this.prisma.trainer.findUnique({
        where: { id: trnId },
        include: { accounts: { select: { avatarUrl: true } } },
      });
      if (!trainer) {
        throw new NotFoundException('Matching trainer not found.');
      }
      partnerInfo = {
        id: trainer.id,
        name: trainer.fullName,
        avatar: trainer.accounts?.avatarUrl || null,
        role: 'TRAINER',
      };
    } else if (normalizedRole === 'TRAINER') {
      trnId = userId;
      cusId = partnerId;
      const customer = await this.prisma.customer.findUnique({
        where: { id: cusId },
        include: { accounts: { select: { avatarUrl: true } } },
      });
      if (!customer) {
        throw new NotFoundException('Member not found.');
      }
      partnerInfo = {
        id: customer.id,
        name: customer.fullName,
        avatar: customer.accounts?.avatarUrl || null,
        role: 'CUSTOMER',
        code: customer.customerCode,
      };
    } else {
      throw new ForbiddenException(
        'Privacy restriction: Only conversation participants have permission to view messages.',
      );
    }

    // Đánh dấu tất cả tin nhắn gửi từ đối phương tới mình là đã đọc
    const senderToMark =
      normalizedRole === 'CUSTOMER'
        ? sender_type_enum.TRAINER
        : sender_type_enum.CUSTOMER;

    await this.prisma.message.updateMany({
      where: {
        cus_id: cusId,
        trn_id: trnId,
        sender_type: senderToMark,
        isRead: false,
      },
      data: { isRead: true },
    });

    // Truy vấn lịch sử tin nhắn: Lấy các tin nhắn mới nhất (tối đa limit tin)
    const rawMessages = await this.prisma.message.findMany({
      where: {
        cus_id: cusId,
        trn_id: trnId,
      },
      orderBy: { sentAt: 'desc' },
      take: limit,
    });

    // Đảo ngược danh sách để hiển thị theo thứ tự thời gian tăng dần (cũ ở trên, mới nhất ở dưới cùng)
    rawMessages.reverse();

    const messages: FormattedMessage[] = rawMessages.map((msg) => ({
      id: msg.id,
      cusId: msg.cus_id,
      trnId: msg.trn_id,
      senderType: msg.sender_type,
      content: this.encryptionService.decrypt(msg.content),
      attachmentUrl: msg.attachment_url,
      isRead: msg.isRead,
      sentAt: msg.sentAt,
      isMe:
        (normalizedRole === 'CUSTOMER' &&
          msg.sender_type === sender_type_enum.CUSTOMER) ||
        (normalizedRole === 'TRAINER' &&
          msg.sender_type === sender_type_enum.TRAINER),
    }));

    // BR-114, BR-115: Kiểm tra quyền gửi và trạng thái Chỉ đọc
    const eligibility = await this.checkPackageEligibility(cusId, trnId);

    return {
      partner: partnerInfo,
      messages,
      canChat: eligibility.canChat,
      isReadOnly: eligibility.isReadOnly,
      packageInfo: {
        reason: eligibility.reason,
        endDate: eligibility.packageInfo?.endDate || null,
        remainingSessions: eligibility.packageInfo?.remainingSessions ?? 0,
        status: eligibility.packageInfo?.status || null,
      },
    };
  }

  /**
   * Gửi tin nhắn mới (Mã hóa lưu trữ AES-256 theo BR-058)
   */
  async sendMessage(
    userId: string,
    role: string,
    dto: SendMessageDto,
  ): Promise<FormattedMessage> {
    const normalizedRole = role?.toUpperCase();
    const content = dto.content?.trim() || '';
    const attachmentUrl = dto.attachmentUrl?.trim() || null;

    if (!content && !attachmentUrl) {
      throw new BadRequestException(
        'Message content or attachment cannot be empty.',
      );
    }

    if (!dto.partnerId) {
      throw new BadRequestException('Recipient partnerId is required.');
    }

    let cusId: string;
    let trnId: string;
    let senderType: sender_type_enum;

    if (normalizedRole === 'CUSTOMER') {
      cusId = userId;
      trnId = dto.partnerId;
      senderType = sender_type_enum.CUSTOMER;

      const trainerExists = await this.prisma.trainer.findUnique({
        where: { id: trnId },
      });
      if (!trainerExists) {
        throw new NotFoundException('Recipient Trainer does not exist.');
      }
    } else if (normalizedRole === 'TRAINER') {
      trnId = userId;
      cusId = dto.partnerId;
      senderType = sender_type_enum.TRAINER;

      const customerExists = await this.prisma.customer.findUnique({
        where: { id: cusId },
      });
      if (!customerExists) {
        throw new NotFoundException('Recipient Member does not exist.');
      }
    } else {
      throw new ForbiddenException(
        'Privacy restriction: Only Members and Trainers can send messages.',
      );
    }

    // BR-114 & BR-115: Kiểm tra điều kiện gói tập cá nhân trước khi cho phép gửi tin nhắn
    const eligibility = await this.checkPackageEligibility(cusId, trnId);

    if (!eligibility.canChat) {
      if (normalizedRole === 'CUSTOMER') {
        if (eligibility.reason === 'NO_PACKAGE') {
          throw new ForbiddenException(
            'Members are only permitted to send messages if they hold an active personal training package with this trainer (BR-114).',
          );
        } else if (eligibility.reason === 'NO_REMAINING_SESSIONS') {
          throw new ForbiddenException(
            'Personal training package has exhausted all sessions. Conversation has transitioned to Read-Only mode (BR-114, BR-115).',
          );
        } else {
          throw new ForbiddenException(
            'Personal training package with this trainer has expired. Conversation has transitioned to Read-Only mode (BR-114, BR-115).',
          );
        }
      } else {
        throw new ForbiddenException(
          'Member package has ended or expired. Conversation is currently in Read-Only mode (BR-115).',
        );
      }
    }

    // Mã hóa nội dung tin nhắn trước khi lưu vào CSDL (BR-058)
    const encryptedContent = content
      ? this.encryptionService.encrypt(content)
      : '';

    const savedMsg = await this.prisma.message.create({
      data: {
        cus_id: cusId,
        trn_id: trnId,
        sender_type: senderType,
        content: encryptedContent,
        attachment_url: attachmentUrl,
        isRead: false,
      },
    });

    this.logger.log(
      `Message securely saved: ${savedMsg.id} (${senderType} -> ${dto.partnerId})`,
    );

    return {
      id: savedMsg.id,
      cusId: savedMsg.cus_id,
      trnId: savedMsg.trn_id,
      senderType: savedMsg.sender_type,
      content, // Trả lại nội dung thô cho người gửi
      attachmentUrl: savedMsg.attachment_url,
      isRead: savedMsg.isRead,
      sentAt: savedMsg.sentAt,
      isMe: true,
    };
  }

  /**
   * Đánh dấu tất cả tin nhắn từ đối tác là đã đọc
   */
  async markAsRead(userId: string, role: string, partnerId: string) {
    const normalizedRole = role?.toUpperCase();
    let cusId: string;
    let trnId: string;
    let senderToMark: sender_type_enum;

    if (normalizedRole === 'CUSTOMER') {
      cusId = userId;
      trnId = partnerId;
      senderToMark = sender_type_enum.TRAINER;
    } else if (normalizedRole === 'TRAINER') {
      trnId = userId;
      cusId = partnerId;
      senderToMark = sender_type_enum.CUSTOMER;
    } else {
      throw new ForbiddenException('Permission denied.');
    }

    const result = await this.prisma.message.updateMany({
      where: {
        cus_id: cusId,
        trn_id: trnId,
        sender_type: senderToMark,
        isRead: false,
      },
      data: { isRead: true },
    });

    return { updatedCount: result.count };
  }

  /**
   * Tải tệp đính kèm (ảnh / tài liệu) lên Cloudinary
   */
  async uploadAttachment(fileData: string, folder = 'omnigym/chat') {
    if (!fileData) {
      throw new BadRequestException('Invalid file attachment data.');
    }

    try {
      const url = await this.cloudinaryService.uploadImage(fileData, folder);
      return { secureUrl: url };
    } catch (err: any) {
      this.logger.error(`Failed to upload file attachment: ${err.message}`);
      throw new BadRequestException(
        err.message || 'Failed to upload file to storage server.',
      );
    }
  }
}
