import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ChatService } from './chat.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ChatEncryptionService } from './chat-encryption.service';
import { CloudinaryService } from '../../cloudinary/cloudinary.service';
import { customer_package_status_enum, sender_type_enum } from '@prisma/client';

describe('ChatService (UC-29 Real-time Chat)', () => {
  let service: ChatService;
  let prisma: any;
  let encryptionService: any;
  let cloudinaryService: any;

  const mockCustomerId = '11111111-1111-1111-1111-111111111111';
  const mockTrainerId = '22222222-2222-2222-2222-222222222222';

  const mockActivePackage = {
    cpkg_id: 'pkg-1',
    cus_id: mockCustomerId,
    trn_id: mockTrainerId,
    status: customer_package_status_enum.ACTIVE,
    remaining_sessions: 10,
    end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // +30 days
  };

  beforeEach(async () => {
    prisma = {
      message: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      customer_packages: {
        findMany: jest.fn().mockResolvedValue([mockActivePackage]),
      },
      customer: {
        findUnique: jest.fn().mockResolvedValue({
          id: mockCustomerId,
          fullName: 'Học viên Nguyễn Văn A',
          customerCode: 'CUS001',
          accounts: { avatarUrl: null },
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      trainer: {
        findUnique: jest.fn().mockResolvedValue({
          id: mockTrainerId,
          fullName: 'HLV Minh Tú',
          accounts: { avatarUrl: 'https://avatar.png' },
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    encryptionService = {
      encrypt: jest.fn((text: string) => `enc:gcm:mock:${text}`),
      decrypt: jest.fn((cipher: string) =>
        cipher.startsWith('enc:gcm:mock:')
          ? cipher.replace('enc:gcm:mock:', '')
          : cipher,
      ),
    };

    cloudinaryService = {
      uploadImage: jest.fn().mockResolvedValue('https://res.cloudinary.com/test-image.jpg'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        { provide: PrismaService, useValue: prisma },
        { provide: ChatEncryptionService, useValue: encryptionService },
        { provide: CloudinaryService, useValue: cloudinaryService },
      ],
    }).compile();

    service = module.get<ChatService>(ChatService);
  });

  it('nên được khởi tạo thành công', () => {
    expect(service).toBeDefined();
  });

  describe('AC-01: Lấy danh sách hội thoại (getConversations)', () => {
    it('phải trả về danh sách hội thoại của Khách hàng kèm trạng thái gói (BR-114, BR-115)', async () => {
      prisma.message.findMany.mockResolvedValueOnce([{ trn_id: mockTrainerId }]);
      prisma.customer_packages.findMany.mockResolvedValue([mockActivePackage]);
      prisma.trainer.findMany.mockResolvedValueOnce([
        {
          id: mockTrainerId,
          fullName: 'HLV Minh Tú',
          specialization: 'Tăng cơ',
          accounts: { avatarUrl: 'https://avatar.png' },
        },
      ]);
      prisma.message.findFirst.mockResolvedValueOnce({
        content: 'enc:gcm:mock:Tối nay 18h tập nhé',
        sentAt: new Date('2026-10-17T10:00:00Z'),
      });
      prisma.message.count.mockResolvedValueOnce(2);

      const result = await service.getConversations(mockCustomerId, 'CUSTOMER');

      expect(result).toHaveLength(1);
      expect(result[0].partnerName).toBe('HLV Minh Tú');
      expect(result[0].lastMessage).toBe('Tối nay 18h tập nhé');
      expect(result[0].unreadCount).toBe(2);
      expect(result[0].canChat).toBe(true);
      expect(result[0].isReadOnly).toBe(false);
      expect(encryptionService.decrypt).toHaveBeenCalledWith(
        'enc:gcm:mock:Tối nay 18h tập nhé',
      );
    });

    it('phải từ chối truy cập nếu vai trò không phải CUSTOMER hoặc TRAINER (BR-073)', async () => {
      await expect(
        service.getConversations('staff-id', 'STAFF'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('AC-02 & AC-04: Gửi tin nhắn mới (sendMessage) & Mã hóa AES-256 (BR-058)', () => {
    it('phải mã hóa nội dung và lưu tin nhắn từ Khách hàng đến Huấn luyện viên khi có gói hợp lệ', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce({ id: mockTrainerId });
      prisma.customer_packages.findMany.mockResolvedValue([mockActivePackage]);
      prisma.message.create.mockResolvedValueOnce({
        id: 'msg-uuid-1',
        cus_id: mockCustomerId,
        trn_id: mockTrainerId,
        sender_type: sender_type_enum.CUSTOMER,
        content: 'enc:gcm:mock:Em đã đến phòng tập',
        attachment_url: null,
        isRead: false,
        sentAt: new Date(),
      });

      const result = await service.sendMessage(mockCustomerId, 'CUSTOMER', {
        partnerId: mockTrainerId,
        content: 'Em đã đến phòng tập',
      });

      expect(encryptionService.encrypt).toHaveBeenCalledWith('Em đã đến phòng tập');
      expect(prisma.message.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          sender_type: sender_type_enum.CUSTOMER,
          content: 'enc:gcm:mock:Em đã đến phòng tập',
        }),
      });
      expect(result.content).toBe('Em đã đến phòng tập');
      expect(result.isMe).toBe(true);
    });

    it('phải ném BadRequestException nếu cả nội dung và tệp đính kèm đều rỗng', async () => {
      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', {
          partnerId: mockTrainerId,
          content: '   ',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('phải ném BadRequestException nếu partnerId bị thiếu hoặc rỗng', async () => {
      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', {
          partnerId: '' as any,
          content: 'Hello Coach',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('phải ném NotFoundException nếu người nhận không tồn tại', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', {
          partnerId: 'non-existent-trainer',
          content: 'Hello',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('BR-114 & BR-115: Kiểm tra ràng buộc gói tập cá nhân & Chế độ chỉ đọc', () => {
    it('[BR-114] phải từ chối nếu Hội viên chưa từng mua gói tập với Huấn luyện viên này', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce({ id: mockTrainerId });
      prisma.customer_packages.findMany.mockResolvedValueOnce([]); // Không có gói nào

      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', {
          partnerId: mockTrainerId,
          content: 'Xin chào HLV',
        }),
      ).rejects.toThrow(
        new ForbiddenException(
          'Members are only permitted to send messages if they hold an active personal training package with this trainer (BR-114).',
        ),
      );
    });

    it('[BR-114] phải từ chối gửi tin nhắn nếu gói tập đã hết số buổi tập (remaining_sessions = 0)', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce({ id: mockTrainerId });
      prisma.customer_packages.findMany.mockResolvedValueOnce([
        {
          ...mockActivePackage,
          remaining_sessions: 0,
        },
      ]);

      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', {
          partnerId: mockTrainerId,
          content: 'Xin chào HLV',
        }),
      ).rejects.toThrow(
        new ForbiddenException(
          'Personal training package has exhausted all sessions. Conversation has transitioned to Read-Only mode (BR-114, BR-115).',
        ),
      );
    });

    it('[BR-115] phải từ chối gửi tin nhắn nếu gói tập đã quá hạn sử dụng (end_date < now)', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce({ id: mockTrainerId });
      prisma.customer_packages.findMany.mockResolvedValueOnce([
        {
          ...mockActivePackage,
          end_date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // Hết hạn 5 ngày trước
        },
      ]);

      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', {
          partnerId: mockTrainerId,
          content: 'Xin chào HLV',
        }),
      ).rejects.toThrow(
        new ForbiddenException(
          'Personal training package with this trainer has expired. Conversation has transitioned to Read-Only mode (BR-114, BR-115).',
        ),
      );
    });

    it('[BR-115] getMessages phải trả về isReadOnly = true và canChat = false khi gói hết hạn', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce({
        id: mockTrainerId,
        fullName: 'HLV Minh Tú',
        accounts: { avatarUrl: null },
      });
      prisma.customer_packages.findMany.mockResolvedValueOnce([
        {
          ...mockActivePackage,
          end_date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        },
      ]);
      prisma.message.findMany.mockResolvedValueOnce([]);

      const result = await service.getMessages(
        mockCustomerId,
        'CUSTOMER',
        mockTrainerId,
      );

      expect(result.canChat).toBe(false);
      expect(result.isReadOnly).toBe(true);
      expect(result.packageInfo.reason).toBe('EXPIRED');
    });
  });

  describe('AC-05: Kiểm soát truy cập và lịch sử tin nhắn (getMessages)', () => {
    it('phải giải mã các tin nhắn và cập nhật isRead = true cho tin nhắn từ đối phương', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce({
        id: mockTrainerId,
        fullName: 'HLV Minh Tú',
        accounts: { avatarUrl: null },
      });
      prisma.customer_packages.findMany.mockResolvedValue([mockActivePackage]);
      prisma.message.updateMany.mockResolvedValueOnce({ count: 3 });
      prisma.message.findMany.mockResolvedValueOnce([
        {
          id: 'm1',
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          sender_type: sender_type_enum.TRAINER,
          content: 'enc:gcm:mock:Chào bạn',
          attachment_url: null,
          isRead: true,
          sentAt: new Date(),
        },
      ]);

      const result = await service.getMessages(
        mockCustomerId,
        'CUSTOMER',
        mockTrainerId,
      );

      expect(result.partner.name).toBe('HLV Minh Tú');
      expect(result.messages).toHaveLength(1);
      expect(result.messages[0].content).toBe('Chào bạn');
      expect(result.messages[0].isMe).toBe(false);
      expect(result.canChat).toBe(true);
      expect(result.isReadOnly).toBe(false);
      expect(prisma.message.updateMany).toHaveBeenCalledWith({
        where: {
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          sender_type: sender_type_enum.TRAINER,
          isRead: false,
        },
        data: { isRead: true },
      });
    });

    it('phải từ chối vai trò Manager xem trộm tin nhắn riêng (BR-073)', async () => {
      await expect(
        service.getMessages('manager-id', 'MANAGER', mockTrainerId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('AC-03: Tải tệp đính kèm (uploadAttachment)', () => {
    it('phải tải tệp lên Cloudinary thành công và trả về secureUrl', async () => {
      const result = await service.uploadAttachment('data:image/png;base64,sample');
      expect(result.secureUrl).toBe('https://res.cloudinary.com/test-image.jpg');
      expect(cloudinaryService.uploadImage).toHaveBeenCalled();
    });

    it('phải ném BadRequestException nếu dữ liệu file rỗng', async () => {
      await expect(service.uploadAttachment('')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
