# 3.46.2 Function: View My Reviews List (UC-46.2)

## 3.46.2.1 Function Description

- **Primary Actor:** Trainer
- **Secondary Actors:** None
- **Interface:** Web Console (`/trainer/reviews` -> My Reviews Page).
- **Data Processing Overview:**
  - **Receive:** Accept trainer personal reviews query request (`GET /api/trainers/me/reviews`) accompanied by JWT Bearer Token in `Authorization` header and optional query parameters conforming to `TrainerReviewQueryDto` (`page`, `limit`, `rating`, `replyStatus`, `search`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard(Role.TRAINER)`. If token is missing/expired, return HTTP 401 `UnauthorizedException`; if role is unauthorized or account status is not `ACTIVE`, return HTTP 403 `ForbiddenException` (EX-01, EX-02).
  - **Verify Trainer Existence:** Query `trainers` by `id = :userId`. If no matching trainer profile is found, return HTTP 404 `NotFoundException` (EX-03).
  - **Calculate 12-Month Rolling Rating (BR-056):** Query `trainer_reviews` where `trainerId = :trainerId` and `createdAt >= now - 12 months`. Compute arithmetic mean of ratings rounded to 1 decimal place. If no reviews exist within 12 months, default to `5.0`.
  - **Compute Lifetime Summary & Distribution:** Query all lifetime reviews for the trainer to tally star counts (1 to 5 stars), compute percentage distributions, and count reviews without an official trainer reply (`unrepliedCount`).
  - **Query Paginated Reviews:** Construct dynamic database query filters based on `rating`, `replyStatus`, and `search` (matching customer name, code, or comment text). Execute queries to retrieve total matching count and review rows joined with `customers`, `accounts`, and `packages`.
  - **Return Response:** Return HTTP 200 OK with summary statistics, formatted review list, and pagination metadata.

---

## 3.46.2.2 Screen Layout

*Figure 46.2: Trainer My Reviews Screen*

The My Reviews console page is displayed when a Trainer navigates to `/trainer/reviews`:

- **Page Header:**
  - Area: "trainer"
  - Title: "My Reviews"
- **Left Column - Reputation Summary Panel:**
  - **Rating Score Display:** Large 5xl bold font showing the 12-month rolling rating score (e.g., "4.8") with `/ 5.0` scale.
  - **Star Rating Indicator:** Graphical golden stars matching the average score (`Stars` component).
  - **Total Reviews Counter:** Text showing lifetime review count (e.g., "24 total reviews").
  - **Star Distribution Progress Bars:** 5 rows representing 5★ down to 1★, each showing star tier label, horizontal amber progress bar indicating percentage, and numeric review count.
- **Right Column - Reviews Data Table Section:**
  - **Toolbar Controls:** Search input box ("Search by client, content..."), status dropdown filter ("Pending Reply", "Replied"), and star rating filter ("5 Stars", "4 Stars", ...).
  - **Data Table Columns:**
    - `Client`: Client avatar, full name, and customer code badge.
    - `Rating`: Star rating icons and numeric score `(X/5)`.
    - `Feedback Content`: Member comment text (clamped to 2 lines), trainer reply preview with green border accent, and training package badge.
    - `Date`: Submission date formatted (`DD/MM/YYYY`).
    - `Reply Status`: Status badge (`Replied` in green or `Pending Reply` in amber).
    - `Action`: Link to review detail and response page (`Details`).
  - **Empty / Loading States:** Elegant loading skeleton during network fetch, and empty placeholder ("No reviews yet") when no reviews match criteria.

---

## 3.46.2.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| `Authorization` | JWT access token in `Bearer <token>` format, containing trainer `sub` (Account UUID) and `role`. |
| `page` | Current page number (optional, integer, minimum: 1, default: 1). |
| `limit` | Number of records per page (optional, integer, minimum: 1, maximum: 50, default: 10). |
| `rating` | Rating score filter (optional, integer between 1 and 5). |
| `replyStatus` | Reply status filter enum (`ALL`, `UNREPLIED`, `REPLIED`, default: `ALL`). |
| `search` | Keyword string to filter by customer name, customer code, or review comment text (optional). |

- **Validation Rules**

- The request must originate from an authenticated session with `TRAINER` role and account status `ACTIVE`; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.
- `page` must be an integer $\ge 1$; invalid values return HTTP 400 `BadRequestException`.
- `limit` must be an integer between 1 and 50; invalid values return HTTP 400 `BadRequestException`.
- `rating` must be an integer between 1 and 5 if supplied.
- `replyStatus` must be one of `ALL`, `UNREPLIED`, `REPLIED` if supplied.

- **Output Data**

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Success confirmation message ("Truy xuất danh sách đánh giá của huấn luyện viên thành công."). |
| `data.summary` | Object containing `ratingAvg` (BR-056 12-month rolling average), `totalReviews`, `twelveMonthsReviewCount`, `unrepliedCount`, and `starDistribution` array. |
| `data.reviews` | Array of review objects (`id`, `clientName`, `clientAvatar`, `clientCode`, `rating`, `comment`, `replyComment`, `hasReply`, `packageName`, `createdAt`, `formattedDate`). |
| `data.pagination` | Object containing pagination metadata (`page`, `limit`, `total`, `totalPages`). |
