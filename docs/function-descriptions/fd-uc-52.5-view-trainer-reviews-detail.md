# 3.52.5 Function: View Trainer Reviews Detail (UC-52.5)

## 3.52.5.1 Function Description

- **Primary Actor:** Staff, Manager, System Admin
- **Secondary Actors:** None
- **Interface:** Web Modal (`/admin/blog-reviews` -> Trainer Reviews Tab -> "Details" button).
- **Data Processing Overview:**
  - **Receive:** Accept trainer review detail request (`GET /api/gym-info/reviews/staff/trainers/:id`) accompanied by JWT Bearer Token in `Authorization` header and review UUID `:id` in URL route parameter.
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard(STAFF, MANAGER, SYSTEM_ADMIN)`. If token is missing/expired, return HTTP 401 `UnauthorizedException`; if role is unauthorized or account status is not `ACTIVE`, return HTTP 403 `ForbiddenException` (EX-01, EX-02).
  - **Query Review Record & Relationships (BR-054):**
    - Query `trainer_reviews` by primary key `trev_id = :id` with deep relations:
      - `customer`: `id`, `fullName`, `customerCode`, `accounts` (`avatarUrl`, `email`, `phone`).
      - `trainer`: `id`, `fullName`, `specialization`, `accounts` (`avatarUrl`, `email`, `phone`).
      - `customer_packages` & `packages`: active training package details (`name`, `type`).
    - If review record is not found in database, return HTTP 404 `NotFoundException` ("Không tìm thấy bản ghi đánh giá huấn luyện viên trong hệ thống (EX-01)").
  - **Calculate 12-Month Quality Score of Target Trainer (BR-056):**
    - Query all reviews in `trainer_reviews` addressed to the target trainer where `createdAt >= now - 12 months`.
    - Compute arithmetic mean rating rounded to 1 decimal place (defaults to `5.0` if no reviews in period).
  - **Return Response:** Return HTTP 200 OK with `StaffTrainerReviewDetailResponseDto` containing full student feedback, contact details, coach profile, star rating, and official trainer response status.
  - **Client UI Presentation:** Populate and open the `TrainerReviewDetailModal` on the staff dashboard, enabling staff to inspect feedback and coordinate reporting of negative feedback to management.

---

## 3.52.5.2 Screen Layout

*Figure 52.5: Staff Trainer Review Details Modal Dialog*

The detail modal appears when clicking the "Details" action button on any row in the Trainer Reviews table:

- **Modal Header:**
  - Title: "Trainer Review Details" with shield icon (`ShieldCheck`).
  - Status Badge: Tag positioned next to title displaying `Replied` in green or `Pending Reply` in amber.
  - Close button (X) in upper-right corner.
- **Member & Trainer Information Grid (Top Section):**
  - **Member Profile Card (Left):**
    - Avatar thumbnail, member full name, and customer code badge (`CUS-XXXX`).
    - Phone number (`Phone`) and email (`Mail`).
    - Enrolled coaching package badge (`Dumbbell`).
  - **Assigned Trainer Profile Card (Right):**
    - Avatar thumbnail, trainer full name, and coaching specialty.
    - Quality score badge with golden star (e.g., "★ 4.9 / 5.0") calculated per BR-056.
    - Phone number and email.
    - Subtitle badge: "Rolling 12-Month Quality Standard (BR-056)".
- **Evaluation Summary Panel (Middle Section):**
  - **Rating Score:** Visual 5-star rating presentation with numerical score `(X/5)`.
  - **Submission Date:** Submission timestamp formatted (`DD/MM/YYYY HH:mm`).
- **Feedback Qualitative Comment (BR-054):**
  - Section title: "Member Feedback Content (BR-054)".
  - Full-text feedback comment container.
- **Official Trainer Response (BR-057):**
  - Section title: "Official Trainer Response (BR-057)".
  - If replied: Emerald accent panel with responding trainer name, response timestamp, and full response text.
  - If pending: Dashed container stating "Trainer has not posted an official response yet (Pending Reply)".
- **Modal Footer:**
  - Action button: "Close" to dismiss dialog.

---

## 3.52.5.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| `Authorization` | JWT access token in `Bearer <token>` format, containing user `sub` (Account UUID) and `role`. |
| `:id` | Unique UUID of the target trainer review record (`trev_id`) in URL path parameter. |

- **Validation Rules**

- The request must originate from an authenticated session with `STAFF`, `MANAGER`, or `SYSTEM_ADMIN` role and account status `ACTIVE`; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.
- `:id` must be a valid UUID format; non-existent records return HTTP 404 `NotFoundException` (EX-01).

- **Output Data**

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Success confirmation message ("Truy xuất chi tiết đánh giá huấn luyện viên thành công."). |
| `data.id` | Review UUID (`trev_id`). |
| `data.rating` | Rating score integer (1 to 5). |
| `data.comment` | Full-text qualitative feedback comment from member. |
| `data.replyComment` | Official response text posted by the trainer (nullable). |
| `data.replyAt` | Official response timestamp (nullable). |
| `data.hasReply` | Boolean flag indicating whether trainer has replied. |
| `data.status` | Status string: `'Replied'` or `'Pending Reply'`. |
| `data.createdAt` | Submission ISO timestamp. |
| `data.formattedDate` | Formatted submission date and time (`DD/MM/YYYY HH:mm`). |
| `data.client` | Object containing `id`, `name`, `code`, `avatarUrl`, `phone`, `email`. |
| `data.trainer` | Object containing `id`, `name`, `specialization`, `avatarUrl`, `phone`, `email`, `qualityScore`. |
| `data.package` | Object containing package `id`, `name`, `type` (nullable). |
