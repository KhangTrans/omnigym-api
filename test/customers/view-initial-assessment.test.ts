import { NotFoundException } from '@nestjs/common';
import { CustomersService } from '../../src/customers/customers.service';

describe('Customer initial assessment', () => {
  let prisma: any;
  let service: CustomersService;
  beforeEach(() => {
    prisma = { customer: { findUnique: jest.fn(), create: jest.fn() }, account: { findUnique: jest.fn() } };
    service = new CustomersService(prisma, {} as any);
  });
  it('returns parsed assessment and latest measurements', async () => {
    prisma.customer.findUnique.mockResolvedValue({ id: 'c1', fullName: 'Member', customerCode: 'CUS1', gender: 'MALE', dob: null, health_notes: JSON.stringify({ medicalHistory: {}, fitnessGoals: {} }), bodyMetrics: [{ heightCm: 170, weightKg: 70, bmi: 24.2, recordedDate: new Date('2026-01-01') }] });
    const result = await service.getInitialAssessment('c1');
    expect(result.data.isCompleted).toBe(true);
    expect(result.data.latestBodyMetric).toEqual(expect.objectContaining({ heightCm: 170, weightKg: 70, bmi: 24.2 }));
    expect(result.data.assessment).toEqual({ medicalHistory: {}, fitnessGoals: {} });
  });
  it('preserves legacy plain-text health notes', async () => {
    prisma.customer.findUnique.mockResolvedValue({ id: 'c1', health_notes: 'Old note', bodyMetrics: [] });
    const result = await service.getInitialAssessment('c1');
    expect(result.data.assessment).toEqual({ legacyNotes: 'Old note' });
    expect(result.data.isCompleted).toBe(false);
    expect(result.data.latestBodyMetric).toBeNull();
  });
  it('creates a customer profile for an existing account', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);
    prisma.account.findUnique.mockResolvedValue({ email: 'member@example.com' });
    prisma.customer.create.mockResolvedValue({ id: 'c1', fullName: 'member', customerCode: 'CUS1', gender: 'MALE', dob: null });
    const result = await service.getInitialAssessment('c1');
    expect(prisma.customer.create).toHaveBeenCalledWith({ data: expect.objectContaining({ id: 'c1', fullName: 'member' }) });
    expect(result.data.isCompleted).toBe(false);
  });
  it('rejects missing account and does not create a profile', async () => {
    prisma.customer.findUnique.mockResolvedValue(null);
    prisma.account.findUnique.mockResolvedValue(null);
    await expect(service.getInitialAssessment('missing')).rejects.toThrow(NotFoundException);
    expect(prisma.customer.create).not.toHaveBeenCalled();
  });
});
