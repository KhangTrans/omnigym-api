# 3.52.6 Function: Update Gym Review (UC-52.6)

## 3.52.6.1 Function Description

- **Primary Actor:** Staff
- **Secondary Actors:** Manager, System Admin
- **Interface:** Web Modal (`/admin/blog-reviews` -> Modal "Edit Customer Service Response").
- **Data Processing Overview:**
  - **Receive:** Accept staff review reply update request (`PUT /api/gym-info/reviews/staff/:id/reply`) accompanied by JWT Bearer Token in `Authorization` header, review identifier `:id` in URL route parameter, and JSON body conforming to `UpdateGymReviewReplyDto` (`replyComment`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard` (`STAFF`, `MANAGER`, `SYSTEM_ADMIN`). If token is missing or invalid, return HTTP 401 `UnauthorizedException`; if role is unauthorized, return HTTP 403 `ForbiddenException` (EX-01).
  - **Validate Request Body:** Verify that `replyComment` is a valid string, non-empty, with minimum length of 5 characters and maximum length of 1000 characters. If validation fails, return HTTP 400 `BadRequestException` (EX-02).
  - **Automated Profanity Screening (BR-054):** Screen modified response text against profanity dictionary. If offensive or inappropriate language is detected, return HTTP 400 `BadRequestException` (EX-03).
  - **Verify Review & Prior Reply Existence:** Query `gym_reviews` by `grev_id = :id`. If no matching review record is found, return HTTP 404 `NotFoundException` (EX-04). If the review exists but has no prior response (`reply_comment` is null), return HTTP 400 `BadRequestException` (EX-05).
  - **Persist Updated Response (BR-057, BR-087):** Execute database update on `gym_reviews` setting `reply_comment = :replyComment`, `acc_id = :staffAccountId`, and updating timestamp.
  - **Immutable Audit Logging (BR-072):** Write structured audit log entry recording actor account ID, review ID, client IP address, and updated timestamp.
  - **Return Response:** Return HTTP 200 OK with the updated review confirmation payload, including updated status ("Đã phản hồi"), responder details, and new timestamp.

---

## 3.52.6.2 Screen Layout

*Figure 52.6: Edit Customer Service Response Modal Screen*

The edit response modal dialog is invoked when Staff clicks the "Edit Reply" button on a replied review table row or clicks "Edit Reply" within the Review Detail modal:

- **Modal Header:**
  - Title: "Edit Customer Service Response" with pencil icon (`Pencil`).
  - Close button: "✕" icon to dismiss modal without saving modifications.
- **Review Summary Preview Card:**
  - **Member Name:** Displays customer's full name.
  - **Star Rating:** Golden star icons corresponding to customer's rating (1 to 5 stars).
  - **Submission Date:** Formatted submission timestamp (e.g., "10/01/2026, 17:00").
  - **Customer Comment:** Italicized quotation of the member's qualitative review text.
- **Response Form Section:**
  - **Field Label:** "Official Gym Response Message".
  - **Textarea Input:** Multi-line text field pre-filled with the existing response text, allowing staff to edit and refine the customer service response or resolution notes.
- **Modal Action Buttons:**
  - **Cancel Button:** "Cancel" button to close modal and discard modifications.
  - **Update Response Button:** High-contrast primary button with edit icon (`Pencil`) or spinning indicator (`RefreshCw`) during asynchronous submission.

---

## 3.52.6.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| `id` | Unique gym review identifier (UUID) passed via URL path parameter (`params`). |
| `replyComment` | Modified official response text entered by staff (5 to 1000 characters) passed in JSON body. |
| `Authorization` | JWT access token in `Bearer <token>` format, containing user `sub` (Account UUID) and `role`. |
| `Client-IP` | Client IP address extracted via `@Ip()` decorator for immutable audit logging. |

- **Validation Rules**

- `id` must be a valid UUID format; returns HTTP 404 `NotFoundException` if review does not exist in `gym_reviews`.
- `replyComment` must not be blank after trimming; returns HTTP 400 `BadRequestException` ("Nội dung phản hồi không được để trống.").
- `replyComment` must be between 5 and 1000 characters; returns HTTP 400 `BadRequestException` if out of bounds.
- `replyComment` must not contain profane or prohibited language; returns HTTP 400 `BadRequestException` ("Nội dung phản hồi chứa từ ngữ không phù hợp.").
- The review must have an existing response to edit; returns HTTP 400 `BadRequestException` ("Đánh giá này chưa có phản hồi để chỉnh sửa.") if `reply_comment` is null.
- The request must originate from an authenticated session with `STAFF`, `MANAGER`, or `SYSTEM_ADMIN` role and account status `ACTIVE`; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.

- **Output Data**

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Success confirmation message ("Cập nhật phản hồi đánh giá phòng gym thành công."). |
| `data` | Object containing updated review details (`id`, `replyComment`, `repliedByAccountId`, `repliedByName`, `status`, `updatedAt`). |
