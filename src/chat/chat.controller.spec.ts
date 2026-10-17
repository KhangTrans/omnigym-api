import { Test, TestingModule } from '@nestjs/testing';
import { ChatController } from './chat.controller';
import { ChatService } from './services/chat.service';
import { ChatGateway } from './chat.gateway';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { JwtPayload } from '../auth/interfaces/auth.interface';

describe('ChatController (UC-29 REST API)', () => {
  let controller: ChatController;
  let chatService: any;

  const mockUser: JwtPayload = {
    sub: '11111111-1111-1111-1111-111111111111',
    email: 'khachhang@omnigym.com',
    fullName: 'Trần Duy Khang',
    role: 'CUSTOMER',
  };

  const mockPartnerId = '22222222-2222-2222-2222-222222222222';

  beforeEach(async () => {
    chatService = {
      getConversations: jest.fn().mockResolvedValue([
        {
          partnerId: mockPartnerId,
          partnerName: 'HLV Minh Tú',
          lastMessage: 'Chào bạn!',
          unreadCount: 0,
        },
      ]),
      getMessages: jest.fn().mockResolvedValue({
        partner: { id: mockPartnerId, name: 'HLV Minh Tú' },
        messages: [],
      }),
      sendMessage: jest.fn().mockResolvedValue({
        id: 'msg-1',
        content: 'Tin nhắn mẫu',
        isMe: true,
      }),
      markAsRead: jest.fn().mockResolvedValue({ updatedCount: 1 }),
      uploadAttachment: jest
        .fn()
        .mockResolvedValue({ secureUrl: 'https://cloudinary.com/test.png' }),
    };

    const mockChatGateway = {
      broadcastNewMessage: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChatController],
      providers: [
        {
          provide: ChatService,
          useValue: chatService,
        },
        {
          provide: ChatGateway,
          useValue: mockChatGateway,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ChatController>(ChatController);
  });

  it('nên được khởi tạo thành công', () => {
    expect(controller).toBeDefined();
  });

  it('GET /chat/conversations: phải gọi chatService.getConversations với ID và Role của CurrentUser', async () => {
    const result = await controller.getConversations(mockUser);
    expect(chatService.getConversations).toHaveBeenCalledWith(
      mockUser.sub,
      mockUser.role,
    );
    expect(result).toHaveLength(1);
    expect(result[0].partnerName).toBe('HLV Minh Tú');
  });

  it('GET /chat/messages/:partnerId: phải gọi chatService.getMessages', async () => {
    const result = await controller.getMessages(mockUser, mockPartnerId, 30);
    expect(chatService.getMessages).toHaveBeenCalledWith(
      mockUser.sub,
      mockUser.role,
      mockPartnerId,
      30,
    );
    expect(result.partner.name).toBe('HLV Minh Tú');
  });

  it('POST /chat/send: phải gọi chatService.sendMessage với DTO hợp lệ', async () => {
    const dto = { partnerId: mockPartnerId, content: 'Tin nhắn mẫu' };
    const result = await controller.sendMessage(mockUser, dto);
    expect(chatService.sendMessage).toHaveBeenCalledWith(
      mockUser.sub,
      mockUser.role,
      dto,
    );
    expect(result.content).toBe('Tin nhắn mẫu');
  });

  it('PATCH /chat/mark-read/:partnerId: phải gọi chatService.markAsRead', async () => {
    const result = await controller.markAsRead(mockUser, mockPartnerId);
    expect(chatService.markAsRead).toHaveBeenCalledWith(
      mockUser.sub,
      mockUser.role,
      mockPartnerId,
    );
    expect(result.updatedCount).toBe(1);
  });

  it('POST /chat/upload-attachment: phải gọi chatService.uploadAttachment', async () => {
    const dto = { fileData: 'data:image/png;base64,123' };
    const result = await controller.uploadAttachment(dto);
    expect(chatService.uploadAttachment).toHaveBeenCalledWith(
      dto.fileData,
      undefined,
    );
    expect(result.secureUrl).toBe('https://cloudinary.com/test.png');
  });
});
