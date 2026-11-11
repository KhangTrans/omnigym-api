import { Test, TestingModule } from '@nestjs/testing';
import { BlogsService } from '../../src/blogs/blogs.service';
import { BlogsController } from '../../src/blogs/blogs.controller';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RolesGuard } from '../../src/auth/guards/roles.guard';
import { JwtAuthGuard } from '../../src/auth/guards/jwt-auth.guard';
import { Role } from '../../src/auth/enums/role.enum';
import { blog_status_enum } from '@prisma/client';
import { UpdateBlogDto } from '../../src/blogs/dto/update-blog.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ExecutionContext,
  ForbiddenException,
  Logger,
  NotFoundException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';

describe('UC-51.3: Edit Blog (BlogsService & BlogsController)', () => {
  let service: BlogsService;
  let controller: BlogsController;
  let prisma: any;
  let rolesGuard: RolesGuard;

  const mockStaffUser = {
    sub: 'staff-uuid-1111',
    email: 'staff@omnigym.com',
    fullName: 'Alex Nguyen',
    role: Role.STAFF,
  };

  const mockManagerUser = {
    sub: 'manager-uuid-2222',
    email: 'manager@omnigym.com',
    fullName: 'David Tran',
    role: Role.MANAGER,
  };

  const mockAdminUser = {
    sub: 'admin-uuid-3333',
    email: 'admin@omnigym.com',
    fullName: 'System Administrator',
    role: Role.SYSTEM_ADMIN,
  };

  const mockCustomerUser = {
    sub: 'customer-uuid-4444',
    email: 'customer@gmail.com',
    fullName: 'John Customer',
    role: Role.CUSTOMER,
  };

  const existingPublishedBlog = {
    id: 'a0000000-0000-0000-0000-000000000001',
    title: 'Original Fitness Guide',
    slug: 'original-fitness-guide',
    category: 'WORKOUT',
    summary: 'Original summary of fitness guidance.',
    content: 'Original content body text.',
    thumbnailUrl: 'https://images.unsplash.com/original.jpg',
    status: blog_status_enum.PUBLISHED,
    authorId: 'staff-uuid-1111',
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    createdAt: new Date('2026-11-01T10:00:00Z'),
    updatedAt: new Date('2026-11-01T10:00:00Z'),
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
    rolesGuard = module.get<RolesGuard>(RolesGuard);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // Test Case 1: Staff edits published blog -> Status automatically overridden to PENDING_REVIEW (BR-052)
  it('[BLOG_UC51.3_UTCID01] Staff edits published blog -> Status MUST automatically reset to PENDING_REVIEW (BR-052)', async () => {
    prisma.blog.findFirst.mockResolvedValueOnce({ ...existingPublishedBlog });
    prisma.blog.update.mockImplementation(({ data }) =>
      Promise.resolve({
        ...existingPublishedBlog,
        ...data,
        updatedAt: new Date(),
        author: {
          id: mockStaffUser.sub,
          email: mockStaffUser.email,
          staff: { fullName: mockStaffUser.fullName },
        },
      }),
    );

    const dto: UpdateBlogDto = {
      title: 'Original Fitness Guide',
      content: 'Updated content submitted by staff member.',
      status: blog_status_enum.PUBLISHED, // Staff attempts to keep it PUBLISHED
    };

    const result = await service.updateBlog(
      existingPublishedBlog.id,
      dto,
      mockStaffUser,
    );

    expect(result.status).toBe(blog_status_enum.PENDING_REVIEW);
    expect(prisma.blog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: existingPublishedBlog.id },
        data: expect.objectContaining({
          status: blog_status_enum.PENDING_REVIEW,
        }),
      }),
    );
  });

  // Test Case 2: Manager / Admin edits blog -> Retains or updates PUBLISHED directly
  it('[BLOG_UC51.3_UTCID02] Manager / Admin edits blog -> Retains or updates status: PUBLISHED directly', async () => {
    prisma.blog.findFirst.mockResolvedValue({ ...existingPublishedBlog });
    prisma.blog.update.mockImplementation(({ data }) =>
      Promise.resolve({
        ...existingPublishedBlog,
        ...data,
        updatedAt: new Date(),
        author: {
          id: mockManagerUser.sub,
          email: mockManagerUser.email,
          managers: { fullName: mockManagerUser.fullName },
        },
      }),
    );

    const dto: UpdateBlogDto = {
      content: 'Manager verified and updated content directly.',
      status: blog_status_enum.PUBLISHED,
    };

    // Manager
    const managerResult = await service.updateBlog(
      existingPublishedBlog.id,
      dto,
      mockManagerUser,
    );
    expect(managerResult.status).toBe(blog_status_enum.PUBLISHED);

    // Admin
    const adminResult = await service.updateBlog(
      existingPublishedBlog.id,
      dto,
      mockAdminUser,
    );
    expect(adminResult.status).toBe(blog_status_enum.PUBLISHED);
  });

  // Test Case 3: Changing title automatically re-generates unique slug
  it('[BLOG_UC51.3_UTCID03] Changing title automatically re-generates new unique SEO slug', async () => {
    // 1st call for current blog lookup
    prisma.blog.findFirst.mockResolvedValueOnce({ ...existingPublishedBlog });
    // 2nd call for slug collision check (returns null -> available)
    prisma.blog.findFirst.mockResolvedValueOnce(null);

    prisma.blog.update.mockImplementation(({ data }) =>
      Promise.resolve({
        ...existingPublishedBlog,
        ...data,
        updatedAt: new Date(),
      }),
    );

    const dto: UpdateBlogDto = {
      title: 'Advanced Hypertrophy Blueprint',
    };

    const result = await service.updateBlog(
      existingPublishedBlog.id,
      dto,
      mockManagerUser,
    );

    expect(result.slug).toBe('advanced-hypertrophy-blueprint');
    expect(prisma.blog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: 'Advanced Hypertrophy Blueprint',
          slug: 'advanced-hypertrophy-blueprint',
        }),
      }),
    );
  });

  it('[BLOG_UC51.3_UTCID03_B] Keeping identical title preserves existing slug to prevent breaking SEO URLs', async () => {
    prisma.blog.findFirst.mockResolvedValueOnce({ ...existingPublishedBlog });
    prisma.blog.update.mockImplementation(({ data }) =>
      Promise.resolve({
        ...existingPublishedBlog,
        ...data,
      }),
    );

    const dto: UpdateBlogDto = {
      title: 'Original Fitness Guide', // Unchanged title
      summary: 'Updated summary only',
    };

    const result = await service.updateBlog(
      existingPublishedBlog.id,
      dto,
      mockManagerUser,
    );

    expect(result.slug).toBe(existingPublishedBlog.slug);
  });

  // Test Case 4: Block editing soft-deleted blog (BR-053)
  it('[BLOG_UC51.3_UTCID04] Block editing soft-deleted blog -> Throws NotFoundException (404) (BR-053)', async () => {
    prisma.blog.findFirst.mockResolvedValueOnce({
      ...existingPublishedBlog,
      isDeleted: true,
      deletedAt: new Date(),
    });

    const dto: UpdateBlogDto = {
      title: 'Attempting to Edit Deleted Article',
    };

    await expect(
      service.updateBlog(existingPublishedBlog.id, dto, mockStaffUser),
    ).rejects.toThrow(NotFoundException);

    await expect(
      service.updateBlog(existingPublishedBlog.id, dto, mockStaffUser),
    ).rejects.toThrow('Blog not found or has been deleted.');
  });

  it('[BLOG_UC51.3_UTCID04_B] getBlogDetailById on soft-deleted or non-existent article throws NotFoundException (404)', async () => {
    prisma.blog.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.getBlogDetailById('a0000000-0000-0000-0000-000000000999'),
    ).rejects.toThrow(NotFoundException);
  });

  // Test Case 5: Validate UUID and DTO
  describe('[BLOG_UC51.3_UTCID05] UUID & DTO Validation', () => {
    it('should reject invalid UUID string in ParseUUIDPipe', async () => {
      const pipe = new ParseUUIDPipe();
      await expect(pipe.transform('invalid-uuid-string', { type: 'param' })).rejects.toThrow();
    });

    it('should accept valid UUID v4 string in ParseUUIDPipe', async () => {
      const pipe = new ParseUUIDPipe();
      const validUuid = '123e4567-e89b-12d3-a456-426614174000';
      const result = await pipe.transform(validUuid, { type: 'param' });
      expect(result).toBe(validUuid);
    });

    it('should fail validation when category is invalid', async () => {
      const dto = plainToInstance(UpdateBlogDto, {
        category: 'INVALID_CATEGORY',
      });
      const errors = await validate(dto);
      expect(errors.some((err) => err.property === 'category')).toBe(true);
    });

    it('should fail validation when title exceeds 200 characters', async () => {
      const dto = plainToInstance(UpdateBlogDto, {
        title: 'a'.repeat(201),
      });
      const errors = await validate(dto);
      expect(errors.some((err) => err.property === 'title')).toBe(true);
    });

    it('should fail validation when content is explicitly empty string', async () => {
      const dto = plainToInstance(UpdateBlogDto, {
        content: '',
      });
      const errors = await validate(dto);
      expect(errors.some((err) => err.property === 'content')).toBe(true);
    });

    it('should fail validation when thumbnailUrl is not a valid URL', async () => {
      const dto = plainToInstance(UpdateBlogDto, {
        thumbnailUrl: 'not-a-valid-url',
      });
      const errors = await validate(dto);
      expect(errors.some((err) => err.property === 'thumbnailUrl')).toBe(true);
    });

    it('should pass validation with partial valid fields', async () => {
      const dto = plainToInstance(UpdateBlogDto, {
        title: 'Updated Short Title',
        category: 'NUTRITION',
        summary: 'Updated summary',
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });
  });

  // Test Case 6: RBAC Authorization
  describe('[BLOG_UC51.3_UTCID06] RBAC Authorization on PUT /blogs/:id', () => {
    const createMockExecutionContext = (userPayload: any): ExecutionContext => {
      return {
        switchToHttp: () => ({
          getRequest: () => ({ user: userPayload }),
          getResponse: () => ({}),
        }),
        getHandler: () => controller.updateBlog,
        getClass: () => BlogsController,
      } as unknown as ExecutionContext;
    };

    it('should allow STAFF to access PUT /blogs/:id', () => {
      const context = createMockExecutionContext(mockStaffUser);
      const canActivate = rolesGuard.canActivate(context);
      expect(canActivate).toBe(true);
    });

    it('should allow MANAGER to access PUT /blogs/:id', () => {
      const context = createMockExecutionContext(mockManagerUser);
      const canActivate = rolesGuard.canActivate(context);
      expect(canActivate).toBe(true);
    });

    it('should allow SYSTEM_ADMIN to access PUT /blogs/:id', () => {
      const context = createMockExecutionContext(mockAdminUser);
      const canActivate = rolesGuard.canActivate(context);
      expect(canActivate).toBe(true);
    });

    it('should throw ForbiddenException (403) when CUSTOMER attempts to access PUT /blogs/:id', () => {
      const context = createMockExecutionContext(mockCustomerUser);
      expect(() => rolesGuard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException (403) when TRAINER attempts to access PUT /blogs/:id', () => {
      const context = createMockExecutionContext({
        sub: 'trainer-uuid-9999',
        role: Role.TRAINER,
      });
      expect(() => rolesGuard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  // Security test: XSS sanitization during update
  it('[BLOG_UC51.3_SECURITY] Sanitizes script tags and inline events from content and summary during update', async () => {
    prisma.blog.findFirst.mockResolvedValueOnce({ ...existingPublishedBlog });
    prisma.blog.update.mockImplementation(({ data }) =>
      Promise.resolve({
        ...existingPublishedBlog,
        ...data,
      }),
    );

    const dto: UpdateBlogDto = {
      summary: 'Safe summary <script>alert("hack")</script>',
      content: '<p onclick="steal()">Click me</p><script>console.log("xss")</script><iframe src="evil.com"></iframe>',
    };

    const result = await service.updateBlog(
      existingPublishedBlog.id,
      dto,
      mockManagerUser,
    );

    expect(result.summary).not.toContain('<script>');
    expect(result.summary).toBe('Safe summary');
    expect(result.content).not.toContain('<script>');
    expect(result.content).not.toContain('<iframe');
    expect(result.content).not.toContain('onclick=');
  });
});
