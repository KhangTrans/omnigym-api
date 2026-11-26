import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { blog_status_enum, Blog, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CreateBlogDto } from './dto/create-blog.dto';
import { UpdateBlogDto } from './dto/update-blog.dto';
import { BlogQueryDto } from './dto/blog-query.dto';
import { PublicBlogQueryDto } from './dto/public-blog-query.dto';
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
   * UC-51.1: View Blog List (Staff / Manager / Admin)
   * Retrieves a paginated list of blog articles with optional keyword search,
   * category, and status filters. Excludes soft-deleted articles (BR-053).
   */
  async getBlogList(query: BlogQueryDto) {
    const page = query.page && Number(query.page) > 0 ? Number(query.page) : 1;
    const limit =
      query.limit && Number(query.limit) > 0
        ? Math.min(Number(query.limit), 50)
        : 10;
    const skip = (page - 1) * limit;

    const where: Prisma.BlogWhereInput = {
      isDeleted: false,
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.category) {
      where.category = query.category.toUpperCase();
    }

    if (query.search && query.search.trim()) {
      const searchTerm = query.search.trim();
      where.OR = [
        { title: { contains: searchTerm, mode: 'insensitive' } },
        { summary: { contains: searchTerm, mode: 'insensitive' } },
        {
          author: {
            staff: {
              fullName: { contains: searchTerm, mode: 'insensitive' },
            },
          },
        },
        {
          author: {
            managers: {
              fullName: { contains: searchTerm, mode: 'insensitive' },
            },
          },
        },
        {
          author: {
            system_admins: {
              fullName: { contains: searchTerm, mode: 'insensitive' },
            },
          },
        },
        {
          author: {
            email: { contains: searchTerm, mode: 'insensitive' },
          },
        },
      ];
    }

    const [blogs, total] = await Promise.all([
      this.prisma.blog.findMany({
        where,
        skip,
        take: limit,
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
      }),
      this.prisma.blog.count({ where }),
    ]);

    const formattedBlogs = blogs.map((blog) => {
      const authorFullName =
        blog.author?.staff?.fullName ||
        blog.author?.managers?.fullName ||
        blog.author?.system_admins?.fullName ||
        blog.author?.email ||
        'OmniGym Editorial';

      return {
        ...blog,
        author: blog.author
          ? {
              ...blog.author,
              fullName: authorFullName,
            }
          : null,
      };
    });

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      data: formattedBlogs,
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * UC-08: View List Articles & Fitness (Guest, Customer)
   * Public read-only catalog of fitness and wellness articles.
   * Strictly enforces BR-052 (status = PUBLISHED) and BR-053 (isDeleted = false).
   */
  async getPublicArticles(query: PublicBlogQueryDto) {
    const page = query.page && Number(query.page) > 0 ? Number(query.page) : 1;
    const limit =
      query.limit && Number(query.limit) > 0
        ? Math.min(Number(query.limit), 30)
        : 9;
    const skip = (page - 1) * limit;

    const where: Prisma.BlogWhereInput = {
      isDeleted: false,
      status: blog_status_enum.PUBLISHED,
    };

    if (query.category && query.category.toUpperCase() !== 'ALL') {
      where.category = query.category.toUpperCase();
    }

    if (query.search && query.search.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { title: { contains: keyword, mode: 'insensitive' } },
        { summary: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [articles, total] = await Promise.all([
      this.prisma.blog.findMany({
        where,
        skip,
        take: limit,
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
      }),
      this.prisma.blog.count({ where }),
    ]);

    const formattedArticles = articles.map((blog) => {
      const authorFullName =
        blog.author?.staff?.fullName ||
        blog.author?.managers?.fullName ||
        blog.author?.system_admins?.fullName ||
        blog.author?.email ||
        'OmniGym Editorial';

      return {
        ...blog,
        author: blog.author
          ? {
              id: blog.author.id,
              email: blog.author.email,
              avatarUrl: blog.author.avatarUrl,
              fullName: authorFullName,
            }
          : null,
      };
    });

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      data: formattedArticles,
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * UC-09: View Detail Articles & Fitness (Guest, Customer)
   * Retrieves complete content of a single published article by its slug URL identifier.
   * Strictly enforces BR-052 (status = PUBLISHED) and BR-053 (isDeleted = false).
   * Also fetches up to 3 related published articles from the same category (AF-1).
   */
  async getPublicArticleBySlug(slug: string) {
    if (!slug || !slug.trim()) {
      throw new NotFoundException('Article not found or unavailable.');
    }

    const cleanSlug = slug.trim();

    const article = await this.prisma.blog.findFirst({
      where: {
        slug: cleanSlug,
        isDeleted: false,
        status: blog_status_enum.PUBLISHED,
      },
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

    if (!article) {
      throw new NotFoundException('Article not found or unavailable.');
    }

    // Retrieve 2-3 related articles in the same category, excluding current article (AF-1)
    const relatedArticles = await this.prisma.blog.findMany({
      where: {
        category: article.category,
        id: { not: article.id },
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

    const authorFullName =
      article.author?.staff?.fullName ||
      article.author?.managers?.fullName ||
      article.author?.system_admins?.fullName ||
      article.author?.email ||
      'OmniGym Editorial';

    return {
      ...article,
      author: article.author
        ? {
            id: article.author.id,
            email: article.author.email,
            avatarUrl: article.author.avatarUrl,
            fullName: authorFullName,
          }
        : null,
      relatedArticles,
    };
  }

  /**
   * UC-51.2: Create Blog Post
   * Handles role-based status enforcement (BR-052), SEO-friendly slug generation,
   * XSS data sanitization, and database persistence.
   */
  async createBlog(
    dto: CreateBlogDto,
    user:
      | JwtPayload
      | { id?: string; sub?: string; role?: string; roles?: string[] },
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
   * UC-51.3: Get Blog Detail by ID (Staff / Manager / Admin)
   * Retrieves single blog article by UUID, excluding soft-deleted articles (BR-053).
   */
  async getBlogDetailById(id: string) {
    const blog = await this.prisma.blog.findFirst({
      where: {
        id,
        isDeleted: false,
      },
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

    if (!blog) {
      throw new NotFoundException('Blog not found or has been deleted.');
    }

    const authorFullName =
      blog.author?.staff?.fullName ||
      blog.author?.managers?.fullName ||
      blog.author?.system_admins?.fullName ||
      blog.author?.email ||
      'OmniGym Editorial';

    return {
      ...blog,
      author: blog.author
        ? {
            ...blog.author,
            fullName: authorFullName,
          }
        : null,
    };
  }

  /**
   * UC-51.3: Edit / Update Blog Post
   * Enforces editorial review policies (BR-052):
   * - If editor is STAFF, article status automatically resets to PENDING_REVIEW.
   * - If editor is MANAGER or ADMIN, requested status (or current status) is honored.
   * - Soft-deleted articles cannot be edited (BR-053).
   * - If title changes, regenerates unique SEO-friendly slug.
   * - Updates updatedAt timestamp and sanitizes content against XSS.
   */
  async updateBlog(
    id: string,
    dto: UpdateBlogDto,
    user:
      | JwtPayload
      | { id?: string; sub?: string; role?: string; roles?: string[] },
  ) {
    // 1. Fetch current blog and verify not soft-deleted (BR-053)
    const currentBlog = await this.prisma.blog.findFirst({
      where: { id },
    });

    if (!currentBlog || currentBlog.isDeleted) {
      throw new NotFoundException('Blog not found or has been deleted.');
    }

    // 2. Determine target publication status per BR-052
    let targetStatus = dto.status || currentBlog.status;
    const userRole = (user?.role || '').toUpperCase();
    const userRoles = (user?.roles || []).map((r: string) => r.toUpperCase());
    const allRoles = Array.from(new Set([userRole, ...userRoles]));

    const isManagerOrAdmin =
      allRoles.includes(Role.SYSTEM_ADMIN) ||
      allRoles.includes('ADMIN') ||
      allRoles.includes(Role.MANAGER);

    const isStaff = allRoles.includes(Role.STAFF) && !isManagerOrAdmin;

    if (isStaff) {
      // Whenever Staff edits an article, automatically reset to PENDING_REVIEW per BR-052
      targetStatus = blog_status_enum.PENDING_REVIEW;
    }

    // 3. Slug Re-generation: if title changed and non-empty, generate new unique slug; else keep old slug
    let slug = currentBlog.slug;
    if (dto.title && dto.title.trim() !== currentBlog.title) {
      slug = await this.generateUniqueSlug(dto.title.trim(), currentBlog.id);
    }

    // 4. Sanitize content and summary against XSS
    const dataToUpdate: Prisma.BlogUpdateInput = {
      status: targetStatus,
      slug,
      updatedAt: new Date(),
    };

    if (dto.title !== undefined) {
      dataToUpdate.title = dto.title.trim();
    }
    if (dto.category !== undefined) {
      dataToUpdate.category = dto.category.trim().toUpperCase();
    }
    if (dto.summary !== undefined) {
      dataToUpdate.summary = dto.summary
        ? this.sanitizeContent(dto.summary).trim() || null
        : null;
    }
    if (dto.content !== undefined) {
      dataToUpdate.content = this.sanitizeContent(dto.content);
    }
    if (dto.thumbnailUrl !== undefined) {
      dataToUpdate.thumbnailUrl = dto.thumbnailUrl?.trim() || null;
    }

    // 5. Persist updates
    const updatedBlog = await this.prisma.blog.update({
      where: { id },
      data: dataToUpdate,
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

    const authorFullName =
      updatedBlog.author?.staff?.fullName ||
      updatedBlog.author?.managers?.fullName ||
      updatedBlog.author?.system_admins?.fullName ||
      updatedBlog.author?.email ||
      'OmniGym Editorial';

    this.logger.log(
      `Blog article updated successfully [ID: ${updatedBlog.id}, Slug: ${slug}, Status: ${targetStatus}] by User: ${user?.sub || (user as any)?.id}`,
    );

    return {
      ...updatedBlog,
      author: updatedBlog.author
        ? {
            ...updatedBlog.author,
            fullName: authorFullName,
          }
        : null,
    };
  }

  /**
   * Automatically generate unique SEO slug from title.
   * Converts diacritics, removes non-alphanumerics, and checks for collisions.
   */
  async generateUniqueSlug(
    title: string,
    excludeBlogId?: string,
  ): Promise<string> {
    const baseSlug = this.slugify(title);
    let candidateSlug = baseSlug;
    let counter = 1;

    // Collision check against existing blogs
    while (await this.isSlugTaken(candidateSlug, excludeBlogId)) {
      counter++;
      candidateSlug = `${baseSlug}-${counter}`;
    }

    return candidateSlug;
  }

  /**
   * Helper to check if slug already exists in database
   */
  private async isSlugTaken(
    slug: string,
    excludeBlogId?: string,
  ): Promise<boolean> {
    const where: Prisma.BlogWhereInput = { slug };
    if (excludeBlogId) {
      where.id = { not: excludeBlogId };
    }
    const existing = await this.prisma.blog.findFirst({
      where,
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

    return (
      raw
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
        .replace(/javascript\s*:/gi, 'blocked-action:')
    );
  }

  /**
   * UC-51.4: Delete Blog Post (Soft Delete / Deletion Request)
   * Enforces role-based deletion policies (BR-053 & BR-072):
   * - Staff can only request deletion for their own articles (sets status to ARCHIVED, isDeleted remains false).
   * - Staff cannot delete another user's article (throws ForbiddenException).
   * - Manager can soft-delete Staff articles or their own articles (sets isDeleted = true, records deletedAt, deletedBy).
   * - Manager cannot delete articles authored by another Manager (throws ForbiddenException).
   * - Admin has full soft-delete privileges on any article.
   * - Throws NotFoundException if article does not exist or has already been soft-deleted.
   */
  async deleteBlog(
    id: string,
    currentUser:
      | JwtPayload
      | { id?: string; sub?: string; role?: string; roles?: string[] },
  ): Promise<{ message: string }> {
    const blog = await this.prisma.blog.findFirst({
      where: { id },
      include: {
        author: {
          select: {
            id: true,
            email: true,
            staff: { select: { id: true, fullName: true } },
            managers: { select: { mgr_id: true, fullName: true } },
            system_admins: { select: { id: true, fullName: true } },
          },
        },
      },
    });

    if (!blog || blog.isDeleted) {
      throw new NotFoundException('Blog not found or already deleted.');
    }

    const currentUserId = currentUser?.sub || (currentUser as any)?.id;
    const userRole = (currentUser?.role || '').toUpperCase();
    const userRoles = (((currentUser as any)?.roles as string[]) || []).map(
      (r) => r.toUpperCase(),
    );
    const allRoles = Array.from(new Set([userRole, ...userRoles]));

    const isAdmin =
      allRoles.includes(Role.SYSTEM_ADMIN) || allRoles.includes('ADMIN');
    const isManager = allRoles.includes(Role.MANAGER);
    const isStaff = allRoles.includes(Role.STAFF) && !isManager && !isAdmin;

    // 1. Staff Deletion Request Flow
    if (isStaff) {
      if (String(blog.authorId) !== String(currentUserId)) {
        throw new ForbiddenException(
          'Staff can only request deletion for their own articles.',
        );
      }

      await this.prisma.blog.update({
        where: { id },
        data: {
          status: blog_status_enum.ARCHIVED,
          updatedAt: new Date(),
        },
      });

      this.logger.log(
        `Staff [ID: ${currentUserId}] requested deletion for article [ID: ${id}] (status set to ARCHIVED)`,
      );

      return {
        message:
          'Deletion request submitted successfully. Awaiting Manager approval.',
      };
    }

    // 2. Manager Deletion Flow (Peer Protection)
    if (isManager && !isAdmin) {
      const isAuthorManager = Boolean(blog.author?.managers);
      const isAuthorAdmin = Boolean(blog.author?.system_admins);

      if (String(blog.authorId) !== String(currentUserId) && isAuthorManager) {
        throw new ForbiddenException(
          'You cannot delete a blog post authored by another Manager.',
        );
      }

      if (String(blog.authorId) !== String(currentUserId) && isAuthorAdmin) {
        throw new ForbiddenException(
          'You cannot delete a blog post authored by an Administrator.',
        );
      }

      await this.prisma.blog.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: currentUserId,
          updatedAt: new Date(),
        },
      });

      this.logger.log(
        `Manager [ID: ${currentUserId}] soft-deleted blog article [ID: ${id}] (BR-053, BR-072)`,
      );

      return {
        message: 'Blog post deleted successfully.',
      };
    }

    // 3. Admin Deletion Flow
    if (isAdmin) {
      await this.prisma.blog.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: currentUserId,
          updatedAt: new Date(),
        },
      });

      this.logger.log(
        `Admin [ID: ${currentUserId}] soft-deleted blog article [ID: ${id}] (BR-053, BR-072)`,
      );

      return {
        message: 'Blog post deleted successfully.',
      };
    }

    throw new ForbiddenException(
      'You do not have permission to delete this post.',
    );
  }
}
