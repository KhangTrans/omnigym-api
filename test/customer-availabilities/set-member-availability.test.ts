import { Test, TestingModule } from '@nestjs/testing';
import { CustomerAvailabilitiesService } from '../../src/customer-availabilities/customer-availabilities.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { SetAvailabilityDto } from '../../src/customer-availabilities/dto/set-availability.dto';

describe('UC-14.2: Set Member Availability (CustomerAvailabilitiesService)', () => {
  let service: CustomerAvailabilitiesService;
  let prisma: any;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      customer: {
        findUnique: jest.fn(),
      },
      workoutSession: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      customer_packages: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      customerAvailability: {
        count: jest.fn().mockResolvedValue(0),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'avail-1',
            customerId: 'cus-uuid-1',
            dayOfWeek: 1,
            startTime: '07:00',
            endTime: '08:30',
            slotNumber: 1,
            isRecurring: true,
          },
        ]),
      },
      $transaction: jest.fn().mockImplementation(async (callback) => {
        return callback(prisma);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerAvailabilitiesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<CustomerAvailabilitiesService>(
      CustomerAvailabilitiesService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('[AVAILABILITY_UC14.2_UTCID01] should save weekly member availability slots after completing health assessment', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: 'cus-uuid-1',
      fullName: 'Nguyen Van A',
      health_notes: JSON.stringify({
        medicalHistory: 'Không có bệnh lý nền',
        fitnessGoals: 'Tăng cơ giảm mỡ',
      }),
    });

    const dto: SetAvailabilityDto = {
      slots: [
        {
          dayOfWeek: 1,
          startTime: '07:00',
          endTime: '08:30',
        },
        {
          dayOfWeek: 3,
          startTime: '08:30',
          endTime: '10:00',
        },
      ],
    };

    const result = await service.setMyAvailability('cus-uuid-1', dto);

    expect(prisma.customer.findUnique).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(result.data.length).toBe(1);
    expect(result.totalSlots).toBe(1);
  });

  it('[AVAILABILITY_UC14.2_UTCID02] should throw NotFoundException when customer record does not exist', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);

    const dto: SetAvailabilityDto = { slots: [] };
    await expect(service.setMyAvailability('non-existent-id', dto)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('[AVAILABILITY_UC14.2_UTCID03] should throw BadRequestException when customer has active PT package and existing availability slots (BR-92)', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: 'cus-uuid-locked',
      fullName: 'Tran Van Locked',
      health_notes: null,
    });
    prisma.customerAvailability.count.mockResolvedValueOnce(2);
    prisma.customer_packages.findFirst.mockResolvedValueOnce({
      cpkg_id: 'cpkg-active-1',
      remaining_sessions: 10,
      total_sessions: 12,
      end_date: new Date('2026-12-31'),
      packages: { name: 'PT 12 Sessions' },
      trainers: { fullName: 'Coach Nam' },
    });

    const dto: SetAvailabilityDto = {
      slots: [
        {
          dayOfWeek: 1,
          startTime: '07:00',
          endTime: '08:30',
        },
      ],
    };

    await expect(
      service.setMyAvailability('cus-uuid-locked', dto),
    ).rejects.toThrow(BadRequestException);
  });

  it('[AVAILABILITY_UC14.2_UTCID04] should throw BadRequestException when slot startTime is greater than or equal to endTime', async () => {
    prisma.customer.findUnique.mockResolvedValue({
      id: 'cus-uuid-1',
      fullName: 'Nguyen Van A',
      health_notes: JSON.stringify({
        medicalHistory: 'Khỏe mạnh',
        fitnessGoals: 'Giảm cân',
      }),
    });

    const dto: SetAvailabilityDto = {
      slots: [
        {
          dayOfWeek: 1,
          startTime: '10:00',
          endTime: '09:00',
        },
      ],
    };

    await expect(service.setMyAvailability('cus-uuid-1', dto)).rejects.toThrow(
      BadRequestException,
    );
  });
});
