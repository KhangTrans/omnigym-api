# 3.51.4 Function: Delete Blog Post (UC-51.4)

## 3.51.4.1 Function Description
- **Primary Actor:** Staff, Manager, Administrator
- **Secondary Actors:** None
- **Interface:** Management Dashboard (`/admin/blogs` - Confirmation Modal `BlogDeleteModal`)
- **Data Processing Overview:**
  1. An authenticated Staff, Manager, or Administrator locates a target blog post in the article management table (`/admin/blogs`).
  2. The table interface dynamically checks actor role and article author ownership:
     - If the logged-in user is a **Manager** and the article was authored by another Manager, the delete button is disabled with tooltip: *"Cannot delete post from another manager"*.
     - If the logged-in user is a **Manager** and the article was authored by an Administrator, the delete button is disabled with tooltip: *"Cannot delete post authored by an administrator"*.
     - If the logged-in user is **Staff** and the article was authored by someone else, the delete button is disabled with tooltip: *"You can only request deletion for your own articles"*.
     - Otherwise, the delete button (trash icon) is active and clickable.
  3. Clicking the delete button opens the confirmation modal (`BlogDeleteModal`), displaying context-tailored copy:
     - **Staff Actor:** Prompts confirmation that submitting will send a deletion request to the Manager for approval, changing status to `ARCHIVED`.
     - **Manager / Administrator Actor:** Prompts confirmation of immediate soft-deletion and unpublishing from public view.
  4. The user confirms by clicking the action button ("Request Deletion" for Staff or "Confirm Delete" for Manager/Admin), which dispatches an HTTP `DELETE /api/blogs/:id` request with Bearer JWT token.
  5. **Authentication & Authorization (RBAC):** Request is intercepted by `JwtAuthGuard` and `RolesGuard`, verifying the caller holds `STAFF`, `MANAGER`, `SYSTEM_ADMIN`, or `ADMIN` role. Missing or expired token returns `401 Unauthorized`. Non-editorial roles (Customer, Guest, Trainer) receive `403 Forbidden`.
  6. **UUID Format Validation:** The path parameter `:id` is validated by NestJS `ParseUUIDPipe`. If the string is not a valid UUID format, the server halts and returns `400 Bad Request`.
  7. **Entity Existence & Soft-Delete Verification (BR-053):**
     - Queries the database for the article: `prisma.blog.findFirst({ where: { id }, include: { author: ... } })`.
     - If the record does not exist or if `isDeleted === true`, the server throws `NotFoundException('Blog not found or already deleted.')` returning HTTP `404 Not Found`.
  8. **Role-Based Business Logic & Peer Protection:**
     - **Case 1: Staff Actor:**
       - Compares actor UUID against article `authorId`.
       - If `blog.authorId !== currentUserId`, throws `ForbiddenException('Staff can only request deletion for their own articles.')` (HTTP `403 Forbidden`).
       - If author matches, updates article `status = blog_status_enum.ARCHIVED` and `updatedAt = now()`. The soft-delete flag `isDeleted` remains `false`.
       - Returns `{ message: 'Deletion request submitted successfully. Awaiting Manager approval.' }`.
     - **Case 2: Manager Actor:**
       - Inspects author profile relation in database:
         - If `blog.authorId !== currentUserId` and author has a `Manager` record, throws `ForbiddenException('You cannot delete a blog post authored by another Manager.')` (HTTP `403 Forbidden`).
         - If `blog.authorId !== currentUserId` and author has a `SystemAdmin` record, throws `ForbiddenException('You cannot delete a blog post authored by an Administrator.')` (HTTP `403 Forbidden`).
       - If actor is the author or the author is Staff, executes soft-delete:
         ```typescript
         await this.prisma.blog.update({
           where: { id },
           data: {
             isDeleted: true,
             deletedAt: new Date(),
             deletedBy: currentUserId,
             updatedAt: new Date(),
           },
         });
         ```
       - Returns `{ message: 'Blog post deleted successfully.' }`.
     - **Case 3: Administrator Actor:**
       - Unrestricted soft-delete authorization across all articles.
       - Updates `isDeleted = true`, `deletedAt = now()`, `deletedBy = currentUserId` (BR-053 & BR-072).
       - Returns `{ message: 'Blog post deleted successfully.' }`.
  9. **Client UI State Update:** On receiving HTTP `200 OK`, the client displays a success toast notification in English, closes the modal, and calls SWR `mutate()` to refresh the blog management table in real time.

---

## 3.51.4.2 Screen Layout

*Figure 51.4: Delete Blog Confirmation Dialog*

The confirmation modal is presented as a focused dialog with a dark backdrop (`bg-black/80 backdrop-blur-sm`) and styled with OmniGym's dark mode visual identity:

- **Modal Header:**
  - Alert Icon: Rose-tinted warning triangle icon (`AlertTriangle`) in a rounded badge (`bg-rose-500/10 text-rose-400 border border-rose-500/20`).
  - Close Button ("X"): Gray icon button in the upper-right corner that dismisses the modal without changes.
  - Dialog Title: "Delete Blog Post" in bold white text (`text-lg font-bold text-white`).
- **Modal Body Description:**
  - Text for Staff: *"Are you sure you want to request deletion for \"[Article Title]\"? This will send a deletion request to the Manager for approval."*
  - Text for Manager / Administrator: *"Are you sure you want to delete \"[Article Title]\"? This will immediately remove the post from public view."*
- **Modal Footer Actions:**
  - Cancel Button: Neutral dark gray button (`bg-zinc-800 hover:bg-zinc-700 text-zinc-300`), closes dialog without modifying database state.
  - Confirm / Request Button:
    - Manager / Admin: Red action button (`bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/20`) with trash icon and label "Confirm Delete" (or "Deleting..." while in flight).
    - Staff: Red/rose action button with send icon and label "Request Deletion" (or "Submitting..." while in flight).
- **Table Row Integration (`/admin/blogs`):**
  - Delete Action Icon (Trash2):
    - Enabled state: Zinc-400 hovering to Rose-400 with tooltip "Delete Article" (Manager/Admin) or "Request Deletion" (Staff).
    - Disabled state: Zinc-600 with 40% opacity and explanatory tooltip ("Cannot delete post from another manager" or "You can only request deletion for your own articles").

---

## 3.51.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Unique UUID of the blog post to delete or request deletion for (Path parameter). |
| `Authorization` | Bearer JWT access token containing actor identity (`sub`), email, and roles. |

### Validation Rules

- **UUID Format:** The `:id` parameter must be a valid UUID v4 format (`ParseUUIDPipe`).
- **Entity Existence & Soft-Delete (BR-053):** The article record must exist in PostgreSQL table `blogs` and must have `is_deleted = false`. Soft-deleted or non-existent articles trigger HTTP `404 Not Found`.
- **Role Permissions (RBAC):**
  - Only accounts with role `STAFF`, `MANAGER`, `SYSTEM_ADMIN`, or `ADMIN` can invoke `DELETE /api/blogs/:id`.
  - Staff members can only submit deletion requests for articles they personally authored (`blog.authorId === currentUser.id`). Attempting to delete articles by other staff or managers triggers HTTP `403 Forbidden`.
  - Managers can soft-delete articles authored by Staff or their own articles. Attempting to delete articles authored by peer Managers or Administrators triggers HTTP `403 Forbidden`.
  - Administrators have global soft-delete privileges on all articles.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `message` | Success notification message string in English: `"Blog post deleted successfully."` (for Manager/Admin soft-delete) or `"Deletion request submitted successfully. Awaiting Manager approval."` (for Staff deletion request). |
