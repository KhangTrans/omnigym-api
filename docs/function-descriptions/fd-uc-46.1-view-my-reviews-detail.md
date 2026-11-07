# 3.46.1 Function: View My Reviews Detail (UC-46.1)

## 3.46.1.1 Function Description

- **Primary Actor:** Trainer
- **Secondary Actors:** None
- **Interface:** Web Console (`/trainer/reviews` -> Review Details Pop-up Modal).
- **Data Processing Overview:**
  - **Receive:** Accept trainer personal review detail request (`GET /api/trainers/me/reviews/:id`) accompanied by JWT Bearer Token in `Authorization` header and review UUID in path parameter.
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard(Role.TRAINER)`. If token is missing/expired, return HTTP 401 `UnauthorizedException`; if role is unauthorized or account status is not `ACTIVE`, return HTTP 403 `ForbiddenException` (EX-01, EX-02).
  - **Verify Trainer Existence:** Query `trainers` by `id = :userId`. If no matching trainer profile is found, return HTTP 404 `NotFoundException` (EX-03).
  - **Verify Review Existence:** Query `trainer_reviews` by `trev_id = :id` joining `customers` and `accounts`. If no matching review is found, return HTTP 404 `NotFoundException` (EX-04).
  - **Enforce Review Ownership:** Compare `review.trainerId` with authenticated `trainer.id`. If they do not match, return HTTP 403 `ForbiddenException` (EX-05).
  - **Query Related Package Context:** If `review.cpkg_id` exists, query `customer_packages` to extract associated package title.
  - **Return Response:** Return HTTP 200 OK with `TrainerReviewDetailResponseDto` containing complete student information, overall rating score (BR-056), package title, feedback comment, and official response status.

---

## 3.46.1.2 Screen Layout

*Figure 46.1: Trainer Review Details Pop-up Modal*

The Review Details pop-up modal is displayed when a Trainer clicks the "Details" button on any row in `/trainer/reviews`:

- **Modal Header:**
  - Title: "Review Details"
  - Status Badge: Displays "Replied" (green) or "Pending Reply" (amber).
  - Close Trigger: Standard modal dismiss button.
- **Member Information Card:**
  - Avatar: Circular student avatar image or initials placeholder.
  - Full Name & Code: Student full name and unique customer code badge (`CUS-XXXX`) on the same line.
  - Contact Details: Phone number and email address on the same line (`Phone · Email`).
  - Package Badge: Associated PT package title (e.g., "Gói PT Trải Nghiệm - 3 Buổi (14 Ngày)").
- **Rating Score Section (BR-056):**
  - Displays overall star rating score (e.g., "4.0 / 5.0") accompanied by graphical golden stars and submission date.
- **Student Qualitative Feedback:**
  - Quote card presenting student's detailed written evaluation.
- **Official Trainer Response Section:**
  - If Replied: Displays emerald-accented panel containing trainer's official response message.
  - If Awaiting Reply: Displays amber alert banner with a shortcut "Compose Reply" action button transitioning directly to reply dialog.
- **Modal Footer:**
  - "Close": Dismisses pop-up dialog.

---

## 3.46.1.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| `Authorization` | JWT access token in `Bearer <token>` format, containing trainer `sub` (Account UUID) and `role`. |
| `id` | Review unique identifier (trev_id, UUID path parameter). |

- **Validation Rules**

- The request must originate from an authenticated session with `TRAINER` role and account status `ACTIVE`; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.
- `id` must be a valid UUID corresponding to an existing record in `trainer_reviews`; returns HTTP 404 `NotFoundException` if not found.
- The review must belong to the authenticated personal trainer (`review.trainerId === trainer.id`); returns HTTP 403 `ForbiddenException` if attempted cross-trainer access.

- **Output Data**

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Success confirmation message ("Truy xuất chi tiết đánh giá của huấn luyện viên thành công."). |
| `data.id` | Review identifier (UUID). |
| `data.rating` | Overall star rating score (integer, 1 to 5). |
| `data.comment` | Qualitative comment submitted by student. |
| `data.replyComment` | Official response text composed by trainer (null if pending). |
| `data.hasReply` | Boolean flag indicating whether review has an official reply. |
| `data.status` | Reply status label ("Replied" or "Pending Reply"). |
| `data.createdAt` | Review creation timestamp (ISO 8601). |
| `data.formattedDate` | Formatted date string (`DD/MM/YYYY`). |
| `data.client` | Student metadata object (`id`, `fullName`, `customerCode`, `avatarUrl`, `phone`, `email`). |
| `data.sessionInfo` | Related workout package object (`packageName`). |
