import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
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
import { UploadBlogThumbnailDto } from './dto/upload-blog-thumbnail.dto';
import { BlogQueryDto } from './dto/blog-query.dto';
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
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN' as Role)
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
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN' as Role)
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
            summary: 'Discover the optimal balance of macronutrients to accelerate muscle repair.',
            content: '## Importance of Nutrition\n\nConsuming adequate protein...',
            thumbnailUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd',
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
    description: 'Forbidden - Insufficient permissions (Customer or Guest cannot view management blog list).',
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
  @Roles(Role.STAFF, Role.MANAGER, Role.SYSTEM_ADMIN, 'ADMIN' as Role)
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
        summary: 'Discover the optimal balance of macronutrients to accelerate muscle repair.',
        content: '## Importance of Nutrition\n\nConsuming adequate protein within 45 minutes of training...',
        thumbnailUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd',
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
    description: 'Bad Request - Validation error on input fields (missing title, invalid category, etc.).',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Missing or invalid authentication token.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions (Customer or Guest cannot create blogs).',
  })
  async createBlog(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateBlogDto,
  ) {
    return this.blogsService.createBlog(dto, user);
  }
}
