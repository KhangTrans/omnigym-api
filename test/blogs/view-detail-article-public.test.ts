import { Test, TestingModule } from '@nestjs/testing';
import { BlogsService } from '../../src/blogs/blogs.service';
import { BlogsController } from '../../src/blogs/blogs.controller';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { blog_status_enum } from '@prisma/client';
import { NotFoundException, Logger } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';

describe('UC-09: View Detail Articles & Fitness (BlogsService & BlogsController)', () => {
  let service: BlogsService;
  let controller: BlogsController;
  let prisma: any;

  const samplePublishedArticle = {
    id: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
    title: 'Top 5 Post-Workout Foods for Muscle Recovery',
    slug: 'top-5-post-workout-foods-for-muscle-recovery',
    category: 'NUTRITION',
    summary: 'Discover optimal macronutrients to accelerate muscle repair.',
    content: '## Importance of Nutrition\n\nConsuming adequate protein...',
    thumbnailUrl: 'https://images.unsplash.com/photo-nutrition.jpg',
    status: blog_status_enum.PUBLISHED,
    authorId: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    createdAt: new Date('2026-11-06T12:00:00.000Z'),
    updatedAt: new Date('2026-11-06T12:00:00.000Z'),
    author: {
      id: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
      email: 'coach@omnigym.com',
      avatarUrl: 'https://images.unsplash.com/coach.jpg',
      staff: { fullName: 'Alex Nguyen' },
      managers: null,
      system_admins: null,
    },
  };

  const sampleRelatedArticles = [
    {
      id: 'c81e728d-9d4c-2f63-1248-3c9f2b1dcb5a',
      title: 'Hydration Protocols for High-Intensity Training',
      slug: 'hydration-protocols-for-high-intensity-training',
      category: 'NUTRITION',
      summary: 'Electrolyte replenishment strategies to maximize muscular endurance.',
      thumbnailUrl: 'https://images.unsplash.com/photo-hydration.jpg',
      createdAt: new Date('2026-11-05T09:00:00.000Z'),
    },
    {
      id: 'd92f839e-ae5d-3g74-2359-4d0g3c2edc6b',
      title: 'Micronutrient Deficiencies in Heavy Lifters',
      slug: 'micronutrient-deficiencies-in-heavy-lifters',
      category: 'NUTRITION',
      summary: 'Zinc, Magnesium and Vitamin D optimization.',
      thumbnailUrl: 'https://images.unsplash.com/photo-vitamins.jpg',
      createdAt: new Date('2026-11-04T15:00:00.000Z'),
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
        findFirst: jest.fn(),
        findMany: jest.fn(),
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
      ],
    }).compile();

    service = module.get<BlogsService>(BlogsService);
    controller = module.get<BlogsController>(BlogsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // Test Case 1 (Happy Path): Valid slug of PUBLISHED article -> returns HTTP 200 with details and related articles
  it('[UC09_UTC01_HAPPY_PATH] should retrieve published article details and related articles successfully', async () => {
    prisma.blog.findFirst.mockResolvedValue(samplePublishedArticle);
    prisma.blog.findMany.mockResolvedValue(sampleRelatedArticles);

    const result = await controller.getPublicArticleBySlug('top-5-post-workout-foods-for-muscle-recovery');

    expect(prisma.blog.findFirst).toHaveBeenCalledWith({
      where: {
        slug: 'top-5-post-workout-foods-for-muscle-recovery',
        isDeleted: false,
        status: blog_status_enum.PUBLISHED,
      },
      include: expect.objectContaining({
        author: expect.any(Object),
      }),
    });

    expect(prisma.blog.findMany).toHaveBeenCalledWith({
      where: {
        category: 'NUTRITION',
        id: { not: samplePublishedArticle.id },
        isDeleted: false,
        status: blog_status_enum.PUBLISHED,
      },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: {
        id: true,
        title: true,
        slug: true,
        category: true,
        summary: true,
        thumbnailUrl: true,
        createdAt: true,
      },
    });

    expect(result.id).toBe(samplePublishedArticle.id);
    expect(result.title).toBe(samplePublishedArticle.title);
    expect(result.slug).toBe(samplePublishedArticle.slug);
    expect(result.status).toBe(blog_status_enum.PUBLISHED);
    expect(result.relatedArticles).toHaveLength(2);
    expect(result.relatedArticles[0].slug).toBe('hydration-protocols-for-high-intensity-training');
  });

  // Test Case 2 (Block Unpublished Articles - BR-052): DRAFT, PENDING_REVIEW, or ARCHIVED -> 404 Not Found
  it('[UC09_UTC02_BR052_UNPUBLISHED] should throw NotFoundException when article status is not PUBLISHED (e.g. DRAFT, PENDING_REVIEW, ARCHIVED)', async () => {
    // When DB has a DRAFT or PENDING_REVIEW article, findFirst with status=PUBLISHED returns null
    prisma.blog.findFirst.mockImplementation(({ where }) => {
      expect(where.status).toBe(blog_status_enum.PUBLISHED);
      expect(where.isDeleted).toBe(false);
      return Promise.resolve(null);
    });

    await expect(
      controller.getPublicArticleBySlug('draft-exercise-technique-guide'),
    ).rejects.toThrow(NotFoundException);

    await expect(
      controller.getPublicArticleBySlug('draft-exercise-technique-guide'),
    ).rejects.toThrow('Article not found or unavailable.');
  });

  // Test Case 3 (Block Soft-Deleted Articles - BR-053): isDeleted = true -> 404 Not Found
  it('[UC09_UTC03_BR053_SOFT_DELETED] should throw NotFoundException when article is soft-deleted (isDeleted = true)', async () => {
    // Soft-deleted article is filtered out by where: { isDeleted: false }
    prisma.blog.findFirst.mockImplementation(({ where }) => {
      expect(where.isDeleted).toBe(false);
      return Promise.resolve(null);
    });

    await expect(
      controller.getPublicArticleBySlug('deleted-recovery-methods'),
    ).rejects.toThrow(NotFoundException);

    await expect(
      controller.getPublicArticleBySlug('deleted-recovery-methods'),
    ).rejects.toThrow('Article not found or unavailable.');
  });

  // Test Case 4 (Article Not Found - EX-01): Slug does not exist in DB -> 404 Not Found
  it('[UC09_UTC04_EX01_NOT_FOUND] should throw NotFoundException when article slug does not exist in the database', async () => {
    prisma.blog.findFirst.mockResolvedValue(null);

    await expect(
      controller.getPublicArticleBySlug('non-existent-fitness-slug'),
    ).rejects.toThrow(NotFoundException);

    await expect(
      controller.getPublicArticleBySlug('non-existent-fitness-slug'),
    ).rejects.toThrow('Article not found or unavailable.');
  });

  // Test Case 5 (Related Articles Filter & Constraint): Must share category, exclude current article, and be PUBLISHED
  it('[UC09_UTC05_RELATED_ARTICLES] should query related articles from the same category, excluding current article and requiring PUBLISHED status', async () => {
    prisma.blog.findFirst.mockResolvedValue(samplePublishedArticle);
    prisma.blog.findMany.mockResolvedValue(sampleRelatedArticles);

    const result = await service.getPublicArticleBySlug(samplePublishedArticle.slug);

    expect(prisma.blog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          category: 'NUTRITION',
          id: { not: samplePublishedArticle.id },
          isDeleted: false,
          status: blog_status_enum.PUBLISHED,
        },
        orderBy: { createdAt: 'desc' },
        take: 3,
      }),
    );

    expect(result.relatedArticles).toHaveLength(2);
    result.relatedArticles.forEach((item: any) => {
      expect(item.category).toBe(samplePublishedArticle.category);
      expect(item.id).not.toBe(samplePublishedArticle.id);
    });
  });

  // Test Case 6 (Public Access without Token - BR-001): Endpoint has no JwtAuthGuard or RolesGuard
  it('[UC09_UTC06_BR001_PUBLIC_ACCESS] should verify getPublicArticleBySlug has no JwtAuthGuard or RolesGuard on method', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, BlogsController.prototype.getPublicArticleBySlug);
    // Method-level guards must be undefined or empty for public access (BR-001)
    expect(guards).toBeUndefined();
  });
});
