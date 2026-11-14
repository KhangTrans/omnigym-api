import { Test, TestingModule } from '@nestjs/testing';
import { GymInfoService } from '../../src/gym-info/gym-info.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

describe('UC-52.5: View Trainer Reviews Detail (Staff, Manager, Admin)', () => {
  let service: GymInfoService;
  let prisma: any;

  const mockStaffAccountId = 'mock-staff-acc-uuid';
  const mockReviewId = 'mock-trev-uuid-1';

  beforeEach(async () => {
    prisma = {
      account: {
        findUnique: jest.fn(),
      },
      trainerReview: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      customer_packages: {
        findUnique: jest.fn(),
      },
      package: {
        findUnique: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GymInfoService,
        { provide: NotificationsService, useValue: { createNotification: jest.fn().mockResolvedValue({}) } },
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<GymInfoService>(GymInfoService);
  });

  it('1. Happy path: Should return full review detail with BR-056 quality score and package info', async () => {
    // Mock staff active
    prisma.account.findUnique.mockResolvedValueOnce({
      id: mockStaffAccountId,
      status: 'ACTIVE',
    });

    // Mock review row
    prisma.trainerReview.findUnique.mockResolvedValueOnce({
      trev_id: mockReviewId,
      trainerId: 'trainer-uuid-1',
      customerId: 'customer-uuid-1',
      cpkg_id: 'cpkg-uuid-1',
      pkg_id: null,
      rating: 4,
      comment: 'HLV hướng dẫn nhiệt tình, chuẩn form.',
      reply_comment: 'Cảm ơn bạn nhiều!',
      updated_at: new Date('2026-03-21T10:00:00.000Z'),
      createdAt: new Date('2026-03-20T10:00:00.000Z'),
      trainer: {
        id: 'trainer-uuid-1',
        fullName: 'Nguyễn Văn Huấn',
        specialization: 'Bodybuilding & Hypertrophy',
        accounts: {
          avatarUrl: 'https://cdn.example.com/trainer.png',
          email: 'huan.nguyen@omnigym.com',
          phone: '0912345678',
        },
      },
      customer: {
        id: 'customer-uuid-1',
        fullName: 'Trần Thị Lan',
        customerCode: 'CUS-0012',
        accounts: {
          avatarUrl: 'https://cdn.example.com/customer.png',
          email: 'lan.tran@example.com',
          phone: '0987654321',
        },
      },
    });

    // Mock rolling 12-month reviews for BR-056: [4, 5, 5] -> avg = 4.7
    prisma.trainerReview.findMany.mockResolvedValueOnce([
      { rating: 4 },
      { rating: 5 },
      { rating: 5 },
    ]);

    // Mock cpkg info
    prisma.customer_packages.findUnique.mockResolvedValueOnce({
      cpkg_id: 'cpkg-uuid-1',
      packages: {
        id: 'pkg-uuid-1',
        name: 'Gói Huấn Luyện Cá Nhân 1-on-1 (30 Buổi)',
        type: 'PT',
      },
    });

    const result = await service.getStaffTrainerReviewDetail(mockReviewId, mockStaffAccountId);

    expect(result.statusCode).toBe(200);
    expect(result.data.id).toBe(mockReviewId);
    expect(result.data.rating).toBe(4);
    expect(result.data.comment).toBe('HLV hướng dẫn nhiệt tình, chuẩn form.');
    expect(result.data.replyComment).toBe('Cảm ơn bạn nhiều!');
    expect(result.data.status).toBe('Replied');
    expect(result.data.hasReply).toBe(true);

    // Verify BR-056 Quality score: (4 + 5 + 5) / 3 = 4.666 -> 4.7
    expect(result.data.trainer.qualityScore).toBe(4.7);
    expect(result.data.trainer.name).toBe('Nguyễn Văn Huấn');
    expect(result.data.client.code).toBe('CUS-0012');
    expect(result.data.package?.name).toBe('Gói Huấn Luyện Cá Nhân 1-on-1 (30 Buổi)');
  });

  it('2. Should throw NotFoundException (EX-01) if review record does not exist', async () => {
    prisma.account.findUnique.mockResolvedValueOnce({
      id: mockStaffAccountId,
      status: 'ACTIVE',
    });

    prisma.trainerReview.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.getStaffTrainerReviewDetail('non-existent-id', mockStaffAccountId),
    ).rejects.toThrow(NotFoundException);
  });

  it('3. Should throw ForbiddenException if staff account is suspended/locked', async () => {
    prisma.account.findUnique.mockResolvedValueOnce({
      id: mockStaffAccountId,
      status: 'LOCKED',
    });

    await expect(
      service.getStaffTrainerReviewDetail(mockReviewId, mockStaffAccountId),
    ).rejects.toThrow(ForbiddenException);
  });

  it('4. Edge case: Should default qualityScore to 5.0 and status to Pending Reply if no rolling reviews or replies exist', async () => {
    prisma.account.findUnique.mockResolvedValueOnce({
      id: mockStaffAccountId,
      status: 'ACTIVE',
    });

    prisma.trainerReview.findUnique.mockResolvedValueOnce({
      trev_id: mockReviewId,
      trainerId: 'trainer-uuid-2',
      customerId: 'customer-uuid-2',
      cpkg_id: null,
      pkg_id: null,
      rating: 2,
      comment: 'HLV thường xuyên hủy lịch hẹn.',
      reply_comment: null,
      updated_at: null,
      createdAt: new Date('2026-03-22T08:00:00.000Z'),
      trainer: {
        id: 'trainer-uuid-2',
        fullName: 'Phạm Minh Tuấn',
        specialization: null,
        accounts: null,
      },
      customer: {
        id: 'customer-uuid-2',
        fullName: 'Lê Văn An',
        customerCode: 'CUS-0099',
        accounts: null,
      },
    });

    // Empty rolling reviews
    prisma.trainerReview.findMany.mockResolvedValueOnce([]);

    const result = await service.getStaffTrainerReviewDetail(mockReviewId, mockStaffAccountId);

    expect(result.statusCode).toBe(200);
    expect(result.data.trainer.qualityScore).toBe(5.0);
    expect(result.data.status).toBe('Pending Reply');
    expect(result.data.hasReply).toBe(false);
    expect(result.data.replyComment).toBeNull();
    expect(result.data.package).toBeNull();
  });
});
