import { Test, TestingModule } from '@nestjs/testing';
import { BlogsService } from '../../src/blogs/blogs.service';
import { BlogsController } from '../../src/blogs/blogs.controller';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../../src/auth/guards/roles.guard';
import { blog_status_enum } from '@prisma/client';
import { PublicBlogQueryDto } from '../../src/blogs/dto/public-blog-query.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Logger } from '@nestjs/common';

describe('UC-08: View List Articles & Fitness (BlogsService & BlogsController)', () => {
  let service: BlogsService;
  let controller: BlogsController;
  let prisma: any;

  const samplePublishedBlogs = [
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
      createdAt: new Date('2026-11-05T10:00:00.000Z'),
      updatedAt: new Date('2026-11-05T10:00:00.000Z'),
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
      title: 'Push-Pull-Legs Routine for Busy Professionals',
      slug: 'push-pull-legs-routine-for-busy-professionals',
      category: 'WORKOUT',
      summary: 'A time-efficient 3-day split designed for hypertrophy.',
      content: 'The PPL split organizes training into movement patterns...',
      thumbnailUrl: 'https://images.unsplash.com/photo-workout.jpg',
      status: blog_status_enum.PUBLISHED,
      authorId: 'manager-uuid-2222',
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      createdAt: new Date('2026-11-04T10:00:00.000Z'),
      updatedAt: new Date('2026-11-04T10:00:00.000Z'),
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
    }).compile();

    service = module.get<BlogsService>(BlogsService);
    controller = module.get<BlogsController>(BlogsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // Test Case 1: Happy Path - Get published articles successfully with author metadata and pagination
  it('[UC-08_TC01] Happy Path: Retrieve paginated published articles successfully with author metadata', async () => {
    prisma.blog.findMany.mockResolvedValue(samplePublishedBlogs);
    prisma.blog.count.mockResolvedValue(2);

    const query: PublicBlogQueryDto = {
      page: 1,
      limit: 9,
      category: 'ALL',
    };

    const result = await controller.getPublicArticles(query);

    expect(prisma.blog.findMany).toHaveBeenCalledWith({
      where: {
        isDeleted: false,
        status: blog_status_enum.PUBLISHED,
      },
      skip: 0,
      take: 9,
      orderBy: { createdAt: 'desc' },
      include: {
        author: {
          select: {
            id: true,
            email: true,
            avatarUrl: true,
            staff: { select: { fullName: true } },
            managers: { select: { fullName: true } },
            system_admins: { select: { fullName: true } },
          },
        },
      },
    });
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(9);
    expect(result.totalPages).toBe(1);
    expect(result.data).toHaveLength(2);
    expect(result.data[0].author?.fullName).toBe('Alex Nguyen');
    expect(result.data[1].author?.fullName).toBe('David Tran');
  });

  // Test Case 2: Block unapproved/draft articles (BR-052)
  it('[UC-08_TC02] BR-052: System strictly enforces status = PUBLISHED and ignores DRAFT, PENDING_REVIEW, ARCHIVED', async () => {
    prisma.blog.findMany.mockImplementation(async ({ where }: any) => {
      // Simulate database filtering: only PUBLISHED should match
      if (where.status === blog_status_enum.PUBLISHED && where.isDeleted === false) {
        return [samplePublishedBlogs[0]];
      }
      return [];
    });
    prisma.blog.count.mockResolvedValue(1);

    const query: PublicBlogQueryDto = { page: 1, limit: 9 };
    const result = await service.getPublicArticles(query);

    expect(prisma.blog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: blog_status_enum.PUBLISHED,
        }),
      }),
    );
    expect(result.data).toHaveLength(1);
    expect(result.data[0].status).toBe(blog_status_enum.PUBLISHED);
  });

  // Test Case 3: Block soft-deleted articles (BR-053)
  it('[UC-08_TC03] BR-053: System strictly enforces isDeleted = false, never returning soft-deleted articles', async () => {
    prisma.blog.findMany.mockResolvedValue([]);
    prisma.blog.count.mockResolvedValue(0);

    const query: PublicBlogQueryDto = { page: 1, limit: 9 };
    const result = await service.getPublicArticles(query);

    expect(prisma.blog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDeleted: false,
          status: blog_status_enum.PUBLISHED,
        }),
      }),
    );
    expect(result.data).toHaveLength(0);
    expect(result.total).toBe(0);
    expect(result.totalPages).toBe(0);
  });

  // Test Case 4: Category Filtering
  it('[UC-08_TC04] Category Filter: Filters articles specifically by category (e.g., NUTRITION)', async () => {
    const nutritionBlog = samplePublishedBlogs.filter(
      (b) => b.category === 'NUTRITION',
    );
    prisma.blog.findMany.mockResolvedValue(nutritionBlog);
    prisma.blog.count.mockResolvedValue(1);

    const query: PublicBlogQueryDto = {
      page: 1,
      limit: 9,
      category: 'NUTRITION',
    };
    const result = await controller.getPublicArticles(query);

    expect(prisma.blog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDeleted: false,
          status: blog_status_enum.PUBLISHED,
          category: 'NUTRITION',
        }),
      }),
    );
    expect(result.data).toHaveLength(1);
    expect(result.data[0].category).toBe('NUTRITION');
  });

  // Test Case 5: Keyword Search in Title or Summary
  it('[UC-08_TC05] Search Filter: Searches case-insensitively in title and summary', async () => {
    prisma.blog.findMany.mockResolvedValue([samplePublishedBlogs[0]]);
    prisma.blog.count.mockResolvedValue(1);

    const query: PublicBlogQueryDto = {
      page: 1,
      limit: 9,
      search: 'recovery',
    };
    const result = await controller.getPublicArticles(query);

    expect(prisma.blog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDeleted: false,
          status: blog_status_enum.PUBLISHED,
          OR: [
            { title: { contains: 'recovery', mode: 'insensitive' } },
            { summary: { contains: 'recovery', mode: 'insensitive' } },
          ],
        }),
      }),
    );
    expect(result.data).toHaveLength(1);
  });

  // Test Case 6: Public Access without Bearer Token (BR-001)
  it('[UC-08_TC06] BR-001: Endpoint is public, accessible without JwtAuthGuard or RolesGuard', () => {
    const guards = Reflect.getMetadata('__guards__', BlogsController.prototype.getPublicArticles);
    expect(guards).toBeUndefined();

    // Verify DTO validation passes for valid parameters
    const validDto = plainToInstance(PublicBlogQueryDto, {
      category: 'WORKOUT',
      search: 'squat',
      page: '1',
      limit: '9',
    });
    return validate(validDto).then((errors) => {
      expect(errors.length).toBe(0);
    });
  });

  // Additional DTO validation tests
  it('[UC-08_TC07] DTO Validation: Rejects invalid category or negative page/limit', async () => {
    const invalidDto = plainToInstance(PublicBlogQueryDto, {
      category: 'INVALID_CATEGORY',
      page: -1,
      limit: 100,
    });
    const errors = await validate(invalidDto);
    expect(errors.length).toBeGreaterThan(0);
    const constraints = errors.map((e) => Object.keys(e.constraints || {})).flat();
    expect(constraints).toContain('isIn');
    expect(constraints).toContain('min');
    expect(constraints).toContain('max');
  });
});
