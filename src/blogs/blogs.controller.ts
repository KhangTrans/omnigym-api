import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { BlogsService } from './blogs.service';
import { CreateBlogDto } from './dto/create-blog.dto';
import { UpdateBlogDto } from './dto/update-blog.dto';
import { UploadBlogThumbnailDto } from './dto/upload-blog-thumbnail.dto';
import { BlogQueryDto } from './dto/blog-query.dto';
import { PublicBlogQueryDto } from './dto/public-blog-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../auth/enums/role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/auth.interface';

@ApiTags('Blogs')
@Controller('blogs')
export class BlogsController {
  constructor(private readonly blogsService: BlogsService) {}

  @Post('upload-thumbnail')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Upload blog cover thumbnail image to CDN',
    description:
      'Uploads an image file (Base64 Data URI) to Cloudinary CDN and returns a secure public HTTPS URL.',
  })
  @ApiResponse({
    status: 200,
    description: 'Image uploaded successfully.',
    schema: {
      example: {
        url: 'https://res.cloudinary.com/demo/image/upload/omnigym/blogs/sample.jpg',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Invalid image format or size exceeds 5MB.',
  })
  async uploadThumbnail(@Body() dto: UploadBlogThumbnailDto) {
    return this.blogsService.uploadThumbnail(dto.file);
  }

  /**
   * UC-51.1: View Blog List (Staff / Manager / Admin)
   * Retrieves a paginated list of blog articles with optional keyword search,
   * category, and status filters. Excludes soft-deleted articles (BR-053).
   */
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'View blog list for Staff/Manager/Admin (UC-51.1)',
    description:
      'Retrieves a paginated list of blog articles with optional keyword search, category, and status filters. Excludes soft-deleted articles (BR-053).',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of blog articles retrieved successfully.',
    schema: {
      example: {
        data: [
          {
            id: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
            title: 'Top 5 Post-Workout Foods for Muscle Recovery',
            slug: 'top-5-post-workout-foods-for-muscle-recovery',
            category: 'NUTRITION',
            summary:
              'Discover the optimal balance of macronutrients to accelerate muscle repair.',
            content:
              '## Importance of Nutrition\n\nConsuming adequate protein...',
            thumbnailUrl:
              'https://images.unsplash.com/photo-1517838277536-f5f99be501cd',
            status: 'PUBLISHED',
            authorId: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
            isDeleted: false,
            deletedAt: null,
            deletedBy: null,
            createdAt: '2026-11-06T12:00:00.000Z',
            updatedAt: '2026-11-06T12:00:00.000Z',
            author: {
              id: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
              email: 'staff@omnigym.com',
              avatarUrl: null,
              fullName: 'Alex Nguyen',
            },
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Missing or invalid authentication token.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden - Insufficient permissions (Customer or Guest cannot view management blog list).',
  })
  async getBlogList(@Query() query: BlogQueryDto) {
    return this.blogsService.getBlogList(query);
  }

  /**
   * UC-51.2: Create Blog Post (Staff / Manager / Admin)
   * Creates a new blog article in the system with editorial role validation (BR-052).
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new blog article (UC-51.2)',
    description:
      'Allows gym staff, managers, and administrators to compose and submit blog posts. Enforces editorial review policies (BR-052): Staff submissions default to Draft or Pending Review, while Managers/Admins can publish directly.',
  })
  @ApiResponse({
    status: 201,
    description: 'Blog article created successfully.',
    schema: {
      example: {
        id: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
        title: 'Top 5 Post-Workout Foods for Muscle Recovery',
        slug: 'top-5-post-workout-foods-for-muscle-recovery',
        category: 'NUTRITION',
        summary:
          'Discover the optimal balance of macronutrients to accelerate muscle repair.',
        content:
          '## Importance of Nutrition\n\nConsuming adequate protein within 45 minutes of training...',
        thumbnailUrl:
          'https://images.unsplash.com/photo-1517838277536-f5f99be501cd',
        status: 'PENDING_REVIEW',
        authorId: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
        createdAt: '2026-11-06T12:00:00.000Z',
        updatedAt: '2026-11-06T12:00:00.000Z',
        author: {
          id: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
          email: 'staff@omnigym.com',
          avatarUrl: null,
          staff: { fullName: 'Alex Nguyen' },
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Bad Request - Validation error on input fields (missing title, invalid category, etc.).',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Missing or invalid authentication token.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden - Insufficient permissions (Customer or Guest cannot create blogs).',
  })
  async createBlog(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateBlogDto,
  ) {
    return this.blogsService.createBlog(dto, user);
  }

  /**
   * UC-08: View List Articles & Fitness (Guest, Customer)
   * Public read-only endpoint for browsing published fitness articles.
   * Public access without authentication token (BR-001).
   * Excludes unapproved/draft articles (BR-052) and soft-deleted articles (BR-053).
   */
  @Get('public')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'View published fitness articles for Guest/Customer (UC-08)',
    description:
      'Retrieves a paginated list of published fitness articles for public browsing. Strictly enforces BR-052 (status = PUBLISHED) and BR-053 (is_deleted = false). Public endpoint accessible without authentication token.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of published articles retrieved successfully.',
    schema: {
      example: {
        data: [
          {
            id: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
            title: 'Top 5 Post-Workout Foods for Muscle Recovery',
            slug: 'top-5-post-workout-foods-for-muscle-recovery',
            category: 'NUTRITION',
            summary:
              'Discover the optimal balance of macronutrients to accelerate muscle repair.',
            content:
              '## Importance of Nutrition\n\nConsuming adequate protein...',
            thumbnailUrl:
              'https://images.unsplash.com/photo-1517838277536-f5f99be501cd',
            status: 'PUBLISHED',
            authorId: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
            isDeleted: false,
            deletedAt: null,
            deletedBy: null,
            createdAt: '2026-11-06T12:00:00.000Z',
            updatedAt: '2026-11-06T12:00:00.000Z',
            author: {
              id: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
              email: 'coach@omnigym.com',
              avatarUrl: null,
              fullName: 'Alex Nguyen',
            },
          },
        ],
        total: 1,
        page: 1,
        limit: 9,
        totalPages: 1,
      },
    },
  })
  async getPublicArticles(@Query() query: PublicBlogQueryDto) {
    return this.blogsService.getPublicArticles(query);
  }

  /**
   * UC-09: View Detail Articles & Fitness (Guest, Customer)
   * Public read-only endpoint for viewing the full content of a published article.
   * Open to unauthenticated Guests and registered Customers without authentication token (BR-001).
   * Excludes unapproved/draft articles (BR-052) and soft-deleted articles (BR-053).
   * Returns complete article details along with up to 3 related articles (AF-1).
   */
  @Get('public/:slug')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get published fitness article details by slug (UC-09)',
    description:
      'Retrieves the full content of a published fitness article by its URL slug. Strictly enforces BR-001 (public read-only access), BR-052 (status = PUBLISHED), and BR-053 (is_deleted = false). Includes up to 3 related articles from the same category.',
  })
  @ApiResponse({
    status: 200,
    description: 'Article details and related articles retrieved successfully.',
    schema: {
      example: {
        id: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
        title: 'Top 5 Post-Workout Foods for Muscle Recovery',
        slug: 'top-5-post-workout-foods-for-muscle-recovery',
        category: 'NUTRITION',
        summary:
          'Discover the optimal balance of macronutrients to accelerate muscle repair.',
        content: '## Importance of Nutrition\n\nConsuming adequate protein...',
        thumbnailUrl:
          'https://images.unsplash.com/photo-1517838277536-f5f99be501cd',
        status: 'PUBLISHED',
        authorId: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
        createdAt: '2026-11-06T12:00:00.000Z',
        updatedAt: '2026-11-06T12:00:00.000Z',
        author: {
          id: 'e2a9b6c0-1234-5678-abcd-ef0123456789',
          email: 'coach@omnigym.com',
          avatarUrl: null,
          fullName: 'Alex Nguyen',
        },
        relatedArticles: [
          {
            id: 'c81e728d-9d4c-2f63-1248-3c9f2b1dcb5a',
            title: 'Hydration Protocols for High-Intensity Training',
            slug: 'hydration-protocols-for-high-intensity-training',
            category: 'NUTRITION',
            summary:
              'Electrolyte replenishment strategies to maximize muscular endurance.',
            thumbnailUrl:
              'https://images.unsplash.com/photo-1548695607-9c73430ba065',
            createdAt: '2026-11-05T09:00:00.000Z',
          },
        ],
      },
    },
  })
  @ApiResponse({
    status: 404,
    description:
      'Not Found - Article not found or unavailable (BR-052, BR-053, EX-01).',
  })
  async getPublicArticleBySlug(@Param('slug') slug: string) {
    return this.blogsService.getPublicArticleBySlug(slug);
  }

  /**
   * UC-51.3: Get Blog Detail by ID (Staff / Manager / Admin)
   * Retrieves full blog article details for editing and viewing.
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get blog article details by ID (UC-51.3)',
    description:
      'Retrieves complete blog post details by UUID for editing and viewing. Excludes soft-deleted articles (BR-053).',
  })
  @ApiResponse({
    status: 200,
    description: 'Blog details retrieved successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Invalid UUID format.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Missing or invalid authentication token.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions.',
  })
  @ApiResponse({
    status: 404,
    description: 'Not Found - Blog not found or has been deleted (BR-053).',
  })
  async getBlogDetailById(@Param('id', ParseUUIDPipe) id: string) {
    return this.blogsService.getBlogDetailById(id);
  }

  /**
   * UC-51.3: Update Blog Post (Staff / Manager / Admin)
   * Updates existing blog post details with editorial re-review rules (BR-052).
   */
  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update blog post (UC-51.3)',
    description:
      'Updates existing blog article details. Enforces editorial review policies (BR-052): Any edit made by Staff automatically resets status to PENDING_REVIEW. Managers and Admins can update directly while preserving or setting PUBLISHED. Soft-deleted articles cannot be modified (BR-053).',
  })
  @ApiResponse({
    status: 200,
    description: 'Blog post updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Bad Request - Validation error on input fields or invalid UUID format.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Missing or invalid authentication token.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions.',
  })
  @ApiResponse({
    status: 404,
    description: 'Not Found - Blog not found or has been deleted (BR-053).',
  })
  async updateBlog(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBlogDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.blogsService.updateBlog(id, dto, user);
  }

  /**
   * UC-51.4: Delete or request deletion of a blog post (Staff / Manager / Admin)
   * Executes soft-delete (BR-053 & BR-072) or sets status to ARCHIVED for managerial review.
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN')
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete or request deletion of a blog post (UC-51.4)',
    description:
      'Allows staff to submit deletion requests for their own blog articles (setting status to ARCHIVED awaiting manager review), and allows managers and administrators to soft-delete articles (BR-053, BR-072). Peer-level protection prevents managers from deleting articles authored by other managers.',
  })
  @ApiResponse({
    status: 200,
    description:
      'Blog post soft-deleted or deletion request submitted successfully.',
    schema: {
      example: {
        message: 'Blog post deleted successfully.',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Invalid UUID format.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Missing or invalid authentication token.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden - Insufficient permissions to delete this blog post.',
  })
  @ApiResponse({
    status: 404,
    description: 'Not Found - Blog not found or already deleted (BR-053).',
  })
  async deleteBlog(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.blogsService.deleteBlog(id, user);
  }
}
