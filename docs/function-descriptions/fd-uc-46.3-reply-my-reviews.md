# 3.46.3 Function: Reply My Reviews (UC-46.3)

## 3.46.3.1 Function Description

- **Primary Actor:** Trainer
- **Secondary Actors:** None
- **Interface:** Web Console (`/trainer/reviews` -> My Reviews Page & Reply Modal).
- **Data Processing Overview:**
  - **Receive:** Accept trainer review response request (`POST /api/trainers/me/reviews/:id/reply`) accompanied by JWT Bearer Token in `Authorization` header and request payload conforming to `ReplyTrainerReviewDto` (`replyComment`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard(Role.TRAINER)`. If token is missing/expired, return HTTP 401 `UnauthorizedException`; if role is unauthorized or account status is not `ACTIVE`, return HTTP 403 `ForbiddenException` (EX-01, EX-06).
  - **Validate Input Payload:** Validate `replyComment` using `class-validator` rules: non-empty string, trimmed, minimum 5 characters, maximum 1000 characters. If invalid, return HTTP 400 `BadRequestException` (EX-02).
  - **Verify Trainer Existence:** Query `trainers` by `id = :userId`. If no matching trainer profile is found, return HTTP 404 `NotFoundException`.
  - **Verify Review Existence:** Query `trainer_reviews` by `trev_id = :id`. If no matching review is found, return HTTP 404 `NotFoundException` (EX-03).
  - **Enforce Review Ownership:** Compare `review.trainerId` with authenticated `trainer.id`. If they do not match, return HTTP 403 `ForbiddenException` (EX-04).
  - **Enforce Single Response Rule (BR-057):** Check whether `review.reply_comment` is already populated. If a reply exists, abort with HTTP 400 `BadRequestException` ("Đánh giá này đã có phản hồi. Vui lòng sử dụng tính năng cập nhật phản hồi.") (EX-05).
  - **Persist Response:** Execute database update on `trainer_reviews` setting `reply_comment = :replyComment` and `updated_at = new Date()`.
  - **Return Response:** Return HTTP 200 OK with the updated review identifier, saved reply comment, and response timestamp.

---

## 3.46.3.2 Screen Layout

*Figure 46.3: Trainer Reply to Client Review Modal*

The Reply modal is displayed when a Trainer clicks the "Reply" button on a pending review in `/trainer/reviews`:

- **Modal Header:**
  - Title: "Reply to Client Review"
  - Close Button: Standard modal dismissal trigger.
- **Client Review Summary Card:**
  - Header: Client full name, customer code badge, star rating icons (`Stars` component), and numeric score `(X/5)`.
  - Content: Client comment text in italics.
  - Package Badge: Associated PT training package name (if applicable).
- **Response Form Section:**
  - Label: "Your Response"
  - Textarea Input: Multi-line textarea with placeholder ("Write a courteous response, thank the client, and address any feedback..."), 1000 character maximum.
  - Character Counter & Constraints: Displays "Minimum 5 characters" and dynamic counter `X / 1000 characters`.
- **Action Buttons (Footer):**
  - "Cancel": Dismisses modal dialog and discards unsaved text input.
  - "Send Response": Primary action button (emerald green) with loading state ("Sending...") that triggers submission. Disabled if content is shorter than 5 characters or submission is in flight.

---

## 3.46.3.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| `Authorization` | JWT access token in `Bearer <token>` format, containing trainer `sub` (Account UUID) and `role`. |
| `id` | Review unique identifier (trev_id, UUID path parameter). |
| `replyComment` | Official response text composed by trainer (string, 5 to 1000 characters, required). |

- **Validation Rules**

- The request must originate from an authenticated session with `TRAINER` role and account status `ACTIVE`; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.
- `id` must be a valid UUID corresponding to an existing record in `trainer_reviews`; returns HTTP 404 `NotFoundException` if not found.
- The review must be addressed to the authenticated trainer (`review.trainerId === trainer.id`); returns HTTP 403 `ForbiddenException` if not owned.
- `replyComment` must be a string between 5 and 1000 characters (after trimming whitespace); empty strings or whitespace-only inputs return HTTP 400 `BadRequestException`.
- The target review must not have an existing official response (BR-057); if already replied, returns HTTP 400 `BadRequestException`.

- **Output Data**

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Success confirmation message ("Phản hồi đánh giá của học viên thành công."). |
| `data.id` | Review identifier (UUID). |
| `data.replyComment` | Saved trainer response text. |
| `data.hasReply` | Boolean flag indicating review now has an official reply (true). |
| `data.updatedAt` | Timestamp when the response was persisted. |
