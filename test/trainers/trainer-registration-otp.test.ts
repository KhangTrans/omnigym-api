import { BadRequestException, ConflictException } from '@nestjs/common';
import { trainer_status_enum } from '@prisma/client';
import { TrainersService } from '../../src/trainers/trainers.service';

describe('Trainer registration OTP', () => {
  let service: TrainersService;
  let prisma: any;
  let mail: any;
  let redis: any;
  const email = 'trainer@example.com';

  beforeEach(() => {
    prisma = { account: { findUnique: jest.fn().mockResolvedValue(null) } };
    mail = { sendOtpMail: jest.fn().mockResolvedValue(true) };
    redis = { set: jest.fn().mockResolvedValue(true), get: jest.fn(), del: jest.fn().mockResolvedValue(true) };
    service = new TrainersService(prisma, mail, {} as any, redis, {} as any);
  });

  it('normalizes email and sends a six-digit OTP stored for five minutes', async () => {
    const result = await service.sendTrainerOtp(' Trainer@Example.com ');
    expect(result.email).toBe(email);
    expect(prisma.account.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { email } }));
    const otp = redis.set.mock.calls[0][1];
    expect(otp).toMatch(/^\d{6}$/);
    expect(redis.set).toHaveBeenCalledWith(`trainer:register:otp:${email}`, otp, 300);
    expect(mail.sendOtpMail).toHaveBeenCalledWith(email, otp);
  });

  it('rejects invalid email before querying the account', async () => {
    await expect(service.sendTrainerOtp('bad-email')).rejects.toThrow(BadRequestException);
    expect(prisma.account.findUnique).not.toHaveBeenCalled();
  });

  it.each([trainer_status_enum.REJECTED, trainer_status_enum.PENDING, trainer_status_enum.APPROVED, null])(
    'rejects an existing account with trainer status %s', async (status) => {
      prisma.account.findUnique.mockResolvedValue({ trainers: status ? { approval_status: status } : null });
      await expect(service.sendTrainerOtp(email)).rejects.toThrow(ConflictException);
      expect(redis.set).not.toHaveBeenCalled();
    },
  );

  it('does not send email when saving OTP fails', async () => {
    redis.set.mockResolvedValue(false);
    await expect(service.sendTrainerOtp(email)).rejects.toThrow(BadRequestException);
    expect(mail.sendOtpMail).not.toHaveBeenCalled();
  });

  it('deletes the stored OTP when sending email fails', async () => {
    mail.sendOtpMail.mockResolvedValue(false);
    await expect(service.sendTrainerOtp(email)).rejects.toThrow(BadRequestException);
    expect(redis.del).toHaveBeenCalledWith(`trainer:register:otp:${email}`);
  });

  it('verifies the OTP, stores the verification marker, and deletes the OTP', async () => {
    redis.get.mockResolvedValue('123456');
    const result = await service.verifyTrainerOtp(' Trainer@Example.com ', ' 123456 ');
    expect(result).toEqual(expect.objectContaining({ verified: true, email }));
    expect(redis.set).toHaveBeenCalledWith(`trainer:register:verified:${email}`, 'true', 900);
    expect(redis.del).toHaveBeenCalledWith(`trainer:register:otp:${email}`);
  });

  it.each([{ cached: null, otp: '123456' }, { cached: '123456', otp: '654321' }])(
    'rejects absent or incorrect OTP without verifying', async ({ cached, otp }) => {
      redis.get.mockResolvedValue(cached);
      await expect(service.verifyTrainerOtp(email, otp)).rejects.toThrow(BadRequestException);
      expect(redis.set).not.toHaveBeenCalled();
      expect(redis.del).not.toHaveBeenCalled();
    },
  );

  it('rejects empty email or OTP before reading Redis', async () => {
    await expect(service.verifyTrainerOtp('', '123456')).rejects.toThrow(BadRequestException);
    await expect(service.verifyTrainerOtp(email, '')).rejects.toThrow(BadRequestException);
    expect(redis.get).not.toHaveBeenCalled();
  });
});
