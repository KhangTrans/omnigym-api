import { Injectable, Logger } from '@nestjs/common';
import { blog_status_enum, Blog } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CreateBlogDto } from './dto/create-blog.dto';
import { Role } from '../auth/enums/role.enum';
import { JwtPayload } from '../auth/interfaces/auth.interface';

@Injectable()
export class BlogsService {
  private readonly logger = new Logger(BlogsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  /**
   * Upload article cover image to Cloudinary CDN
   */
  async uploadThumbnail(fileData: string): Promise<{ url: string }> {
    const url = await this.cloudinaryService.uploadImage(
      fileData,
      'omnigym/blogs',
    );
    return { url };
  }

  /**
   * UC-51.2: Create Blog Post
   * Handles role-based status enforcement (BR-052), SEO-friendly slug generation,
   * XSS data sanitization, and database persistence.
   */
  async createBlog(
    dto: CreateBlogDto,
    user: JwtPayload | { id?: string; sub?: string; role?: string; roles?: string[] },
  ): Promise<Blog> {
    const authorId = user?.sub || (user as any)?.id;

    // 1. Determine and enforce publication status based on RBAC & BR-052
    const targetStatus = this.determineBlogStatus(dto.status, user);

    // 2. Generate unique SEO-friendly slug
    const slug = await this.generateUniqueSlug(dto.title);

    // 3. Sanitize content against XSS / Script Injection
    const sanitizedContent = this.sanitizeContent(dto.content);
    const sanitizedSummary = dto.summary
      ? this.sanitizeContent(dto.summary)
      : null;

    // 4. Persist to database
    const createdBlog = await this.prisma.blog.create({
      data: {
        title: dto.title.trim(),
        slug,
        category: dto.category.trim().toUpperCase(),
        summary: sanitizedSummary?.trim() || null,
        content: sanitizedContent,
        thumbnailUrl: dto.thumbnailUrl?.trim() || null,
        status: targetStatus,
        authorId,
        isDeleted: false,
      },
      include: {
        author: {
          select: {
            id: true,
            email: true,
            avatarUrl: true,
            system_admins: { select: { fullName: true } },
            managers: { select: { fullName: true } },
            staff: { select: { fullName: true } },
          },
        },
      },
    });

    this.logger.log(
      `Blog article created successfully [ID: ${createdBlog.id}, Slug: ${slug}, Status: ${targetStatus}] by Author: ${authorId}`,
    );

    return createdBlog;
  }

  /**
   * Enforce BR-052:
   * - STAFF can only save as DRAFT or submit for PENDING_REVIEW.
   * - If STAFF sends status = PUBLISHED, automatically override to PENDING_REVIEW.
   * - MANAGER and ADMIN have privileges to publish directly (PUBLISHED) or save as DRAFT.
   */
  determineBlogStatus(
    requestedStatus: blog_status_enum | undefined,
    user: { role?: string; roles?: string[] },
  ): blog_status_enum {
    const userRole = (user?.role || '').toUpperCase();
    const userRoles = (user?.roles || []).map((r) => r.toUpperCase());
    const allRoles = Array.from(new Set([userRole, ...userRoles]));

    const isManagerOrAdmin =
      allRoles.includes(Role.SYSTEM_ADMIN) ||
      allRoles.includes('ADMIN') ||
      allRoles.includes(Role.MANAGER);

    const isStaff = allRoles.includes(Role.STAFF) && !isManagerOrAdmin;

    if (isStaff) {
      // If Staff attempts to publish directly, force status to PENDING_REVIEW per BR-052
      if (requestedStatus === blog_status_enum.PUBLISHED) {
        return blog_status_enum.PENDING_REVIEW;
      }
      return requestedStatus || blog_status_enum.DRAFT;
    }

    // Manager / Admin default to provided status or DRAFT
    return requestedStatus || blog_status_enum.DRAFT;
  }

  /**
   * Automatically generate unique SEO slug from title.
   * Converts diacritics, removes non-alphanumerics, and checks for collisions.
   */
  async generateUniqueSlug(title: string): Promise<string> {
    const baseSlug = this.slugify(title);
    let candidateSlug = baseSlug;
    let counter = 1;

    // Collision check against existing blogs
    while (await this.isSlugTaken(candidateSlug)) {
      counter++;
      candidateSlug = `${baseSlug}-${counter}`;
    }

    return candidateSlug;
  }

  /**
   * Helper to check if slug already exists in database
   */
  private async isSlugTaken(slug: string): Promise<boolean> {
    const existing = await this.prisma.blog.findFirst({
      where: { slug },
      select: { id: true },
    });
    return !!existing;
  }

  /**
   * Convert unicode / Vietnamese text into URL-safe slug
   */
  slugify(text: string): string {
    if (!text) return 'post';

    return (
      text
        .toString()
        .toLowerCase()
        // Replace accented Vietnamese characters
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[đĐ]/g, 'd')
        // Replace non-alphanumeric characters with hyphens
        .replace(/[^a-z0-9]+/g, '-')
        // Remove leading and trailing hyphens
        .replace(/^-+|-+$/g, '') || 'post'
    );
  }

  /**
   * XSS and malicious script sanitization
   */
  sanitizeContent(raw: string): string {
    if (!raw) return '';

    return raw
      // Strip script tags and their contents
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      // Strip iframe, object, embed, applet tags and contents
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
      .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
      .replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, '')
      .replace(/<applet\b[^<]*(?:(?!<\/applet>)<[^<]*)*<\/applet>/gi, '')
      // Strip inline event listeners (e.g. onload=, onerror=, onclick=)
      .replace(/\s+on\w+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/\s+on\w+\s*=\s*[^ >]+/gi, '')
      // Strip javascript: pseudo-protocols
      .replace(/javascript\s*:/gi, 'blocked-action:');
  }
}
