# 3.51.3 Function: Edit Blog Post (UC-51.3)

## 3.51.3.1 Function Description
- **Primary Actor:** Staff, Manager, Administrator
- **Secondary Actors:** None
- **Interface:** Management Dashboard (`/admin/blogs/[id]/edit`)
- **Data Processing Overview:**
  1. The client navigates to the editing screen for a specific blog article. The frontend initiates `GET /api/blogs/:id` to fetch existing article information and populate the edit form.
  2. The server verifies that the article exists by its UUID and that it has not been soft-deleted (`isDeleted = false`). If the article is soft-deleted or non-existent, the server halts processing and returns HTTP `404 Not Found` with message `"Blog not found or has been deleted."` according to **BR-053**.
  3. The editor modifies form fields (Title, Category, Summary, Cover Image URL, Content Editor) and submits changes via HTTP `PUT /api/blogs/:id`.
  4. Input validation is performed by NestJS `ParseUUIDPipe` on `:id` and `class-validator` decorators on `UpdateBlogDto`:
     - `title` (optional, max 200 chars).
     - `category` (optional, must belong to `NUTRITION`, `WORKOUT`, `RECOVERY`, or `MINDSET`).
     - `summary` (optional, max 500 chars).
     - `content` (optional, cannot be empty if provided).
     - `thumbnailUrl` (optional, must be a valid HTTP/HTTPS URL).
     - `status` (optional, must be a valid `blog_status_enum`).
  5. **Role-Based Status Enforcement (BR-052 - Editorial Re-review Lifecycle):**
     - If the editor is **Staff**: Regardless of the article's prior status (including previously `PUBLISHED` articles) and regardless of what status was submitted in the payload, the target status is **mandatorily reset to `PENDING_REVIEW`** upon saving. This prevents unauthorized modification of publicly visible website articles without managerial re-approval.
     - If the editor is **Manager** or **Admin**: Full editorial authority is granted; the user can preserve the status, update and publish directly (`PUBLISHED`), or move the article to `DRAFT` / `ARCHIVED`.
  6. **SEO Slug Re-generation:**
     - If the `title` was altered and differs from `currentBlog.title`, the system generates a new SEO-friendly URL slug using `generateUniqueSlug(newTitle, currentBlog.id)`, appending incremental numerical suffixes if slug collision occurs.
     - If the `title` remains unchanged, the existing `slug` is strictly preserved to prevent breaking live SEO backlinks and index ranking.
  7. **Data Sanitization & XSS Prevention:** Body content and summary are sanitized to strip `<script>`, `<iframe>`, `<object>`, `<embed>`, inline event handlers (e.g., `onerror=`, `onclick=`), and `javascript:` pseudoprotocols.
  8. **Database Persistence:** The updated article record is persisted in the PostgreSQL `blogs` table with an updated `updatedAt` timestamp and returns the updated article entity with author information.

---

## 3.51.3.2 Screen Layout

*Figure 51.3: Edit Blog Post Screen*

The editing screen is built in Next.js 16 and styled with OmniGym's Emerald Green brand design system, pre-filled with existing article data:

- **Header Bar:**
  - Back Link: "Back to Blog Management" directing back to `/admin/blogs`.
  - Screen Title: "Edit Blog Post" with BookOpen icon.
  - Current Status Badge: Displays the current lifecycle status (e.g., `Published`, `Pending Review`, `Draft`).
  - Subtitle: Brief guidance on revising article content, categories, and cover images.
  - Action Button "Cancel": Discards unsaved edits and returns to `/admin/blogs`.
  - Action Button "Save as Draft": Saves the article edits under `DRAFT` status.
  - Action Button "Submit for Re-review" (Staff view): Submits updated article for managerial approval under `PENDING_REVIEW` status.
  - Action Button "Save Changes" (Manager / Admin view): Saves edits while maintaining current publication status.
  - Action Button "Update & Publish" (Manager / Admin view): Publishes edits immediately with status `PUBLISHED`.
- **Notice Banner (Staff view):**
  - Informational amber banner: *"Note: Any updates submitted by staff will be moved to 'Pending Review' for managerial approval."*
- **Main Column (Left - 2/3 width):**
  - **Article Title Input:** Text input pre-filled with existing title, character counter (`x / 200`), and live SEO slug preview (`/blogs/[slug]`). When the title changes, an italic note indicates that a new slug will be assigned.
  - **Article Summary / Excerpt Textarea:** Pre-filled multi-line text input with character counter (`x / 500`).
  - **Article Content Editor:** Markdown / rich-text editor with toolbar controls and live preview tab, pre-populated with existing body content.
- **Sidebar Column (Right - 1/3 width):**
  - **Category Selector:** Radio selection cards pre-selecting the active category (`Nutrition & Diet`, `Workout & Training`, `Recovery & Mobility`, `Mindset & Habits`).
  - **Cover Image Uploader:** Pre-filled with current thumbnail image URL, showing interactive preview, file replacement, and URL paste options.
  - **Article Details Metadata Card:** Displays creation date, last updated date, and original author name.
  - **Editorial Guidelines Card:** Explains the re-review requirements under BR-052.

---

## 3.51.3.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | UUID (Path Param) | Yes | Unique identifier of the blog post to update (`blog_id`). |
| `title` | String | No | Updated article headline (maximum 200 characters). |
| `category` | String | No | Categorical classification: `NUTRITION`, `WORKOUT`, `RECOVERY`, or `MINDSET`. |
| `summary` | String | No | Brief executive excerpt / abstract (maximum 500 characters). |
| `content` | String | No | Formatted Markdown / rich-text article body content (cannot be empty string). |
| `thumbnailUrl` | String | No | Public HTTPS URL for the article thumbnail / cover banner. |
| `status` | Enum | No | Target publication status (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `ARCHIVED`). |

### Validation Rules

- **UUID Format:** Target `:id` must be a valid UUID v4; invalid format yields HTTP `400 Bad Request`.
- **Existence & Soft-Delete (BR-053):** The article must exist in the database with `isDeleted = false`. Soft-deleted articles reject modification with HTTP `404 Not Found`.
- **Title Length:** Maximum 200 characters if provided.
- **Category Permitted Values:** Must belong to `NUTRITION`, `WORKOUT`, `RECOVERY`, `MINDSET` if provided.
- **Content Integrity:** If `content` is supplied, it cannot be empty or blank whitespace.
- **Thumbnail URL Format:** If supplied, must conform to a well-formed HTTP/HTTPS URL protocol.
- **Editorial Re-review Lifecycle (BR-052):** If the authenticated user has role `STAFF`, the target status is unconditionally enforced as `PENDING_REVIEW`. Managers and Admins can retain or set `PUBLISHED`.
- **Slug Uniqueness:** If the title changes, a new unique slug is generated and deduplicated. If the title is unchanged, the existing slug is retained.
- **Audit Timestamp (BR-072):** `updatedAt` is updated to the current timestamp (`new Date()`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID | Identifier of the updated blog article (`blog_id`). |
| `title` | String | Updated article title. |
| `slug` | String | Preserved or newly generated unique SEO URL slug. |
| `category` | String | Updated category (`NUTRITION`, `WORKOUT`, etc.). |
| `summary` | String \| null | Sanitized executive summary or null. |
| `content` | String | Sanitized article body content. |
| `thumbnailUrl` | String \| null | Cover image URL or null. |
| `status` | Enum | Final persisted publication status (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`). |
| `authorId` | UUID | Account UUID of the original author. |
| `isDeleted` | Boolean | Soft-deletion flag (`false`). |
| `createdAt` | ISO DateTime | Creation timestamp. |
| `updatedAt` | ISO DateTime | Timestamp of this update. |
| `author` | Object | Author profile metadata (email, avatarUrl, fullName). |
