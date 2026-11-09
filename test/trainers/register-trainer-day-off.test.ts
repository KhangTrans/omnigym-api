import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  account_status_enum,
  dayoff_status_enum,
  session_status_enum,
} from '@prisma/client';

describe('UC-40.1: Register Day Off (Trainer) (BR-094, BR-106, BR-095, BR-043)', () => {
  let service: TrainersService;
  let prisma: any;

  const mockTrainerAccountId = 'trainer-acc-uuid-1';
  const mockTrainer = {
    id: mockTrainerAccountId,
    accounts: {
      id: mockTrainerAccountId,
      status: account_status_enum.ACTIVE,
    },
  };

  beforeEach(async () => {
    prisma = {
      trainer: {
        findUnique: jest.fn(),
      },
      trainerDayOff: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
      workoutSession: {
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: CloudinaryService,
          useValue: {},
        },
        {
          provide: MailService,
          useValue: { sendMail: jest.fn() },
        },
        {
          provide: RedisService,
          useValue: { get: jest.fn(), set: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  it('1. Happy Path: Should register day off when >= 7 days advance notice and no conflicting sessions (BR-094, BR-106)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    // Future date 10 days ahead
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 10);
    const dateStr = futureDate.toISOString().split('T')[0];

    // No duplicate day off
    prisma.trainerDayOff.findFirst.mockResolvedValueOnce(null);

    // No conflicting scheduled sessions on that day
    prisma.workoutSession.findMany.mockResolvedValueOnce([]);

    prisma.trainerDayOff.create.mockResolvedValueOnce({
      tdo_id: 'tdo-uuid-new',
      trainerId: mockTrainerAccountId,
      dayOfWeek: null,
      off_date: new Date(dateStr),
      reason: 'Personal time off and recovery',
      status: dayoff_status_enum.APPROVED,
    });

    const result = await service.registerDayOff(
      {
        offDate: dateStr,
        reason: 'Personal time off and recovery',
      },
      mockTrainerAccountId,
    );

    expect(result.statusCode).toBe(201);
    expect(result.data.offDate).toBe(dateStr);
    expect(result.data.status).toBe(dayoff_status_enum.APPROVED);
    expect(prisma.trainerDayOff.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        trainerId: mockTrainerAccountId,
        dayOfWeek: null,
        reason: 'Personal time off and recovery',
        status: dayoff_status_enum.APPROVED,
      }),
    });
  });

  it('2. EX-01: Should throw BadRequestException when registration is submitted less than 7 days in advance (BR-094)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    // Effective date only 3 days in the future
    const nearDate = new Date();
    nearDate.setDate(nearDate.getDate() + 3);
    const dateStr = nearDate.toISOString().split('T')[0];

    await expect(
      service.registerDayOff(
        {
          offDate: dateStr,
        },
        mockTrainerAccountId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('3. EX-02: Should throw ConflictException when scheduled sessions exist on proposed day off (BR-106)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    // Date 14 days in the future
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 14);
    const dateStr = futureDate.toISOString().split('T')[0];

    // No duplicate day off
    prisma.trainerDayOff.findFirst.mockResolvedValueOnce(null);

    // Mock existing scheduled session on that exact day
    prisma.workoutSession.findMany.mockResolvedValueOnce([
      {
        sess_id: 'session-uuid-1',
        startTime: futureDate,
        status: session_status_enum.SCHEDULED,
        customers: { fullName: 'Trần Thị Lan', customerCode: 'CUS-0012' },
      },
    ]);

    await expect(
      service.registerDayOff(
        {
          offDate: dateStr,
        },
        mockTrainerAccountId,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('4. EX-03: Should throw ConflictException when day off on this date is already registered', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 10);
    const dateStr = futureDate.toISOString().split('T')[0];

    // Already registered day off
    prisma.trainerDayOff.findFirst.mockResolvedValueOnce({
      tdo_id: 'existing-tdo-1',
      off_date: new Date(dateStr),
    });

    await expect(
      service.registerDayOff(
        {
          offDate: dateStr,
        },
        mockTrainerAccountId,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('5. Should get registered days off and history successfully', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    prisma.trainerDayOff.findMany.mockResolvedValueOnce([
      {
        tdo_id: 'tdo-uuid-1',
        trainerId: mockTrainerAccountId,
        dayOfWeek: null,
        off_date: new Date('2026-11-20'),
        reason: 'Recovery',
        status: dayoff_status_enum.APPROVED,
      },
    ]);

    const result = await service.getMyDaysOff(mockTrainerAccountId);

    expect(result.statusCode).toBe(200);
    expect(result.data.daysOffHistory.length).toBe(1);
    expect(result.data.daysOffHistory[0].offDate).toBe('2026-11-20');
  });

  it('6. Should delete registered day off successfully when >= 12 hours notice (BR-043)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);

    prisma.trainerDayOff.findUnique.mockResolvedValueOnce({
      tdo_id: 'tdo-uuid-1',
      trainerId: mockTrainerAccountId,
      off_date: futureDate,
    });
    prisma.trainerDayOff.delete.mockResolvedValueOnce({});

    const result = await service.deleteDayOff('tdo-uuid-1', mockTrainerAccountId);

    expect(result.statusCode).toBe(200);
    expect(prisma.trainerDayOff.delete).toHaveBeenCalledWith({
      where: { tdo_id: 'tdo-uuid-1' },
    });
  });

  it('7. Should throw BadRequestException when cancelling day off within 12 hours of the date (BR-043)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    // Day off is today or already started (< 12 hours)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    prisma.trainerDayOff.findUnique.mockResolvedValueOnce({
      tdo_id: 'tdo-uuid-urgent',
      trainerId: mockTrainerAccountId,
      off_date: today,
    });

    await expect(
      service.deleteDayOff('tdo-uuid-urgent', mockTrainerAccountId),
    ).rejects.toThrow(BadRequestException);
  });

  it('8. Should throw ForbiddenException if trainer account is locked', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      id: mockTrainerAccountId,
      accounts: { status: account_status_enum.LOCKED },
    });

    await expect(
      service.getMyDaysOff(mockTrainerAccountId),
    ).rejects.toThrow(ForbiddenException);
  });
});
