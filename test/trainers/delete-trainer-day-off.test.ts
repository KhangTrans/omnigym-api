import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { account_status_enum } from '@prisma/client';

describe('UC-40.6: Delete Register Weekly Day Off (Trainer) (BR-043)', () => {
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
        findUnique: jest.fn(),
        delete: jest.fn(),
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

  it('[DAYOFF_UC40.6_UTCID01] Happy Path: should delete registered day off successfully when >= 12 hours notice (BR-043)', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    // Day off is 5 days in the future (> 12 hours)
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);

    prisma.trainerDayOff.findUnique.mockResolvedValueOnce({
      tdo_id: 'tdo-uuid-valid',
      trainerId: mockTrainerAccountId,
      off_date: futureDate,
    });
    prisma.trainerDayOff.delete.mockResolvedValueOnce({});

    const result = await service.deleteDayOff('tdo-uuid-valid', mockTrainerAccountId);

    expect(result.statusCode).toBe(200);
    expect(result.message).toContain('Day off cancelled successfully');
    expect(prisma.trainerDayOff.delete).toHaveBeenCalledWith({
      where: { tdo_id: 'tdo-uuid-valid' },
    });
  });

  it('[DAYOFF_UC40.6_UTCID02] BR-043: should throw BadRequestException when cancelling within 12 hours of scheduled date start time', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    // Day off start is today at 00:00 (less than 12 hours from now)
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

  it('[DAYOFF_UC40.6_UTCID03] BR-043: should throw BadRequestException when cancelling a day off that is in the past', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    // Past date (e.g. yesterday)
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    pastDate.setHours(0, 0, 0, 0);

    prisma.trainerDayOff.findUnique.mockResolvedValueOnce({
      tdo_id: 'tdo-uuid-past',
      trainerId: mockTrainerAccountId,
      off_date: pastDate,
    });

    await expect(
      service.deleteDayOff('tdo-uuid-past', mockTrainerAccountId),
    ).rejects.toThrow(BadRequestException);
  });

  it('[DAYOFF_UC40.6_UTCID04] Error: should throw NotFoundException when day off record does not exist', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);
    prisma.trainerDayOff.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.deleteDayOff('tdo-uuid-nonexistent', mockTrainerAccountId),
    ).rejects.toThrow(NotFoundException);
  });

  it('[DAYOFF_UC40.6_UTCID05] Security: should throw ForbiddenException when attempting to cancel another trainer\'s day off', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce(mockTrainer);

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);

    prisma.trainerDayOff.findUnique.mockResolvedValueOnce({
      tdo_id: 'tdo-uuid-other',
      trainerId: 'another-trainer-uuid',
      off_date: futureDate,
    });

    await expect(
      service.deleteDayOff('tdo-uuid-other', mockTrainerAccountId),
    ).rejects.toThrow(ForbiddenException);
  });

  it('[DAYOFF_UC40.6_UTCID06] Security: should throw ForbiddenException if trainer account is locked', async () => {
    prisma.trainer.findUnique.mockResolvedValueOnce({
      id: mockTrainerAccountId,
      accounts: { status: account_status_enum.LOCKED },
    });

    await expect(
      service.deleteDayOff('tdo-uuid-1', mockTrainerAccountId),
    ).rejects.toThrow(ForbiddenException);
  });
});
