# 3.52.4 Function: View Trainer Reviews List (UC-52.4)

## 3.52.4.1 Function Description

- **Primary Actor:** Staff, Manager, System Admin
- **Secondary Actors:** None
- **Interface:** Web Console (`/admin/blog-reviews` -> Trainer Reviews Tab).
- **Data Processing Overview:**
  - **Receive:** Accept trainer reviews query request (`GET /api/gym-info/reviews/staff/trainers`) accompanied by JWT Bearer Token in `Authorization` header and optional query parameters conforming to `StaffTrainerReviewQueryDto` (`page`, `limit`, `trainerId`, `rating`, `replyStatus`, `search`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard(STAFF, MANAGER, SYSTEM_ADMIN)`. If token is missing/expired, return HTTP 401 `UnauthorizedException`; if role is unauthorized or account status is not `ACTIVE`, return HTTP 403 `ForbiddenException` (EX-01, EX-02).
  - **Calculate 12-Month Quality Score per Trainer (BR-056):** Query all trainers and their review history in `trainer_reviews` where `createdAt >= now - 12 months`. Compute arithmetic mean of ratings rounded to 1 decimal place (defaults to `5.0` if no reviews in period). Tally lifetime review counts, 12-month review counts, and unreplied counts for each trainer.
  - **Query Paginated Reviews (BR-054):** Construct dynamic database query filters based on `trainerId`, `rating`, `replyStatus`, and `search` (matching student name, code, trainer name, or comment text). Execute queries to retrieve matching count and review rows joined with `trainers`, `customers`, and `customer_packages`.
  - **Return Response:** Return HTTP 200 OK with `StaffTrainerReviewsListResponseDto` containing system performance summary, individual trainer summary cards, formatted reviews list, and pagination metadata.

---

## 3.52.4.2 Screen Layout

*Figure 52.4: Staff Trainer Reviews & Performance Console*

The Trainer Reviews tab is displayed when a Staff member navigates to `/admin/blog-reviews` and clicks the "Trainer Reviews" tab:

- **Tab Control Bar:**
  - "Pending Articles", "Gym Reviews", and "Trainer Reviews" tab buttons showing real-time counters.
- **Top Section - Trainer Quality & Rating Summary Grid (BR-056):**
  - Section Header: Title "Trainer Coaching Quality & Rating Summary" with system average rating score.
  - Trainer Performance Cards Grid: Responsive cards for each trainer displaying:
    - Trainer avatar image and full name.
    - Coaching specialty (e.g., "Hypertrophy & Strength").
    - Quality score badge with golden star (e.g., "★ 4.9") computed per BR-056.
    - Total reviews counter.
    - Interactive click-to-filter: Clicking any trainer card filters the table below to only that trainer's reviews.
- **Search & Filter Toolbar:**
  - Search input: "Search by trainer, student, feedback...".
  - Trainer dropdown: "All Trainers" or specific trainer selection.
  - Star rating dropdown: "All Ratings", "5 Stars", "4 Stars", ...
  - Reply status dropdown: "All Status", "Replied", "Pending Reply".
  - Refresh button with spinner indicator.
- **Reviews Data Table Section (BR-054):**
  - Columns:
    - `Trainer`: Trainer avatar, name, and star quality score.
    - `Student`: Student avatar, name, and customer code badge (`CUS-XXXX`).
    - `Rating`: Star rating icons and numeric score `(X/5)`.
    - `Feedback Content`: Student comment text (clamped to 2 lines), trainer reply preview with green border accent, and training package badge.
    - `Date`: Submission date formatted (`DD/MM/YYYY`).
    - `Status`: Status badge (`Replied` in green or `Pending Reply` in amber).
    - `Action`: "Details" button opening the pop-up detail modal.
- **Modal Pop-up - View Trainer Review Details:**
  - Header: "Trainer Review Details" and status badge.
  - Trainer Card: Avatar, name, and quality score.
  - Student Card: Avatar, name, code, phone, email, and package badge.
  - Rating Score & Submission Date.
  - Student Feedback Comment card.
  - Official Trainer Response (if replied).
  - Close button.

---

## 3.52.4.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| `Authorization` | JWT access token in `Bearer <token>` format, containing user `sub` (Account UUID) and `role`. |
| `page` | Current page number (optional, integer, minimum: 1, default: 1). |
| `limit` | Number of records per page (optional, integer, minimum: 1, maximum: 50, default: 10). |
| `trainerId` | Trainer unique identifier UUID filter (optional). |
| `rating` | Star rating score filter (optional, integer between 1 and 5). |
| `replyStatus` | Reply status filter enum (`ALL`, `UNREPLIED`, `REPLIED`, default: `ALL`). |
| `search` | Keyword string to filter by student name, code, trainer name, or comment text (optional). |

- **Validation Rules**

- The request must originate from an authenticated session with `STAFF`, `MANAGER`, or `SYSTEM_ADMIN` role and account status `ACTIVE`; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.
- `page` must be an integer $\ge 1$; invalid values return HTTP 400 `BadRequestException`.
- `limit` must be an integer between 1 and 50; invalid values return HTTP 400 `BadRequestException`.
- `rating` must be an integer between 1 and 5 if supplied.
- `trainerId` must be a valid UUID string if supplied.
- `replyStatus` must be one of `ALL`, `UNREPLIED`, `REPLIED` if supplied.

- **Output Data**

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Success confirmation message ("Truy xuất danh sách đánh giá huấn luyện viên thành công."). |
| `data.summary` | Object containing `totalReviews`, `averageSystemRating`, `totalTrainers`, `unrepliedCount`, and `trainersSummary` array. |
| `data.reviews` | Array of review objects (`id`, `trainer`, `client`, `packageName`, `rating`, `comment`, `replyComment`, `hasReply`, `status`, `createdAt`, `formattedDate`). |
| `data.pagination` | Object containing pagination metadata (`page`, `limit`, `total`, `totalPages`). |
