import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ChatEncryptionService } from './chat-encryption.service';

describe('ChatEncryptionService (UC-29 / BR-058)', () => {
  let service: ChatEncryptionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatEncryptionService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'CHAT_ENCRYPTION_KEY') {
                return 'test-super-secret-key-32-chars-long!';
              }
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<ChatEncryptionService>(ChatEncryptionService);
  });

  it('nên được khởi tạo thành công', () => {
    expect(service).toBeDefined();
  });

  describe('Mã hóa và giải mã AES-256-GCM (BR-058)', () => {
    it('phải mã hóa chuỗi văn bản thành chuỗi có tiền tố enc:gcm: kèm IV và Auth Tag', () => {
      const plainText = 'Chào HLV, hôm nay tôi muốn tập nhóm cơ ngực và bắp tay.';
      const encrypted = service.encrypt(plainText);

      expect(encrypted).toBeDefined();
      expect(encrypted).not.toEqual(plainText);
      expect(encrypted.startsWith('enc:gcm:')).toBe(true);

      const parts = encrypted.slice('enc:gcm:'.length).split(':');
      expect(parts.length).toBe(3); // iv, authTag, ciphertext
    });

    it('phải giải mã chính xác chuỗi đã mã hóa về nội dung gốc', () => {
      const originalText = 'Thực đơn hôm nay: 200g ức gà, 150g cơm gạo lứt, bông cải xanh.';
      const encrypted = service.encrypt(originalText);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toEqual(originalText);
    });

    it('phải hỗ trợ giải mã các ký tự tiếng Việt có dấu và ký tự đặc biệt', () => {
      const vietnameseText = 'Huấn luyện viên Nguyễn Văn A đã kiểm tra chỉ số InBody: Giảm 2.5% mỡ! 🎉💪';
      const encrypted = service.encrypt(vietnameseText);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toEqual(vietnameseText);
    });

    it('phải trả về nguyên vẹn nếu đầu vào là chuỗi rỗng', () => {
      expect(service.encrypt('')).toBe('');
      expect(service.decrypt('')).toBe('');
    });

    it('phải tương thích ngược với dữ liệu cũ chưa mã hóa (plain text)', () => {
      const legacyPlainText = 'Tin nhắn cũ chưa từng được mã hóa';
      const result = service.decrypt(legacyPlainText);

      expect(result).toBe(legacyPlainText);
    });

    it('phải xử lý an toàn khi chuỗi mã hóa bị chỉnh sửa hoặc sai định dạng', () => {
      const corruptedCipher = 'enc:gcm:invalidiv:invalidtag:invaliddata';
      const result = service.decrypt(corruptedCipher);

      // Không làm crash ứng dụng, trả về chuỗi gốc
      expect(result).toBe(corruptedCipher);
    });
  });
});
