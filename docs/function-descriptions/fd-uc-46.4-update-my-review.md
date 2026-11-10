# 3.46.4 Function: Update My Review (UC-46.4)

## 3.46.4.1 Function Description

- **Primary Actor:** Trainer (Huấn luyện viên cá nhân).
- **Secondary Actors:** Customer (Học viên).
- **Interface:** Web Modal (`/trainer/reviews` -> Action button: "Edit Reply").
- **Data Processing Overview:**
  - **Receive:** Accept trainer review reply update request (`PUT /api/trainers/me/reviews/:id/reply`) accompanied by JWT Bearer Token in `Authorization` header, review identifier `:id` in URL path, and request payload conforming to `UpdateTrainerReviewReplyDto` (`replyComment`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard(TRAINER)`. If token is invalid or missing, return HTTP 401 `UnauthorizedException`; if account status is not `ACTIVE`, return HTTP 403 `ForbiddenException` (EX-01, EX-06).
  - **Verify Review & Ownership:**
    - Query `trainer_reviews` by `trev_id = :id`. If not found, return HTTP 404 `NotFoundException` (EX-03).
    - Enforce ownership check: verify that `review.trainerId === trainer.id`. If mismatched, return HTTP 403 `ForbiddenException` (EX-04).
  - **Enforce Existing Reply Prerequisite (BR-057):**
    - Check that `review.reply_comment` is not null and not empty. If unreplied, return HTTP 400 `BadRequestException` ("Bài đánh giá này chưa có phản hồi để chỉnh sửa (EX-03)").
  - **Automated Profanity Screening (BR-054):**
    - Screen revised response against automated profanity dictionary. If forbidden keywords are detected, reject with HTTP 400 `BadRequestException` ("Nội dung phản hồi chứa từ ngữ không phù hợp hoặc vi phạm tiêu chuẩn cộng đồng (BR-054)").
  - **Database Mutation & Revision Increment (BR-057):**
    - Update `trainer_reviews` setting `reply_comment = dto.replyComment.trim()`, `updated_at = new Date()`, and increment `edit_count = edit_count + 1`.
  - **Record Immutable Audit Trail (BR-072):**
    - Log audit tracking entry with trainer account ID, review ID, revision count, and client IP address.
  - **Return Response:** Return HTTP 200 OK with updated review payload.

---

## 3.46.4.2 Screen Layout

*Figure 46.4: Trainer Edit Response Modal Dialog*

The edit response modal dialog appears when a Trainer clicks the "Edit Reply" button on any replied review card on `/trainer/reviews`:

- **Modal Header:**
  - Title: "Edit Your Response" with pencil icon (`Pencil`).
  - Subtitle: "Update your official response to member feedback".
  - Close button (X) in upper-right corner.
- **Member Feedback Summary (Top Section):**
  - Member avatar, full name, and customer code badge (`CUS-XXXX`).
  - 5-star rating visual presentation.
  - Member qualitative comment text preview with subtle gray card background.
- **Edit Response Textarea (Middle Section):**
  - Textarea pre-filled with the trainer's existing response text.
  - Character counter: e.g. "125 / 1000 characters" (minimum 5, maximum 1000).
  - Professional guidance helper text: "Keep responses professional, constructive, and respectful. Offensive language is automatically screened."
- **Modal Footer Actions:**
  - "Cancel" button to dismiss without saving.
  - "Update Response" primary emerald button with loading spinner on submit.

---

## 3.46.4.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| `Authorization` | JWT access token in `Bearer <token>` format, containing user `sub` (Account UUID) and `role`. |
| `:id` | Unique UUID of the target trainer review record (`trev_id`) in URL path parameter. |
| `replyComment` | Revised response text string (5 to 1000 characters). |

- **Validation Rules**

- The request must originate from an authenticated session with `TRAINER` role and account status `ACTIVE`; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.
- `replyComment` must be non-empty string between 5 and 1000 characters; invalid length returns HTTP 400 `BadRequestException`.
- `replyComment` must not contain prohibited abusive or vulgar terms matching automated profanity filter (`BR-054`); returns HTTP 400 `BadRequestException`.
- Review must belong to authenticated trainer; mismatch returns HTTP 403 `ForbiddenException`.
- Review must have an existing response; unreplied reviews return HTTP 400 `BadRequestException`.

- **Output Data**

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Success confirmation message ("Cập nhật phản hồi đánh giá của học viên thành công."). |
| `data.id` | Review UUID (`trev_id`). |
| `data.replyComment` | Updated response text string. |
| `data.hasReply` | Boolean flag (`true`). |
| `data.editCount` | Number of times this response has been revised (`edit_count`). |
| `data.updatedAt` | Last modification timestamp. |
