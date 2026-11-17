import { FacilitiesService } from '../../src/facilities/facilities.service';

describe('Initial facility inventory', () => {
  let prisma: any;
  let service: FacilitiesService;
  beforeEach(() => {
    prisma = { facility: { count: jest.fn(), create: jest.fn().mockResolvedValue({}) }, manager: { findFirst: jest.fn() } };
    service = new FacilitiesService(prisma);
  });
  it('does not seed when inventory already exists', async () => {
    prisma.facility.count.mockResolvedValue(1);
    await service.seedInitialFacilitiesIfEmpty();
    expect(prisma.manager.findFirst).not.toHaveBeenCalled();
    expect(prisma.facility.create).not.toHaveBeenCalled();
  });
  it('creates the initial inventory with the available manager when empty', async () => {
    prisma.facility.count.mockResolvedValue(0);
    prisma.manager.findFirst.mockResolvedValue({ mgr_id: 'manager-1' });
    await service.seedInitialFacilitiesIfEmpty();
    expect(prisma.facility.create).toHaveBeenCalledTimes(9);
    for (const [call] of prisma.facility.create.mock.calls) {
      expect(call.data).toEqual(expect.objectContaining({ name: expect.any(String), serialNumber: expect.any(String), mgrId: 'manager-1' }));
    }
  });
});
