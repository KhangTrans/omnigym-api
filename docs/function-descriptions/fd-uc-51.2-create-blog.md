# 3.51.2 Function: Create Blog Post (UC-51.2)

## 3.51.2.1 Function Description
- **Primary Actor:** Staff, Manager, Administrator
- **Secondary Actors:** None
- **Interface:** Management Dashboard (`/admin/blogs/create`)
- **Data Processing Overview:**
  1. The client receives the article creation submission via HTTP `POST /api/blogs`, containing: `title`, `category`, `summary`, `content`, `thumbnailUrl`, and target `status`.
  2. Input validation is performed by NestJS `ValidationPipe` and `class-validator` decorators (`CreateBlogDto`): `title` must be 5-200 characters, `category` must belong to the permitted categories (`NUTRITION`, `WORKOUT`, `RECOVERY`, `MINDSET`), `content` cannot be empty, and `thumbnailUrl` (if provided) must be a valid HTTP/HTTPS URL.
  3. **Role-Based Status Enforcement (BR-052 - Editorial Moderation):**
     - If the creator holds the **Staff** role: the article can only be saved as a draft (`DRAFT`) or submitted for review (`PENDING_REVIEW`). If Staff attempts to send `PUBLISHED`, the service automatically overrides the status to `PENDING_REVIEW`.
     - If the creator holds the **Manager** or **Admin** role: full authority is granted to publish directly (`PUBLISHED`) or save as `DRAFT`.
  4. **SEO-Friendly Slug Generation:** The system converts the article `title` into a clean URL-safe slug (removing Vietnamese diacritics, special symbols, and replacing spaces with hyphens). If a slug collision is detected in the database, a numeric increment suffix (`-2`, `-3`, etc.) is appended to guarantee uniqueness.
  5. **Data Sanitization & XSS Prevention:** The body content and summary are sanitized to strip malicious `<script>`, `<iframe>`, `<object>`, `<embed>`, inline event handlers (e.g., `onerror=`, `onload=`), and `javascript:` pseudoprotocols before database persistence.
  6. **Database Persistence:** The sanitized article record is persisted in the PostgreSQL `blogs` table with `authorId` linked to the creator's account ID, `isDeleted = false`, and audit timestamps.
  7. Returns HTTP `201 Created` with the full created blog post entity to the client application.

---

## 3.51.2.2 Screen Layout

*Figure 51.2: Create New Blog Post Screen*

The composition screen is designed using OmniGym's Emerald Green brand design system with a responsive two-column layout:

- **Header Bar:**
  - Back link: "Back to Blog Moderation & Reviews" directing to `/admin/blog-reviews`.
  - Screen Title: "Create New Blog Post" with BookOpen icon.
  - Subtitle: Brief guidance on composing fitness and nutrition articles.
  - Action Button "Save as Draft": Saves the article privately with status `DRAFT`.
  - Action Button "Submit for Review" (Staff view): Submits article with status `PENDING_REVIEW`.
  - Action Button "Publish Now" (Manager / Admin view): Publishes article immediately with status `PUBLISHED`.
- **Main Column (Left - 2/3 width):**
  - **Article Title Input:** Text input field with live character counter (`0 / 200`) and live URL slug preview box (`/blogs/[slug]`).
  - **Article Summary / Excerpt Textarea:** Multi-line text field for the executive overview with character counter (`0 / 500`).
  - **Article Content Editor:** Dual-mode Markdown/Rich-Text editor with a formatting toolbar (Bold, Italic, H2, H3, Blockquote, Bullet List, Numbered List, Link, Code Block) and a "Live Preview" tab.
- **Sidebar Column (Right - 1/3 width):**
  - **Category Selector:** Radio selection cards for editorial categories: `Nutrition & Diet`, `Workout & Training`, `Recovery & Mobility`, `Mindset & Habits`.
  - **Cover Image Uploader:** Dual-mode component supporting direct image file upload from device (.jpg, .png, .webp, max 5MB) to Cloud CDN or pasting a direct HTTPS image URL, accompanied by a live aspect-ratio (16:9) image preview card with error fallback and clear button.
  - **Editorial Guidelines Card:** Visual reminder of the publication workflow and review rules under BR-052.

---

## 3.51.2.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `title` | String | Yes | Article headline / title (5 to 200 characters). |
| `category` | String | Yes | Categorical classification: `NUTRITION`, `WORKOUT`, `RECOVERY`, or `MINDSET`. |
| `summary` | String | No | Brief executive excerpt / abstract (maximum 500 characters). |
| `content` | String | Yes | Formatted Markdown / rich-text article body content (minimum 20 characters). |
| `thumbnailUrl` | String | No | Public HTTPS URL for the article thumbnail / cover banner. |
| `status` | Enum | No | Target publication state: `DRAFT`, `PENDING_REVIEW`, `PUBLISHED` (default: `DRAFT`). |

### Validation Rules

- **Mandatory Fields:** `title`, `category`, and `content` are required and cannot be blank or whitespace-only.
- **Title Length:** Must be between 5 and 200 characters.
- **Category Validation:** Must match one of the four valid categories: `NUTRITION`, `WORKOUT`, `RECOVERY`, `MINDSET`.
- **Thumbnail URL Format:** If supplied, must be a well-formed HTTP or HTTPS URL.
- **Editorial Review Policy (BR-052):** Staff accounts cannot assign `PUBLISHED`; any attempt is automatically downgraded to `PENDING_REVIEW`.
- **Soft-Delete Flag (BR-053):** Record is initialized with `isDeleted = false`, `deletedAt = null`, `deletedBy = null`.
- **Audit Trail (BR-072):** System captures `authorId` from the verified JWT payload and records creation timestamps (`createdAt`, `updatedAt`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID | Unique identifier of the created blog article (`blog_id`). |
| `title` | String | Cleaned article title. |
| `slug` | String | Generated unique SEO-friendly URL slug. |
| `category` | String | Assigned category (`NUTRITION`, `WORKOUT`, etc.). |
| `summary` | String \| null | Sanitized article summary or null. |
| `content` | String | Sanitized article body text (free of malicious scripts). |
| `thumbnailUrl` | String \| null | Cover image URL or null. |
| `status` | Enum | Final persisted publication status (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`). |
| `authorId` | UUID | Account UUID of the composing author. |
| `isDeleted` | Boolean | Soft-deletion flag (initialized to `false`). |
| `createdAt` | ISO DateTime | Creation timestamp. |
| `updatedAt` | ISO DateTime | Last updated timestamp. |
| `author` | Object | Author profile details (email, avatarUrl, fullName). |
