# 3.64 Function: Update Gym Review (UC-64)

## 3.64.1 Function Description

- **Interface:** Web Modal Dialog (`/gym-info` -> "Edit Your Review" Button -> `ReviewModal`).
- **Data Processing Overview:**
  - Receive review update request (`PUT /api/gym-info/reviews/:id`) with JWT Bearer Token and `UpdateGymReviewDto` payload.
  - Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard` (`CUSTOMER`).
  - Retrieve existing review by `grev_id` and verify ownership (`review.cus_id === customerId`) and active account status (`status = 'ACTIVE'`).
  - Verify customer has an active membership package (`status = 'ACTIVE'` and `end_date >= current_date`).
  - Verify edit limit (max 2 times per active package cycle) or reset counter to 1 upon package renewal.
  - Screen comment text through automated profanity and offensive language filter.
  - Persist updated star rating, trimmed comment, incremented `edit_count`, associated `cpkg_id`, and `updated_at` in `gym_reviews`.
  - Record append-only system audit log with actor ID, client IP, review ID, and rating changes.
  - Return HTTP 200 OK with updated payload, trigger client-side SWR cache refresh, and recalculate facility average score and star distribution.

---

## 3.64.2 Screen Layout

[Insert UI screenshot here]

*Figure 64: Update Gym Review Screen*

- **Edit Modal Header Panel:** Displays modal title "Edit Gym Review", operational subtitle, and close button (X).
- **Rating Selector Component:** Interactive 5-star rating selector pre-filled with the current review score, allowing adjustments from 1 to 5 stars.
- **Detailed Feedback Textarea:** Multi-line text field pre-populated with existing qualitative feedback, supporting up to 1000 characters with a live character counter.
- **Modal Action Buttons:** "Cancel" button to discard unsaved edits (AF-1) and primary "Save Changes" submit button with loading state indicator ("Saving...").

---

## 3.64.3 Function Details

### Input Data

| Data Name | Description |
|---|---|
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for customer authentication (`Bearer <token>`). |
| `id` | Unique review identifier (UUID) passed via URL path parameter (`/api/gym-info/reviews/:id`). |
| `rating` | Updated star satisfaction rating selected by the member (Integer from `1` to `5`). |
| `comment` | Updated qualitative feedback detailing experience (Optional, string, maximum `1000` characters). |

### Validation Rules

- Must provide a valid, unexpired JWT Bearer Token with role `CUSTOMER`; invalid or missing token returns HTTP 401 Unauthorized.
- Target review record must exist in `gym_reviews`; if not found, throw HTTP 404 NotFoundException ("Không tìm thấy bài đánh giá phòng gym.").
- Authenticated customer must be the author of the review (`review.cus_id === customerId`); unauthorized attempts throw HTTP 403 ForbiddenException ("Bạn không có quyền chỉnh sửa bài đánh giá này.").
- Customer account must be active; suspended or locked accounts throw HTTP 403 ForbiddenException ("Tài khoản hội viên hiện đang bị khóa hoặc ngưng hoạt động.").
- Customer must own at least one valid gym package with `status = 'ACTIVE'` and `end_date >= current_date`; expired packages throw HTTP 400 BadRequestException ("Hội viên chỉ được chỉnh sửa đánh giá khi gói dịch vụ còn hiệu lực.").
- Review cannot exceed 2 edits within the same active package cycle (`edit_count < 2`); exceeding throws HTTP 400 BadRequestException ("Mỗi bài đánh giá chỉ được phép chỉnh sửa tối đa 2 lần trong thời gian gói dịch vụ còn hiệu lực.").
- Comment text must not contain vulgarity or prohibited keywords; violations throw HTTP 400 BadRequestException ("Nội dung đánh giá chứa từ ngữ không phù hợp hoặc vi phạm tiêu chuẩn cộng đồng.").
- Rating must be an integer between 1 and 5; invalid values throw HTTP 400 BadRequestException via ValidationPipe.

### Output Data

| Data Name | Description |
|---|---|
| `statusCode` | HTTP response status code (`200`). |
| `message` | User-facing confirmation message: "Cập nhật đánh giá phòng gym thành công." |
| `data` | Object containing updated review details (`id`, `rating`, `comment`, `editCount`, `maxEditsAllowed: 2`, `remainingEdits`, `updatedAt`). |
