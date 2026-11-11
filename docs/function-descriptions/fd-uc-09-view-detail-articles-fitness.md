# 3.9 Function: View Detail Articles & Fitness (UC-09)

## 3.9.1 Function Description

- **Primary Actor:** Guest, Customer
- **Secondary Actors:** None
- **Interface:** Web Portal Public Fitness Blog Article Detail Interface (`/blog/[slug]`)
- **Data Processing Overview:**
  1. The user (an unauthenticated Guest or logged-in Customer) navigates to an article URL or clicks an article card from the catalog (`/blog`).
  2. The Next.js client component (`ArticleDetailPage`) receives the URL parameter `slug` and dispatches an HTTP `GET /api/blogs/public/${slug}` request via SWR / API client.
  3. **Public Read-Only Access Verification (BR-001):** The endpoint is completely open to the public without requiring `JwtAuthGuard`, `RolesGuard`, or authentication bearer tokens, allowing both Guests and registered Customers equal browsing privileges.
  4. **Query Parameter Handling & Routing Priority:** The NestJS route `@Get('public/:slug')` captures the unique article slug. It is registered ahead of generic routes (`@Get(':id')`) to prevent route parameter collision.
  5. **Editorial Review & Publication Enforcement (BR-052):**
     - The query strictly filters records where `status = blog_status_enum.PUBLISHED`.
     - Any article in `DRAFT`, `PENDING_REVIEW`, or `ARCHIVED` status is strictly hidden and throws `NotFoundException` (HTTP 404).
  6. **Soft-Delete Exclusion (BR-053):**
     - The query strictly enforces `isDeleted = false`. Soft-deleted articles are excluded and throw `NotFoundException` (HTTP 404).
  7. **Database Article Retrieval:**
     - The Service queries the `blogs` table in PostgreSQL by `{ slug, isDeleted: false, status: 'PUBLISHED' }`.
     - If no matching record is found, system raises `NotFoundException('Article not found or unavailable.')` (EX-01).
  8. **Related Articles Query (AF-1):**
     - Concurrently retrieves up to 3 related articles sharing the same category (`category = article.category`), excluding the current article (`id != article.id`), also enforcing `status = 'PUBLISHED'` and `isDeleted = false`, ordered chronologically descending (`createdAt: 'desc'`).
  9. **Response Payload Assembly:**
     - Bundles the article entity with the array of `relatedArticles` and returns HTTP `200 OK`.
  10. **Frontend Rendering & Sanitization:**
      - If the article is not found or unpublished (EX-01), the interface renders a polite 404 state with "Article Not Found", explanation message, and a "Back to Fitness Blog" action button.
      - On successful load, renders the back navigation button, category badge, publication date, prominent title, summary excerpt, hero cover image, structured rich HTML article content, and related articles grid.
      - **Zero Author & Zero Newsletter Compliance:** In strict compliance with business specifications, author biographical boxes, author avatar/name, reading duration estimates, and newsletter subscription forms are completely excluded from the public display.

---

## 3.9.2 Screen Layout

*Figure 09: Fitness Blog Article Detail Screen*

The public article detail screen adheres strictly to OmniGym's Emerald Green brand design system with a dark visual aesthetic (`#090d14` background, `#111622` card containers, and `emerald-500` accents):

- **Top Navigation Bar:**
  - **Back Navigation Link:** "Back to Fitness Blog" link with left arrow icon, navigating directly back to `/blog`.
- **Article Meta Bar:**
  - **Category Pill Badge:** Styled badge displaying category (`NUTRITION`, `WORKOUT`, `RECOVERY`, `MINDSET`) in emerald styling (`border-emerald-500/20 bg-emerald-500/10 text-emerald-400 font-semibold uppercase`).
  - **Publication Date:** Calendar icon and formatted date (`Published DD/MM/YYYY`).
- **Article Container Card (`#111622` with subtle border):**
  - **Article Headline:** Large, bold headline in high-contrast white text (`text-2xl sm:text-4xl font-extrabold`).
  - **Summary Lead Excerpt:** Styled quotation block with emerald accent bar (`border-l-2 border-emerald-500/50`) containing article overview.
  - **Hero Cover Image:** Responsive 16:9 banner displaying Cloudinary/Unsplash thumbnail; graceful gradient fallback with Dumbbell icon if image is missing or fails to load.
  - **Structured Body Content:** Rich-text HTML reader rendering headings (`h2`, `h3`), inline images (`img`), bold text (`strong`), blockquotes, formatted lists, and clean typography with comfortable line height and padding.
- **Related Articles Section (AF-1):**
  - **Section Header:** "Related Articles" with section label "More from this category".
  - **Card Grid (`grid-cols-1 sm:grid-cols-2 md:grid-cols-3`):**
    - 16:9 thumbnail preview with fallback.
    - Category badge and publication date.
    - Two-line truncated article title with emerald hover glow.
    - Two-line excerpt summary.
    - "Read article" navigation trigger with arrow indicator.
- **Error / 404 State Display (EX-01):**
  - Rendered when slug is invalid, draft, or deleted.
  - Circular BookOpen icon in emerald hue.
  - Headline: "Article Not Found".
  - Subtext: "The requested article does not exist or has been unpublished."
  - Call-to-action button: "Back to Fitness Blog" linking to `/blog`.

---

## 3.9.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `slug` | Unique SEO-friendly URL slug string identifying the target article (e.g. `top-5-post-workout-foods-for-muscle-recovery`) |

### Validation Rules

- `slug`: Must be a non-empty string.
- Target article must exist in `blogs` table with `is_deleted = false` (BR-053).
- Target article status must be `PUBLISHED` (BR-052). Any draft or archived article results in `404 Not Found`.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Unique UUID identifier of the article |
| `title` | Full headline title of the article |
| `slug` | URL slug identifier |
| `category` | Editorial category (`NUTRITION`, `WORKOUT`, `RECOVERY`, `MINDSET`) |
| `summary` | Concise introductory summary / excerpt |
| `content` | Full markdown / rich-text body content |
| `thumbnailUrl` | Public CDN HTTPS URL of cover image |
| `status` | Article publication status (`PUBLISHED`) |
| `createdAt` | ISO timestamp of publication |
| `updatedAt` | ISO timestamp of last content modification |
| `relatedArticles` | Array of 2–3 related articles sharing the same category (`id`, `title`, `slug`, `category`, `summary`, `thumbnailUrl`, `createdAt`) |
