# 3.51.1 Function: View Blog List (UC-51.1)

## 3.51.1.1 Function Description
- **Primary Actor:** Staff, Manager, Administrator
- **Secondary Actors:** None
- **Interface:** Management Dashboard (`/admin/blogs`)
- **Data Processing Overview:**
  1. Gym staff, manager, or administrator accesses the blog and content management module or triggers a search, filter, or pagination change.
  2. The client application dispatches an authenticated HTTP `GET /api/blogs` request with query string parameters: `search`, `status`, `category`, `page`, and `limit`.
  3. **Authentication & Authorization (RBAC):** The request passes through `JwtAuthGuard` and `RolesGuard`. Access is granted strictly to accounts with `STAFF`, `MANAGER`, `SYSTEM_ADMIN`, or `ADMIN` roles. Unauthenticated requests are rejected with `401 Unauthorized`, and unauthorized roles (Customer, Guest, Trainer) receive `403 Forbidden`.
  4. **Query DTO Parsing & Validation:** The NestJS `ValidationPipe` validates the `BlogQueryDto`:
     - `page`: Integer $\ge 1$ (default: `1`).
     - `limit`: Integer between $1$ and $50$ (default: `10`).
     - `status`: Optional enum matching `DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, or `ARCHIVED`.
     - `category`: Optional string representing the editorial category (`NUTRITION`, `WORKOUT`, `RECOVERY`, `MINDSET`).
     - `search`: Optional string for text search.
  5. **Soft-Delete Filtering (BR-053):** The service strictly enforces `isDeleted: false` in the database query. Soft-deleted articles (transferred to trash) are completely excluded from the administrative listing.
  6. **Keyword Search & Filter Criteria Execution:**
     - **Status Filter:** If specified, filters records by `status`.
     - **Category Filter:** If specified, filters records by `category`.
     - **Keyword Search:** Performs a case-insensitive multi-field search (`OR`) matching `title`, `summary`, or author account profiles (`staff.fullName`, `managers.fullName`, `system_admins.fullName`, and `email`).
  7. **Database Pagination & Sorting:** Performs `prisma.blog.findMany` with `skip: (page - 1) * limit`, `take: limit`, and default ordering `createdAt: 'desc'` (newest first), including author account information. Concurrently counts total matching records via `prisma.blog.count`.
  8. **Data Transformation & Metadata Calculation:** Computes `totalPages = total === 0 ? 0 : Math.ceil(total / limit)` and maps author full names and avatars.
  9. Returns HTTP `200 OK` with paginated payload `{ data: blogs, total, page, limit, totalPages }` to the client.

---

## 3.51.1.2 Screen Layout

*Figure 51.1: Blog Management Screen*

The administrative blog management interface is designed with OmniGym's Emerald Green brand design system, featuring a responsive tabular layout with horizontal scrolling protection (`min-w-[980px]` container):

- **Header Bar:**
  - **Module Identifier:** BookOpen icon with "Blog Management" title and descriptive caption.
  - **Refresh Button:** Triggers real-time re-validation of blog records via SWR with an animated spinner.
- **KPI Summary Row:** Four quick-metric cards at the top of the workspace:
  - **Total Articles:** Total count of active blog posts in the gym.
  - **Published:** Total count of published articles currently live.
  - **In Review:** Count of pending articles awaiting manager approval.
  - **Drafts:** Count of private drafts in composition.
- **Filter & Search Toolbar:**
  - **Search Input Field:** Search box with search icon and clear button, supporting real-time debounced queries by title, summary, or author.
  - **Status Filter Dropdown:** Select control with options: `All Statuses`, `Published`, `Pending Review`, `Draft`, `Archived`.
  - **Category Filter Dropdown:** Select control with options: `All Categories`, `Nutrition & Diet`, `Workout & Training`, `Recovery & Mobility`, `Mindset & Habits`.
  - **Clear Filters Button:** Appears when active filters exist to quickly reset queries.
  - **Action Button "Create New Post":** Emerald CTA button linking to `/admin/blogs/create` (UC-51.2).
- **Administrative Blog Data Table (`min-w-[980px]`):**
  - **Column 1 - Article:** Displays a $48 \times 48\text{px}$ rounded cover image thumbnail (with placeholder fallback) and article title (clickable to open Quick View).
  - **Column 2 - Category:** Pill badge with distinctive category color (Nutrition: Emerald, Workout: Teal, Recovery: Cyan, Mindset: Violet).
  - **Column 3 - Author:** Author avatar circle and full name (Alex Nguyen, David Tran, etc.).
  - **Column 4 - Status:** Distinctive status badge:
    - `DRAFT`: Charcoal/Zinc badge (`bg-zinc-800 text-zinc-300`).
    - `PENDING_REVIEW`: Amber badge (`bg-amber-950/50 text-amber-300`).
    - `PUBLISHED`: Emerald Green badge (`bg-emerald-950/50 text-emerald-400`).
    - `ARCHIVED`: Purple badge (`bg-purple-950/50 text-purple-300`).
  - **Column 5 - Created Date:** Creation timestamp formatted as `DD/MM/YYYY`.
  - **Column 6 - Actions:**
    - **Quick View Action:** Opens the Article Quick View modal.
    - **Edit Action:** Navigates to the article editor `/admin/blogs/[id]/edit` (UC-51.3).
    - **Delete Action:** Prompts soft-delete confirmation dialog (UC-51.4).
- **Pagination Controls:**
  - **Range Label:** "Showing X to Y of Z articles".
  - **Page Buttons:** Previous button, numbered page links, and Next button.
- **Article Quick View Modal:** Dialog presenting full cover image, badges, headline, author credentials, creation timestamp, executive summary, and body text excerpt.
- **Delete Confirmation Modal:** Warning dialog confirming article soft-deletion.
- **Empty State Container:** Centered card with illustration, explanatory text, and quick action buttons when no records match filter criteria.

---

## 3.51.1.3 Function Details

### Input Data (Query Parameters)

| Parameter | Type | Required | Default | Description |
| :--- | :--- | :---: | :---: | :--- |
| `search` | String | No | None | Keyword query matching article title, summary, or author name. |
| `status` | Enum | No | None | Filter by publication status (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `ARCHIVED`). |
| `category` | String | No | None | Filter by category (`NUTRITION`, `WORKOUT`, `RECOVERY`, `MINDSET`). |
| `page` | Integer | No | `1` | Pagination page number ($\ge 1$). |
| `limit` | Integer | No | `10` | Number of items per page ($1 \le \text{limit} \le 50$). |

### Validation Rules

- **Role-Based Access Control:** Only users with `STAFF`, `MANAGER`, `SYSTEM_ADMIN`, or `ADMIN` roles are authorized. Customers, trainers, and guests are denied with HTTP 403 Forbidden.
- **Soft-Delete Rule (BR-053):** Only articles with `isDeleted = false` can be retrieved. Articles where `isDeleted = true` must never appear in the active management list.
- **Status Validation:** If supplied, `status` must match one of the predefined enum values in `blog_status_enum`.
- **Page Constraints:** `page` must be an integer greater than or equal to 1.
- **Limit Constraints:** `limit` must be an integer between 1 and 50.
- **Search Sanitization:** Search query strings are trimmed of leading and trailing whitespace.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `data` | Array\<BlogItem\> | List of retrieved blog article records matching filter criteria. |
| `data[].id` | UUID | Unique article identifier (`blog_id`). |
| `data[].title` | String | Article title. |
| `data[].slug` | String | Unique SEO-friendly URL slug. |
| `data[].category` | String | Article category (`NUTRITION`, `WORKOUT`, `RECOVERY`, `MINDSET`). |
| `data[].summary` | String \| null | Brief executive excerpt of the article. |
| `data[].thumbnailUrl` | String \| null | Public CDN image URL for the article thumbnail. |
| `data[].status` | Enum | Publication status (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `ARCHIVED`). |
| `data[].authorId` | UUID | Account UUID of the author. |
| `data[].isDeleted` | Boolean | Soft-delete status (always `false`). |
| `data[].createdAt` | ISO DateTime | Creation timestamp. |
| `data[].updatedAt` | ISO DateTime | Last modification timestamp. |
| `data[].author` | Object | Author profile object containing `id`, `email`, `avatarUrl`, and resolved `fullName`. |
| `total` | Integer | Total number of articles matching the search and filter criteria. |
| `page` | Integer | Current page number. |
| `limit` | Integer | Page size limit. |
| `totalPages` | Integer | Total number of calculated pages. |
