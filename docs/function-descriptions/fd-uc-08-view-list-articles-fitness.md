# 3.8 Function: View List Articles & Fitness (UC-08)

## 3.8.1 Function Description
- **Primary Actor:** Guest, Customer
- **Secondary Actors:** None
- **Interface:** Web Portal Public Fitness Blog Interface (`/knowledge`)
- **Data Processing Overview:**
  1. The user (an unauthenticated Guest or logged-in Customer) navigates to the fitness blog catalog page (`/knowledge`) or modifies search keyword, category filter, or pagination page.
  2. The frontend web application dispatches a public HTTP `GET /api/blogs/public` request with query string parameters: `search`, `category`, `page`, and `limit`.
  3. **Public Access Verification (BR-001):** The endpoint is completely open to the public; no `JwtAuthGuard` or `RolesGuard` is enforced, allowing seamless access without requiring authentication tokens.
  4. **Query DTO Parsing & Validation:** The NestJS `ValidationPipe` validates the `PublicBlogQueryDto`:
     - `category`: Optional string restricted to `['ALL', 'NUTRITION', 'WORKOUT', 'RECOVERY', 'MINDSET']` (default: `'ALL'`).
     - `search`: Optional string for title and summary keyword lookup.
     - `page`: Integer $\ge 1$ (default: `1`).
     - `limit`: Integer between $1$ and $30$ (default: `9`).
  5. **Editorial Review & Publication Enforcement (BR-052):**
     - The query strictly enforces `status = blog_status_enum.PUBLISHED`. Articles in `DRAFT`, `PENDING_REVIEW`, or `ARCHIVED` statuses are strictly blocked from public visibility.
  6. **Soft-Delete Exclusion (BR-053):**
     - The query strictly enforces `isDeleted = false`. Soft-deleted articles are completely eliminated from public queries.
  7. **Category & Keyword Filtering Execution:**
     - **Category Filter:** If `category` is specified and not `'ALL'`, filters records by `category = query.category.toUpperCase()`.
     - **Keyword Search:** If `search` query is provided, performs case-insensitive matching across `title` and `summary` fields using PostgreSQL `insensitive` contains mode.
  8. **Database Querying:**
     - Queries the `blogs` table with pagination (`skip: (page - 1) * limit`, `take: limit`), ordered chronologically descending (`createdAt: 'desc'`).
     - Concurrently calculates the total matching count via `prisma.blog.count`.
  9. **Data Transformation & Metadata Calculation:**
     - Calculates `totalPages = total === 0 ? 0 : Math.ceil(total / limit)`.
  10. Returns HTTP `200 OK` with paginated payload `{ data: articles, total, page, limit, totalPages }`.
  11. **Frontend Rendering & Interactivity:**
      - If no articles match the criteria (EX-01), the interface renders a polite empty state with an option to reset filters.
      - On default view (Page 1, category "ALL", no search), the newest article is featured prominently in the hero banner card (`Featured Article`).
      - The remaining articles are rendered in a 3-column responsive grid with thumbnails, category tags, read times, titles, summaries, and publication dates.
      - Clicking any article card navigates smoothly to `/knowledge/${article.slug}`.

---

## 3.8.2 Screen Layout

*Figure 08: Fitness Blog Catalog Screen*

The public fitness blog catalog features OmniGym's Emerald Green brand design system with a dark visual aesthetic (`#090d14` background, `#111622` card containers, and `emerald-500` accents):

- **Header Section:**
  - **Catalog Headline:** "Fitness Blog" title with Emerald badge "OmniGym Training, Nutrition & Wellness Articles".
  - **Live Search Input Field:** Real-time search input with search icon, clear button, and placeholder "Search articles...".
- **Category Filter Tabs (Pill Tabs):**
  - Pill navigation tabs: `All`, `Nutrition`, `Workout`, `Recovery`, `Mindset`. Active tab highlighted in solid Emerald Green (`bg-emerald-500 text-zinc-950 font-semibold`).
- **Featured Article Hero Card:**
  - Displays the latest article prominently at the top:
    - **Left Section (Banner):** Large responsive cover thumbnail with fallback graphics and category indicator.
    - **Right Section (Details):** Category pill badge, read time estimate, publication date, two-line bold title, three-line summary, and "Read Article" action link with arrow icon.
- **Articles Grid Section (3-Column Responsive Grid):**
  - **Section Header:** "More Fitness Articles" or "Published Articles" with total count indicator.
  - **Grid Cards (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`):**
    - 16:9 aspect ratio cover image with category badge.
    - Reading duration estimate and calendar publication date.
    - Two-line truncated title (`line-clamp-2`) with hover glow in Emerald green.
    - Two-line excerpt summary (`line-clamp-2`).
    - Footer with publication date and "Read Article" navigation action with external link arrow.
- **Empty State Display (EX-01):**
  - Circular book icon in emerald circle, polite notice: *"No published articles found matching your criteria. Try searching with different keywords or select another category."*, and "Reset Filters" action button.
- **Pagination Bar:**
  - Previous / Next buttons with page number buttons ($1, 2, 3\dots$) when `totalPages > 1`.

---

## 3.8.3 Function Details

### Input Data
| Data Name | Description |
| :--- | :--- |
| `category` | Editorial category filter (`ALL`, `NUTRITION`, `WORKOUT`, `RECOVERY`, `MINDSET`) |
| `search` | Keyword string to search case-insensitively across article title and summary |
| `page` | 1-based page index for pagination (default: 1) |
| `limit` | Number of articles per page (default: 9, max: 30) |

### Validation Rules
- `category`: Must be one of `['ALL', 'NUTRITION', 'WORKOUT', 'RECOVERY', 'MINDSET']`. Case-insensitive transform applied.
- `search`: Must be a string if provided; leading and trailing whitespaces trimmed.
- `page`: Must be an integer $\ge 1$.
- `limit`: Must be an integer between $1$ and $30$.
- `isDeleted`: Hardcoded to `false` in database query (BR-053).
- `status`: Hardcoded to `PUBLISHED` in database query (BR-052).

### Output Data
| Data Name | Description |
| :--- | :--- |
| `data` | Array of published article objects containing: `id`, `title`, `slug`, `category`, `summary`, `content`, `thumbnailUrl`, `authorId`, `status`, `createdAt`, `updatedAt`, and nested `author` object (`id`, `email`, `avatarUrl`, `fullName`) |
| `total` | Total number of published articles matching query criteria |
| `page` | Current page number |
| `limit` | Articles limit per page |
| `totalPages` | Total calculated pages (`Math.ceil(total / limit)`) |
