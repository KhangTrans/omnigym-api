import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { KycService } from './kyc.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';

describe('KycService - PII Log Protection', () => {
  let service: KycService;
  let logSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'DIDIT_API_KEY') return 'test-didit-api-key';
      if (key === 'WEBHOOK_BASE_URL') return 'https://api.omnigym.test';
      if (key === 'DIDIT_WORKFLOW_ID') return 'wf-test-123';
      return undefined;
    }),
  };

  const mockPrismaService = {
    trainer: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    account: {
      findUnique: jest.fn(),
    },
  };

  const mockRedisService = {
    get: jest.fn(),
    set: jest.fn(),
  };

  const mockCloudinaryService = {
    uploadImage: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KycService,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: RedisService, useValue: mockRedisService },
        { provide: CloudinaryService, useValue: mockCloudinaryService },
      ],
    }).compile();

    service = module.get<KycService>(KycService);
    const logger = (service as any).logger;
    logSpy = jest.spyOn(logger, 'log').mockImplementation(() => undefined);
    warnSpy = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const collectAllLogs = () =>
    [...logSpy.mock.calls, ...warnSpy.mock.calls, ...errorSpy.mock.calls]
      .flat()
      .map((entry) => String(entry))
      .join('\n');

  it('processWebhook should process eKYC data without logging raw payload, CCCD, images, or plaintext email', async () => {
    const sensitiveCccd = '079201012345';
    const sensitiveEmail = 'nguyen.van.a@example.com';
    const sensitiveName = 'NGUYEN VAN A';
    const frontUrl = 'https://didit.me/private/front-secret-token.jpg';
    const backUrl = 'https://didit.me/private/back-secret-token.jpg';

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 'Approved',
        decision: {
          status: 'Approved',
          id_verification: {
            full_name: sensitiveName,
            personal_number: sensitiveCccd,
            front_image: frontUrl,
            back_image: backUrl,
          },
        },
      }),
    } as Response);

    mockCloudinaryService.uploadImage
      .mockResolvedValueOnce('https://res.cloudinary.com/demo/front.jpg')
      .mockResolvedValueOnce('https://res.cloudinary.com/demo/back.jpg');

    mockPrismaService.account.findUnique.mockResolvedValue({
      trainers: {
        id: '11111111-1111-1111-1111-111111111111',
        approval_status: 'PENDING',
        identity_number: null,
        identity_card_front: null,
        identity_card_back: null,
      },
    });
    mockPrismaService.trainer.update.mockResolvedValue({});

    const result = await service.processWebhook({
      event: 'status.updated',
      session_id: 'sess_abc123',
      status: 'Approved',
      vendor_data: sensitiveEmail,
      data: {
        personal_number: sensitiveCccd,
        full_name: sensitiveName,
        address: '123 Duong Le Loi, Quan 1, TP HCM',
      },
    });

    expect(result).toEqual({
      success: true,
      message: 'Processed eKYC (APPROVED)',
    });
    expect(mockRedisService.set).toHaveBeenCalledTimes(1);
    expect(mockPrismaService.trainer.update).toHaveBeenCalledWith({
      where: { id: '11111111-1111-1111-1111-111111111111' },
      data: {
        identity_number: sensitiveCccd,
        identity_card_front: 'https://res.cloudinary.com/demo/front.jpg',
        identity_card_back: 'https://res.cloudinary.com/demo/back.jpg',
      },
    });

    const allLogs = collectAllLogs();
    expect(allLogs).toContain('sess_abc123');
    expect(allLogs).toContain('ng***@example.com');
    expect(allLogs).not.toContain(sensitiveCccd);
    expect(allLogs).not.toContain(sensitiveEmail);
    expect(allLogs).not.toContain(sensitiveName);
    expect(allLogs).not.toContain('123 Duong Le Loi');
    expect(allLogs).not.toContain(frontUrl);
    expect(allLogs).not.toContain(backUrl);

    fetchSpy.mockRestore();
  });

  it('getKycStatus polling should not log CCCD or plaintext email', async () => {
    const sensitiveCccd = '001200098765';
    const sensitiveEmail = 'trainer.poll@example.com';

    mockRedisService.get.mockResolvedValue(
      JSON.stringify({
        status: 'PENDING',
        sessionId: 'sess_poll_01',
        vendorData: sensitiveEmail,
      }),
    );

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 'Approved',
        personal_number: sensitiveCccd,
      }),
    } as Response);

    mockPrismaService.account.findUnique.mockResolvedValue(null);

    const res = await service.getKycStatus(sensitiveEmail);
    expect(res.status).toBe('APPROVED');
    expect(res.documentNumber).toBe(sensitiveCccd);

    const allLogs = collectAllLogs();
    expect(allLogs).toContain('sess_poll_01');
    expect(allLogs).toContain('tr***@example.com');
    expect(allLogs).not.toContain(sensitiveCccd);
    expect(allLogs).not.toContain(sensitiveEmail);

    fetchSpy.mockRestore();
  });

  it('createSession should not log plaintext email or private redirectUrl', async () => {
    const sensitiveEmail = 'new.trainer@example.com';
    const privateRedirectUrl = 'https://verify.didit.me/session/secret-token-xyz';

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        session_id: 'sess_create_01',
        url: privateRedirectUrl,
      }),
    } as Response);

    const res = await service.createSession({ vendor_data: sensitiveEmail });
    expect(res).toEqual({
      session_id: 'sess_create_01',
      url_redirect: privateRedirectUrl,
    });

    const allLogs = collectAllLogs();
    expect(allLogs).toContain('sess_create_01');
    expect(allLogs).toContain('ne***@example.com');
    expect(allLogs).not.toContain(sensitiveEmail);
    expect(allLogs).not.toContain(privateRedirectUrl);

    fetchSpy.mockRestore();
  });
});
