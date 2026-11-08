import { Test, TestingModule } from '@nestjs/testing';
import { BlogsService } from '../../src/blogs/blogs.service';
import { BlogsController } from '../../src/blogs/blogs.controller';
import { PrismaService } from '../../src/prisma/prisma.service';
import { RolesGuard } from '../../src/auth/guards/roles.guard';
import { JwtAuthGuard } from '../../src/auth/guards/jwt-auth.guard';
import { Role } from '../../src/auth/enums/role.enum';
import { blog_status_enum } from '@prisma/client';
import { BlogQueryDto } from '../../src/blogs/dto/blog-query.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';

describe('UC-51.1: View Blog List (BlogsService & BlogsController)', () => {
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

  const sampleBlogList = [
    {
      id: 'blog-uuid-1',
      title: 'Top 5 Post-Workout Foods for Muscle Recovery',
      slug: 'top-5-post-workout-foods-for-muscle-recovery',
      category: 'NUTRITION',
      summary: 'Optimal macronutrients to accelerate muscle repair.',
      content: 'Consuming protein and carbs after workout...',
      thumbnailUrl: 'https://images.unsplash.com/photo-nutrition.jpg',
      status: blog_status_enum.PUBLISHED,
      authorId: 'staff-uuid-1111',
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date('2026-11-01T10:00:00.000Z'),
      updatedAt: new Date('2026-11-01T10:00:00.000Z'),
      author: {
        id: 'staff-uuid-1111',
        email: 'staff@omnigym.com',
        avatarUrl: null,
        staff: { fullName: 'Alex Nguyen' },
        managers: null,
        system_admins: null,
      },
    },
    {
      id: 'blog-uuid-2',
      title: 'Guide to Perfect Barbell Squat',
      slug: 'guide-to-perfect-barbell-squat',
      category: 'WORKOUT',
      summary: 'Biomechanical guidelines for knee safety and power.',
      content: 'Maintain neutral spine throughout the descent...',
      thumbnailUrl: 'https://images.unsplash.com/photo-squat.jpg',
      status: blog_status_enum.DRAFT,
      authorId: 'manager-uuid-2222',
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date('2026-11-02T14:30:00.000Z'),
      updatedAt: new Date('2026-11-02T14:30:00.000Z'),
      author: {
        id: 'manager-uuid-2222',
        email: 'manager@omnigym.com',
        avatarUrl: 'https://images.unsplash.com/manager.jpg',
        staff: null,
        managers: { fullName: 'David Tran' },
        system_admins: null,
      },
    },
  ];

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    prisma = {
      blog: {
        findMany: jest.fn(),
        count: jest.fn(),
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
            uploadImage: jest.fn(),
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

  // Test Case 1 (Happy Path): Get blog list successfully
  it('[BLOG_UC51.1_UTCID01] Happy Path: Retrieve paginated blog list successfully with author metadata', async () => {
    prisma.blog.findMany.mockResolvedValue(sampleBlogList);
    prisma.blog.count.mockResolvedValue(2);

    const query: BlogQueryDto = {
      page: 1,
      limit: 10,
    };

    const result = await controller.getBlogList(query);

    expect(prisma.blog.findMany).toHaveBeenCalledWith({
      where: { isDeleted: false },
      skip: 0,
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: expect.objectContaining({
        author: expect.any(Object),
      }),
    });
    expect(prisma.blog.count).toHaveBeenCalledWith({
      where: { isDeleted: false },
    });

    expect(result.data).toHaveLength(2);
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
    expect(result.totalPages).toBe(1);
    expect(result.data[0].author?.fullName).toBe('Alex Nguyen');
    expect(result.data[1].author?.fullName).toBe('David Tran');
  });

  // Test Case 2 (Soft-Delete Filtering - BR-053)
  it('[BLOG_UC51.1_UTCID02] Soft-delete filtering (BR-053): Never returns soft-deleted blog posts (isDeleted = true)', async () => {
    // Database contains 1 active post and 1 soft-deleted post
    // The query where condition MUST enforce isDeleted: false
    prisma.blog.findMany.mockImplementation(({ where }) => {
      expect(where.isDeleted).toBe(false);
      return Promise.resolve([sampleBlogList[0]]);
    });
    prisma.blog.count.mockImplementation(({ where }) => {
      expect(where.isDeleted).toBe(false);
      return Promise.resolve(1);
    });

    const result = await service.getBlogList({ page: 1, limit: 10 });

    expect(prisma.blog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDeleted: false,
        }),
      }),
    );
    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('blog-uuid-1');
    expect(result.data[0].isDeleted).toBe(false);
  });

  // Test Case 3 (Status & Category Filters)
  it('[BLOG_UC51.1_UTCID03] Filter by status and category: Applies status = DRAFT and category = NUTRITION correctly', async () => {
    prisma.blog.findMany.mockResolvedValue([sampleBlogList[0]]);
    prisma.blog.count.mockResolvedValue(1);

    const query: BlogQueryDto = {
      status: blog_status_enum.DRAFT,
      category: 'NUTRITION',
      page: 1,
      limit: 10,
    };

    const result = await service.getBlogList(query);

    expect(prisma.blog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDeleted: false,
          status: blog_status_enum.DRAFT,
          category: 'NUTRITION',
        }),
      }),
    );
    expect(prisma.blog.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        isDeleted: false,
        status: blog_status_enum.DRAFT,
        category: 'NUTRITION',
      }),
    });
    expect(result.data).toHaveLength(1);
  });

  // Test Case 4 (Keyword Search by Title, Summary, or Author)
  it('[BLOG_UC51.1_UTCID04] Search keyword: Performs case-insensitive search across title, summary, and author name', async () => {
    prisma.blog.findMany.mockResolvedValue([sampleBlogList[0]]);
    prisma.blog.count.mockResolvedValue(1);

    const query: BlogQueryDto = {
      search: 'Recovery',
      page: 1,
      limit: 10,
    };

    await service.getBlogList(query);

    expect(prisma.blog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDeleted: false,
          OR: expect.arrayContaining([
            { title: { contains: 'Recovery', mode: 'insensitive' } },
            { summary: { contains: 'Recovery', mode: 'insensitive' } },
          ]),
        }),
      }),
    );
  });

  // Test Case 5 (RBAC Authorization: Only Staff, Manager, Admin allowed)
  describe('[BLOG_UC51.1_UTCID05] RBAC Authorization for GET /blogs', () => {
    const createMockExecutionContext = (userPayload: any): ExecutionContext => {
      return {
        switchToHttp: () => ({
          getRequest: () => ({ user: userPayload }),
          getResponse: () => ({}),
        }),
        getHandler: () => controller.getBlogList,
        getClass: () => BlogsController,
      } as unknown as ExecutionContext;
    };

    it('should allow STAFF to access GET /blogs', () => {
      const context = createMockExecutionContext(mockStaffUser);
      const canActivate = rolesGuard.canActivate(context);
      expect(canActivate).toBe(true);
    });

    it('should allow MANAGER to access GET /blogs', () => {
      const context = createMockExecutionContext(mockManagerUser);
      const canActivate = rolesGuard.canActivate(context);
      expect(canActivate).toBe(true);
    });

    it('should allow SYSTEM_ADMIN / ADMIN to access GET /blogs', () => {
      const context = createMockExecutionContext(mockAdminUser);
      const canActivate = rolesGuard.canActivate(context);
      expect(canActivate).toBe(true);
    });

    it('should throw ForbiddenException (403) when CUSTOMER attempts to access GET /blogs', () => {
      const context = createMockExecutionContext(mockCustomerUser);
      expect(() => rolesGuard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException (403) when GUEST / TRAINER attempts to access GET /blogs', () => {
      const context = createMockExecutionContext({
        sub: 'trainer-uuid-5555',
        role: Role.TRAINER,
      });
      expect(() => rolesGuard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  // Test Case 6 (DTO Validation)
  describe('[BLOG_UC51.1_UTCID06] DTO Validation for BlogQueryDto', () => {
    it('should pass validation with default/empty query values', async () => {
      const dto = plainToInstance(BlogQueryDto, {});
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should pass validation with valid filter and pagination values', async () => {
      const dto = plainToInstance(BlogQueryDto, {
        search: 'fitness',
        status: blog_status_enum.PUBLISHED,
        category: 'WORKOUT',
        page: 2,
        limit: 25,
      });
      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should fail validation when page is less than 1', async () => {
      const dto = plainToInstance(BlogQueryDto, { page: 0 });
      const errors = await validate(dto);
      expect(errors.some((err) => err.property === 'page')).toBe(true);
    });

    it('should fail validation when limit exceeds 50', async () => {
      const dto = plainToInstance(BlogQueryDto, { limit: 51 });
      const errors = await validate(dto);
      expect(errors.some((err) => err.property === 'limit')).toBe(true);
    });

    it('should fail validation when status is not a valid enum value', async () => {
      const dto = plainToInstance(BlogQueryDto, { status: 'INVALID_STATUS' as any });
      const errors = await validate(dto);
      expect(errors.some((err) => err.property === 'status')).toBe(true);
    });
  });
});
