import { Test, TestingModule } from '@nestjs/testing';
import { TrainersService } from '../../src/trainers/trainers.service';
import { NotificationsService } from '../../src/notifications/notifications.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { MailService } from '../../src/mail/mail.service';
import { RedisService } from '../../src/redis/redis.service';
import { BadRequestException, ConflictException, Logger } from '@nestjs/common';
import { RegisterTrainerDto } from '../../src/trainers/dto/register-trainer.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  trainer_tier_enum,
  trainer_status_enum,
  cert_status_enum,
} from '@prisma/client';

describe('UC-11: Register To Become a Trainer (TrainersService)', () => {
  let service: TrainersService;
  let prisma: any;
  let redisService: any;
  let cloudinaryService: any;
  let mailService: any;

  const validDto: RegisterTrainerDto = {
    fullName: 'Trần Văn Mạnh',
    email: 'manh.tran@omnigym.com',
    phone: '0912345678',
    password: 'Password@123',
    specialization: 'MUSCLE_GAIN,FAT_LOSS',
    bio: 'Certified gym enthusiast applying for trainer role.',
    experience_years: 4,
    identity_number: '079201009999',
    otp: '123456',
    certificates: [
      {
        certificate_name: 'NASM Certified Personal Trainer',
        issuingOrg: 'NASM',
        certificate_url: 'https://res.cloudinary.com/nasm.pdf',
        issueDate: '2023-01-15',
        expiryDate: '2027-01-15',
      },
    ],
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      account: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn().mockImplementation(async (callback) => {
        const tx = {
          account: {
            create: jest.fn().mockResolvedValue({
              id: 'new-trainer-acc-id',
              email: validDto.email,
              phone: validDto.phone,
              avatarUrl: null,
              status: 'ACTIVE',
            }),
          },
          trainer: {
            create: jest.fn().mockResolvedValue({
              id: 'new-trainer-acc-id',
              fullName: validDto.fullName,
              specialization: validDto.specialization,
              trainerTier: trainer_tier_enum.SENIOR,
              approval_status: trainer_status_enum.PENDING,
              ratingAvg: 5.0,
            }),
          },
          trainerCertificate: {
            createMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
        };
        return callback(tx);
      }),
    };

    redisService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key.includes('verified')) return null;
        if (key.includes('otp')) return '123456';
        return null;
      }),
      del: jest.fn().mockResolvedValue(true),
    };

    cloudinaryService = {
      uploadImage: jest
        .fn()
        .mockResolvedValue('https://res.cloudinary.com/uploaded.jpg'),
    };

    mailService = {
      sendTrainerApplicationConfirmationMail: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        {
          provide: NotificationsService,
          useValue: {
            createNotification: jest.fn().mockResolvedValue({}),
            notifyMilestoneReviewCompleted: jest.fn().mockResolvedValue({}),
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: CloudinaryService, useValue: cloudinaryService },
        { provide: MailService, useValue: mailService },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // UTCID01: Normal Flow - Register trainer successfully with valid info and certificates (BR-013, BR-014)
  it('[TRAINER_UC11_UTCID01] should submit trainer application successfully with PENDING status and send confirmation email', async () => {
    const result = await service.registerTrainer(validDto);

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(
      mailService.sendTrainerApplicationConfirmationMail,
    ).toHaveBeenCalledWith(validDto.email, validDto.fullName);
    expect(result.data.trainerId).toBe('new-trainer-acc-id');
    expect(result.data.approval_status).toBe(trainer_status_enum.PENDING);
  });

  // UTCID02: Abnormal Flow - Email already registered by another user (EX-03)
  it('[TRAINER_UC11_UTCID02] should throw ConflictException when email is already registered in the system', async () => {
    prisma.account.findUnique.mockResolvedValueOnce({
      id: 'existing-id',
      email: validDto.email,
    });

    await expect(service.registerTrainer(validDto)).rejects.toThrow(
      new ConflictException(
        'This email address is already registered in the system. Please use a different email.',
      ),
    );
  });

  // UTCID03: Abnormal Flow - Phone already in use by another user (EX-03)
  it('[TRAINER_UC11_UTCID03] should throw ConflictException when phone number is already registered in the system', async () => {
    prisma.account.findUnique
      .mockResolvedValueOnce(null) // email not taken
      .mockResolvedValueOnce({ id: 'other-id', phone: validDto.phone }); // phone taken

    await expect(service.registerTrainer(validDto)).rejects.toThrow(
      new ConflictException(
        'This phone number is already registered in the system. Please use a different phone number.',
      ),
    );
  });

  it('should normalize and persist canonical specialization codes', async () => {
    await service.registerTrainer({
      ...validDto,
      specialization: ' muscle_gain, FAT_LOSS, muscle_gain ',
    });

    const transactionCallback = prisma.$transaction.mock.calls[0][0];
    const tx = {
      account: { create: jest.fn().mockResolvedValue({ id: 'trainer-id' }) },
      trainer: {
        create: jest.fn().mockResolvedValue({
          id: 'trainer-id',
          approval_status: trainer_status_enum.PENDING,
        }),
      },
      trainerCertificate: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    await transactionCallback(tx);

    expect(tx.trainer.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          specialization: 'MUSCLE_GAIN,FAT_LOSS',
        }),
      }),
    );
  });

  it('should reject unsupported specialization values', async () => {
    await expect(
      service.registerTrainer({
        ...validDto,
        specialization: 'Yoga, Boxing',
      }),
    ).rejects.toThrow(/Specialization must contain only valid codes/);
  });

  // UTCID04: RegisterTrainerDto validates certificate count (BR-013)
  it('[TRAINER_UC11_UTCID04] RegisterTrainerDto rejects an empty certificate list (BR-013)', async () => {
    const invalidDto = plainToInstance(RegisterTrainerDto, {
      ...validDto,
      certificates: [],
    });

    const errors = await validate(invalidDto);

    expect(
      errors.find((error) => error.property === 'certificates'),
    ).toMatchObject({
      constraints: {
        arrayMinSize:
          'Applicants must upload at least one valid fitness certificate.',
      },
    });
  });

  // UTCID05: Abnormal Flow - Invalid or expired OTP verification code
  it('[TRAINER_UC11_UTCID05] should throw BadRequestException when email verification OTP is incorrect or expired', async () => {
    redisService.get.mockImplementation((key: string) => {
      if (key.includes('otp')) return '654321'; // Mismatched OTP
      return null;
    });

    await expect(service.registerTrainer(validDto)).rejects.toThrow(
      new BadRequestException(
        'Email verification OTP is invalid or has expired.',
      ),
    );
  });
});
