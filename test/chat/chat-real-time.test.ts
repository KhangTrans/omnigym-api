import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { customer_package_status_enum, sender_type_enum } from '@prisma/client';
import { ChatService } from '../../src/chat/services/chat.service';
import { ChatEncryptionService } from '../../src/chat/services/chat-encryption.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { SendMessageDto } from '../../src/chat/dto/send-message.dto';

describe('UC-29: Real-time Chat (ChatService)', () => {
  let service: ChatService;
  let encryptionService: ChatEncryptionService;
  let prisma: any;
  let cloudinaryService: any;

  const mockCustomerId = '11111111-1111-1111-1111-111111111111';
  const mockTrainerId = '22222222-2222-2222-2222-222222222222';
  const mockMessageId = '33333333-3333-3333-3333-333333333333';
  const mockPackageId = '44444444-4444-4444-4444-444444444444';

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer_packages: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      message: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: mockMessageId,
            ...data,
            sentAt: new Date(),
          }),
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      trainer: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      customer: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
      },
    };

    cloudinaryService = {
      uploadImage: jest
        .fn()
        .mockResolvedValue('https://res.cloudinary.com/omnigym/chat/test.png'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        ChatEncryptionService,
        {
          provide: ConfigService,
          useValue: {
            get: jest
              .fn()
              .mockReturnValue('test-encryption-key-for-unit-testing-32b'),
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: cloudinaryService },
      ],
    }).compile();

    service = module.get<ChatService>(ChatService);
    encryptionService = module.get<ChatEncryptionService>(ChatEncryptionService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('checkPackageEligibility & getConversations (BR-073, BR-114, BR-115)', () => {
    it('[CHAT_UC29_UTCID01] should return active chat status when customer holds an active PT package (BR-114)', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);

      prisma.message.findMany.mockResolvedValueOnce([{ trn_id: mockTrainerId }]);
      prisma.customer_packages.findMany
        .mockResolvedValueOnce([{ trn_id: mockTrainerId }])
        .mockResolvedValueOnce([
          {
            cpkg_id: mockPackageId,
            cus_id: mockCustomerId,
            trn_id: mockTrainerId,
            status: customer_package_status_enum.ACTIVE,
            remaining_sessions: 10,
            end_date: futureDate,
          },
        ]);

      prisma.trainer.findMany.mockResolvedValueOnce([
        {
          id: mockTrainerId,
          fullName: 'Coach John',
          specialization: 'Fitness & Bodybuilding',
          accounts: { avatarUrl: 'https://example.com/avatar.jpg' },
        },
      ]);

      const result = await service.getConversations(mockCustomerId, 'CUSTOMER');

      expect(result).toHaveLength(1);
      expect(result[0].partnerId).toBe(mockTrainerId);
      expect(result[0].canChat).toBe(true);
      expect(result[0].isReadOnly).toBe(false);
      expect(result[0].packageStatus).toBe('ACTIVE');
    });

    it('[CHAT_UC29_UTCID02] should return read-only status with EXPIRED when package end date has passed (BR-114, BR-115)', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 5);

      prisma.message.findMany.mockResolvedValueOnce([{ trn_id: mockTrainerId }]);
      prisma.customer_packages.findMany
        .mockResolvedValueOnce([{ trn_id: mockTrainerId }])
        .mockResolvedValueOnce([
          {
            cpkg_id: mockPackageId,
            cus_id: mockCustomerId,
            trn_id: mockTrainerId,
            status: customer_package_status_enum.ACTIVE,
            remaining_sessions: 5,
            end_date: pastDate,
          },
        ]);

      prisma.trainer.findMany.mockResolvedValueOnce([
        {
          id: mockTrainerId,
          fullName: 'Coach John',
          specialization: 'Fitness',
          accounts: { avatarUrl: null },
        },
      ]);

      const result = await service.getConversations(mockCustomerId, 'CUSTOMER');

      expect(result).toHaveLength(1);
      expect(result[0].canChat).toBe(false);
      expect(result[0].isReadOnly).toBe(true);
      expect(result[0].packageStatus).toBe('EXPIRED');
    });

    it('[CHAT_UC29_UTCID03] should return read-only status with NO_REMAINING_SESSIONS when sessions reach 0 (BR-114, BR-115)', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);

      prisma.message.findMany.mockResolvedValueOnce([{ trn_id: mockTrainerId }]);
      prisma.customer_packages.findMany
        .mockResolvedValueOnce([{ trn_id: mockTrainerId }])
        .mockResolvedValueOnce([
          {
            cpkg_id: mockPackageId,
            cus_id: mockCustomerId,
            trn_id: mockTrainerId,
            status: customer_package_status_enum.ACTIVE,
            remaining_sessions: 0,
            end_date: futureDate,
          },
        ]);

      prisma.trainer.findMany.mockResolvedValueOnce([
        {
          id: mockTrainerId,
          fullName: 'Coach John',
          specialization: 'Fitness',
          accounts: { avatarUrl: null },
        },
      ]);

      const result = await service.getConversations(mockCustomerId, 'CUSTOMER');

      expect(result).toHaveLength(1);
      expect(result[0].canChat).toBe(false);
      expect(result[0].isReadOnly).toBe(true);
      expect(result[0].packageStatus).toBe('NO_REMAINING_SESSIONS');
    });

    it('[CHAT_UC29_UTCID04] should return trainer conversations correctly with member details (BR-073)', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 20);

      prisma.message.findMany.mockResolvedValueOnce([{ cus_id: mockCustomerId }]);
      prisma.customer_packages.findMany
        .mockResolvedValueOnce([{ cus_id: mockCustomerId }])
        .mockResolvedValueOnce([
          {
            cpkg_id: mockPackageId,
            cus_id: mockCustomerId,
            trn_id: mockTrainerId,
            status: customer_package_status_enum.ACTIVE,
            remaining_sessions: 8,
            end_date: futureDate,
          },
        ]);

      prisma.customer.findMany.mockResolvedValueOnce([
        {
          id: mockCustomerId,
          customerCode: 'CUS-001',
          fullName: 'Alice Smith',
          accounts: { avatarUrl: 'https://example.com/alice.jpg' },
        },
      ]);

      const result = await service.getConversations(mockTrainerId, 'TRAINER');

      expect(result).toHaveLength(1);
      expect(result[0].partnerId).toBe(mockCustomerId);
      expect(result[0].partnerName).toBe('Alice Smith');
      expect(result[0].partnerRole).toBe('CUSTOMER');
      expect(result[0].canChat).toBe(true);
      expect(result[0].isReadOnly).toBe(false);
    });

    it('[CHAT_UC29_UTCID05] should reject getConversations when user role is unauthorized (BR-073)', async () => {
      await expect(
        service.getConversations('staff-id', 'STAFF'),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.getConversations('manager-id', 'MANAGER'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getMessages (BR-058, BR-114, BR-115)', () => {
    it('[CHAT_UC29_UTCID06] should decrypt messages, mark unread as read, and return package info (BR-058)', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 15);

      prisma.trainer.findUnique.mockResolvedValueOnce({
        id: mockTrainerId,
        fullName: 'Coach John',
        accounts: { avatarUrl: null },
      });

      const encryptedText = encryptionService.encrypt('Hello, welcome to OmniGym!');

      prisma.message.findMany.mockResolvedValueOnce([
        {
          id: 'msg-1',
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          sender_type: sender_type_enum.TRAINER,
          content: encryptedText,
          attachment_url: null,
          isRead: false,
          sentAt: new Date(),
        },
      ]);

      prisma.customer_packages.findMany.mockResolvedValueOnce([
        {
          cpkg_id: mockPackageId,
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          status: customer_package_status_enum.ACTIVE,
          remaining_sessions: 5,
          end_date: futureDate,
        },
      ]);

      const result = await service.getMessages(
        mockCustomerId,
        'CUSTOMER',
        mockTrainerId,
      );

      expect(prisma.message.updateMany).toHaveBeenCalledWith({
        where: {
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          sender_type: sender_type_enum.TRAINER,
          isRead: false,
        },
        data: { isRead: true },
      });

      expect(result.partner.id).toBe(mockTrainerId);
      expect(result.canChat).toBe(true);
      expect(result.isReadOnly).toBe(false);
      expect(result.messages).toHaveLength(1);
      expect(result.messages[0].content).toBe('Hello, welcome to OmniGym!');
      expect(result.messages[0].isMe).toBe(false);
    });

    it('[CHAT_UC29_UTCID07] should throw NotFoundException when partner does not exist', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.getMessages(mockCustomerId, 'CUSTOMER', mockTrainerId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('sendMessage (BR-058, BR-114, BR-115)', () => {
    const validDto: SendMessageDto = {
      partnerId: mockTrainerId,
      content: 'Can we schedule a session tomorrow?',
    };

    it('[CHAT_UC29_UTCID08] should encrypt message and persist when customer has active PT package (BR-058, BR-114)', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 20);

      prisma.trainer.findUnique.mockResolvedValueOnce({ id: mockTrainerId });
      prisma.customer_packages.findMany.mockResolvedValueOnce([
        {
          cpkg_id: mockPackageId,
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          status: customer_package_status_enum.ACTIVE,
          remaining_sessions: 6,
          end_date: futureDate,
        },
      ]);

      const result = await service.sendMessage(
        mockCustomerId,
        'CUSTOMER',
        validDto,
      );

      expect(result.content).toBe('Can we schedule a session tomorrow?');
      expect(result.isMe).toBe(true);

      expect(prisma.message.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          sender_type: sender_type_enum.CUSTOMER,
          content: expect.stringMatching(/^enc:gcm:/),
          isRead: false,
        }),
      });
    });

    it('[CHAT_UC29_UTCID09] should throw ForbiddenException when customer has NO package with trainer (BR-114)', async () => {
      prisma.trainer.findUnique.mockResolvedValueOnce({ id: mockTrainerId });
      prisma.customer_packages.findMany.mockResolvedValueOnce([]); // No packages

      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', validDto),
      ).rejects.toThrow(
        new ForbiddenException(
          'Members are only permitted to send messages if they hold an active personal training package with this trainer (BR-114).',
        ),
      );
    });

    it('[CHAT_UC29_UTCID10] should throw ForbiddenException when package has 0 remaining sessions (BR-114, BR-115)', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);

      prisma.trainer.findUnique.mockResolvedValueOnce({ id: mockTrainerId });
      prisma.customer_packages.findMany.mockResolvedValueOnce([
        {
          cpkg_id: mockPackageId,
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          status: customer_package_status_enum.ACTIVE,
          remaining_sessions: 0,
          end_date: futureDate,
        },
      ]);

      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', validDto),
      ).rejects.toThrow(
        new ForbiddenException(
          'Personal training package has exhausted all sessions. Conversation has transitioned to Read-Only mode (BR-114, BR-115).',
        ),
      );
    });

    it('[CHAT_UC29_UTCID11] should throw ForbiddenException when package has expired end_date (BR-114, BR-115)', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 3);

      prisma.trainer.findUnique.mockResolvedValueOnce({ id: mockTrainerId });
      prisma.customer_packages.findMany.mockResolvedValueOnce([
        {
          cpkg_id: mockPackageId,
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          status: customer_package_status_enum.ACTIVE,
          remaining_sessions: 4,
          end_date: pastDate,
        },
      ]);

      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', validDto),
      ).rejects.toThrow(
        new ForbiddenException(
          'Personal training package with this trainer has expired. Conversation has transitioned to Read-Only mode (BR-114, BR-115).',
        ),
      );
    });

    it('[CHAT_UC29_UTCID12] should throw ForbiddenException when trainer attempts to send into read-only conversation (BR-115)', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      prisma.customer.findUnique.mockResolvedValueOnce({ id: mockCustomerId });
      prisma.customer_packages.findMany.mockResolvedValueOnce([
        {
          cpkg_id: mockPackageId,
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          status: customer_package_status_enum.EXPIRED,
          remaining_sessions: 0,
          end_date: pastDate,
        },
      ]);

      await expect(
        service.sendMessage(mockTrainerId, 'TRAINER', {
          partnerId: mockCustomerId,
          content: 'Hello client',
        }),
      ).rejects.toThrow(
        new ForbiddenException(
          'Member package has ended or expired. Conversation is currently in Read-Only mode (BR-115).',
        ),
      );
    });

    it('[CHAT_UC29_UTCID13] should throw BadRequestException when content and attachment are both empty', async () => {
      await expect(
        service.sendMessage(mockCustomerId, 'CUSTOMER', {
          partnerId: mockTrainerId,
          content: '   ',
          attachmentUrl: '',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('markAsRead & uploadAttachment (BR-058)', () => {
    it('[CHAT_UC29_UTCID14] should mark messages from trainer as read', async () => {
      const result = await service.markAsRead(
        mockCustomerId,
        'CUSTOMER',
        mockTrainerId,
      );

      expect(prisma.message.updateMany).toHaveBeenCalledWith({
        where: {
          cus_id: mockCustomerId,
          trn_id: mockTrainerId,
          sender_type: sender_type_enum.TRAINER,
          isRead: false,
        },
        data: { isRead: true },
      });
      expect(result.updatedCount).toBe(1);
    });

    it('[CHAT_UC29_UTCID15] should upload base64 attachment to Cloudinary successfully', async () => {
      const result = await service.uploadAttachment(
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA...',
        'omnigym/chat',
      );

      expect(cloudinaryService.uploadImage).toHaveBeenCalledWith(
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA...',
        'omnigym/chat',
      );
      expect(result.secureUrl).toBe(
        'https://res.cloudinary.com/omnigym/chat/test.png',
      );
    });
  });
});
