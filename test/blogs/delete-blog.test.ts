import { Test, TestingModule } from '@nestjs/testing';
import { BlogsService } from '../../src/blogs/blogs.service';
import { BlogsController } from '../../src/blogs/blogs.controller';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RolesGuard } from '../../src/auth/guards/roles.guard';
import { JwtAuthGuard } from '../../src/auth/guards/jwt-auth.guard';
import { Role } from '../../src/auth/enums/role.enum';
import { blog_status_enum } from '@prisma/client';
import {
  ForbiddenException,
  Logger,
  NotFoundException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';

describe('UC-51.4: Delete Blog Post (BlogsService & BlogsController)', () => {
  let service: BlogsService;
  let controller: BlogsController;
  let prisma: any;
  let reflector: Reflector;

  const mockStaffAuthor = {
    sub: 'staff-uuid-1111',
    id: 'staff-uuid-1111',
    email: 'staff1@omnigym.com',
    fullName: 'Alex Nguyen',
    role: Role.STAFF,
  };

  const mockOtherStaff = {
    sub: 'staff-uuid-2222',
    id: 'staff-uuid-2222',
    email: 'staff2@omnigym.com',
    fullName: 'Brian Le',
    role: Role.STAFF,
  };

  const mockManagerA = {
    sub: 'manager-uuid-3333',
    id: 'manager-uuid-3333',
    email: 'manager.a@omnigym.com',
    fullName: 'David Tran',
    role: Role.MANAGER,
  };

  const mockManagerB = {
    sub: 'manager-uuid-4444',
    id: 'manager-uuid-4444',
    email: 'manager.b@omnigym.com',
    fullName: 'Evelyn Pham',
    role: Role.MANAGER,
  };

  const mockAdminUser = {
    sub: 'admin-uuid-5555',
    id: 'admin-uuid-5555',
    email: 'admin@omnigym.com',
    fullName: 'System Administrator',
    role: Role.SYSTEM_ADMIN,
  };

  const mockCustomerUser = {
    sub: 'customer-uuid-6666',
    id: 'customer-uuid-6666',
    email: 'customer@gmail.com',
    fullName: 'Customer John',
    role: Role.CUSTOMER,
  };

  // Sample blog authored by Staff
  const staffBlogRecord = {
    id: 'a0000000-0000-0000-0000-000000000001',
    title: 'Staff Health Article',
    slug: 'staff-health-article',
    category: 'NUTRITION',
    summary: 'Nutrition guide by staff',
    content: 'Healthy eating habits content...',
    thumbnailUrl: 'https://images.unsplash.com/nutrition.jpg',
    status: blog_status_enum.PUBLISHED,
    authorId: 'staff-uuid-1111',
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    createdAt: new Date('2026-11-01T10:00:00Z'),
    updatedAt: new Date('2026-11-01T10:00:00Z'),
    author: {
      id: 'staff-uuid-1111',
      email: 'staff1@omnigym.com',
      staff: { id: 'staff-profile-1', fullName: 'Alex Nguyen' },
      managers: null,
      system_admins: null,
    },
  };

  // Sample blog authored by Manager B
  const managerBBlogRecord = {
    id: 'a0000000-0000-0000-0000-000000000002',
    title: 'Managerial Announcement',
    slug: 'managerial-announcement',
    category: 'MINDSET',
    summary: 'Quarterly announcement by Manager B',
    content: 'OmniGym expansion details...',
    thumbnailUrl: 'https://images.unsplash.com/announcement.jpg',
    status: blog_status_enum.PUBLISHED,
    authorId: 'manager-uuid-4444',
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    createdAt: new Date('2026-11-02T10:00:00Z'),
    updatedAt: new Date('2026-11-02T10:00:00Z'),
    author: {
      id: 'manager-uuid-4444',
      email: 'manager.b@omnigym.com',
      staff: null,
      managers: { mgr_id: 'manager-profile-b', fullName: 'Evelyn Pham' },
      system_admins: null,
    },
  };

  // Sample blog authored by Admin
  const adminBlogRecord = {
    id: 'a0000000-0000-0000-0000-000000000003',
    title: 'System Wide Policy Update',
    slug: 'system-wide-policy-update',
    category: 'WORKOUT',
    summary: 'Facility rules update by Admin',
    content: 'Terms and condition rules...',
    thumbnailUrl: null,
    status: blog_status_enum.PUBLISHED,
    authorId: 'admin-uuid-5555',
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    createdAt: new Date('2026-11-03T10:00:00Z'),
    updatedAt: new Date('2026-11-03T10:00:00Z'),
    author: {
      id: 'admin-uuid-5555',
      email: 'admin@omnigym.com',
      staff: null,
      managers: null,
      system_admins: { id: 'admin-profile-1', fullName: 'System Administrator' },
    },
  };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      blog: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BlogsController],
      providers: [
        BlogsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: CloudinaryService,
          useValue: {
            uploadImage: jest.fn().mockResolvedValue('https://res.cloudinary.com/test-thumb.jpg'),
          },
        },
        { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        Reflector,
        RolesGuard,
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    service = module.get<BlogsService>(BlogsService);
    controller = module.get<BlogsController>(BlogsController);
    reflector = module.get<Reflector>(Reflector);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Service: deleteBlog (Role-Based Business Logic & Audit Trail)', () => {
    // ─── TEST CASE 1 ──────────────────────────────────────────────────────────
    it('[TC-1] Staff requests deletion for their own article -> status set to ARCHIVED, isDeleted remains false', async () => {
      prisma.blog.findFirst.mockResolvedValue({ ...staffBlogRecord });
      prisma.blog.update.mockResolvedValue({
        ...staffBlogRecord,
        status: blog_status_enum.ARCHIVED,
      });

      const result = await service.deleteBlog(staffBlogRecord.id, mockStaffAuthor);

      expect(prisma.blog.findFirst).toHaveBeenCalledWith({
        where: { id: staffBlogRecord.id },
        include: expect.any(Object),
      });

      // Verify BR-053 & Role requirement: isDeleted is NOT set to true for Staff
      expect(prisma.blog.update).toHaveBeenCalledWith({
        where: { id: staffBlogRecord.id },
        data: {
          status: blog_status_enum.ARCHIVED,
          updatedAt: expect.any(Date),
        },
      });

      expect(result).toEqual({
        message: 'Deletion request submitted successfully. Awaiting Manager approval.',
      });
    });

    // ─── TEST CASE 2 ──────────────────────────────────────────────────────────
    it('[TC-2] Staff attempts to delete another user’s article -> throws ForbiddenException (403)', async () => {
      // Staff 2 tries to delete Staff 1's article
      prisma.blog.findFirst.mockResolvedValue({ ...staffBlogRecord });

      await expect(
        service.deleteBlog(staffBlogRecord.id, mockOtherStaff),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.deleteBlog(staffBlogRecord.id, mockOtherStaff),
      ).rejects.toThrow('Staff can only request deletion for their own articles.');

      // Staff tries to delete Manager B's article
      prisma.blog.findFirst.mockResolvedValue({ ...managerBBlogRecord });

      await expect(
        service.deleteBlog(managerBBlogRecord.id, mockStaffAuthor),
      ).rejects.toThrow('Staff can only request deletion for their own articles.');

      expect(prisma.blog.update).not.toHaveBeenCalled();
    });

    // ─── TEST CASE 3 ──────────────────────────────────────────────────────────
    it('[TC-3] Manager deletes Staff article -> Soft Delete successful with deletedAt & deletedBy (BR-053 & BR-072)', async () => {
      prisma.blog.findFirst.mockResolvedValue({ ...staffBlogRecord });
      prisma.blog.update.mockResolvedValue({
        ...staffBlogRecord,
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: mockManagerA.sub,
      });

      const result = await service.deleteBlog(staffBlogRecord.id, mockManagerA);

      expect(prisma.blog.update).toHaveBeenCalledWith({
        where: { id: staffBlogRecord.id },
        data: {
          isDeleted: true,
          deletedAt: expect.any(Date),
          deletedBy: mockManagerA.sub,
          updatedAt: expect.any(Date),
        },
      });

      expect(result).toEqual({
        message: 'Blog post deleted successfully.',
      });
    });

    // ─── TEST CASE 4 ──────────────────────────────────────────────────────────
    it('[TC-4] Manager A attempts to delete Manager B’s article -> throws ForbiddenException (Peer Protection)', async () => {
      prisma.blog.findFirst.mockResolvedValue({ ...managerBBlogRecord });

      await expect(
        service.deleteBlog(managerBBlogRecord.id, mockManagerA),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.deleteBlog(managerBBlogRecord.id, mockManagerA),
      ).rejects.toThrow('You cannot delete a blog post authored by another Manager.');

      expect(prisma.blog.update).not.toHaveBeenCalled();
    });

    it('[TC-4b] Manager A deletes their OWN article -> Soft Delete successful', async () => {
      const managerAOwnBlog = {
        ...managerBBlogRecord,
        id: 'a0000000-0000-0000-0000-000000000099',
        authorId: mockManagerA.sub,
        author: {
          id: mockManagerA.sub,
          email: mockManagerA.email,
          managers: { mgr_id: 'mgr-profile-a', fullName: 'David Tran' },
          staff: null,
          system_admins: null,
        },
      };

      prisma.blog.findFirst.mockResolvedValue(managerAOwnBlog);
      prisma.blog.update.mockResolvedValue({
        ...managerAOwnBlog,
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: mockManagerA.sub,
      });

      const result = await service.deleteBlog(managerAOwnBlog.id, mockManagerA);

      expect(prisma.blog.update).toHaveBeenCalledWith({
        where: { id: managerAOwnBlog.id },
        data: {
          isDeleted: true,
          deletedAt: expect.any(Date),
          deletedBy: mockManagerA.sub,
          updatedAt: expect.any(Date),
        },
      });

      expect(result).toEqual({
        message: 'Blog post deleted successfully.',
      });
    });

    it('[TC-4c] Manager attempts to delete Admin’s article -> throws ForbiddenException', async () => {
      prisma.blog.findFirst.mockResolvedValue({ ...adminBlogRecord });

      await expect(
        service.deleteBlog(adminBlogRecord.id, mockManagerA),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.deleteBlog(adminBlogRecord.id, mockManagerA),
      ).rejects.toThrow('You cannot delete a blog post authored by an Administrator.');

      expect(prisma.blog.update).not.toHaveBeenCalled();
    });

    // ─── TEST CASE 5 ──────────────────────────────────────────────────────────
    it('[TC-5] Admin has full authority to soft-delete any article (BR-053 & BR-072)', async () => {
      // Admin deletes Manager B's article
      prisma.blog.findFirst.mockResolvedValue({ ...managerBBlogRecord });
      prisma.blog.update.mockResolvedValue({
        ...managerBBlogRecord,
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: mockAdminUser.sub,
      });

      const result = await service.deleteBlog(managerBBlogRecord.id, mockAdminUser);

      expect(prisma.blog.update).toHaveBeenCalledWith({
        where: { id: managerBBlogRecord.id },
        data: {
          isDeleted: true,
          deletedAt: expect.any(Date),
          deletedBy: mockAdminUser.sub,
          updatedAt: expect.any(Date),
        },
      });

      expect(result).toEqual({
        message: 'Blog post deleted successfully.',
      });
    });

    // ─── TEST CASE 6 ──────────────────────────────────────────────────────────
    it('[TC-6a] Delete article that does not exist -> throws NotFoundException (404)', async () => {
      prisma.blog.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteBlog('a0000000-0000-0000-0000-000000009999', mockManagerA),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.deleteBlog('a0000000-0000-0000-0000-000000009999', mockManagerA),
      ).rejects.toThrow('Blog not found or already deleted.');

      expect(prisma.blog.update).not.toHaveBeenCalled();
    });

    it('[TC-6b] Delete article that is already soft-deleted (isDeleted = true) -> throws NotFoundException (404)', async () => {
      const alreadyDeletedBlog = {
        ...staffBlogRecord,
        isDeleted: true,
        deletedAt: new Date('2026-11-05T08:00:00Z'),
        deletedBy: 'admin-uuid-5555',
      };
      prisma.blog.findFirst.mockResolvedValue(alreadyDeletedBlog);

      await expect(
        service.deleteBlog(alreadyDeletedBlog.id, mockManagerA),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.deleteBlog(alreadyDeletedBlog.id, mockManagerA),
      ).rejects.toThrow('Blog not found or already deleted.');

      expect(prisma.blog.update).not.toHaveBeenCalled();
    });

    it('[TC-7] Unauthorized role (e.g. Customer) -> throws ForbiddenException', async () => {
      prisma.blog.findFirst.mockResolvedValue({ ...staffBlogRecord });

      await expect(
        service.deleteBlog(staffBlogRecord.id, mockCustomerUser),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.deleteBlog(staffBlogRecord.id, mockCustomerUser),
      ).rejects.toThrow('You do not have permission to delete this post.');
    });
  });

  describe('Controller: deleteBlog (Routing, Validation & Guards)', () => {
    it('should delegate deletion to BlogsService with UUID and authenticated user', async () => {
      const deleteBlogSpy = jest
        .spyOn(service, 'deleteBlog')
        .mockResolvedValue({ message: 'Blog post deleted successfully.' });

      const result = await controller.deleteBlog(staffBlogRecord.id, mockManagerA as any);

      expect(deleteBlogSpy).toHaveBeenCalledWith(staffBlogRecord.id, mockManagerA);
      expect(result).toEqual({ message: 'Blog post deleted successfully.' });
    });

    it('should reject invalid UUID with ParseUUIDPipe', async () => {
      const pipe = new ParseUUIDPipe();
      await expect(pipe.transform('invalid-uuid-123', { type: 'param' })).rejects.toThrow();
    });

    it('should accept valid UUID format with ParseUUIDPipe', async () => {
      const pipe = new ParseUUIDPipe();
      const validUuid = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
      const result = await pipe.transform(validUuid, { type: 'param' });
      expect(result).toBe(validUuid);
    });

    it('should configure Roles decorator with STAFF, MANAGER, SYSTEM_ADMIN, and ADMIN', () => {
      const roles = reflector.get<string[]>('roles', BlogsController.prototype.deleteBlog);
      expect(roles).toBeDefined();
      expect(roles).toContain(Role.STAFF);
      expect(roles).toContain(Role.MANAGER);
      expect(roles).toContain(Role.SYSTEM_ADMIN);
      expect(roles).toContain('ADMIN');
    });
  });
});
