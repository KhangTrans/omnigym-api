# 3.10 Function: View Gym Reviews List (UC-10)

## 3.10.1 Function Description

- **Primary Actor:** Guest, Customer
- **Interface:** Public Web Page (`/phong-gym` -> Section / Tab: "Đánh Giá & Trải Nghiệm Của Hội Viên").
- **Data Processing Overview:**
  - **Receive:** Accept public request to query gym reviews catalog (`GET /api/gym-info/reviews`) with optional query parameters `page`, `limit`, and `rating`.
  - **Public Access Authorization (BR-001):** The endpoint is unauthenticated and publicly accessible to both anonymous guests and registered customers without requiring a Bearer Token.
  - **Validate Query Parameters:**
    - Parse pagination arguments: `page` (integer, default: 1), `limit` (integer, default: 10, maximum: 50).
    - If `rating` is provided, validate integer range `1 <= rating <= 5`. Ignore or omit filtering if outside this range.
  - **Calculate Aggregate Rating Metrics (BR-087):**
    - Query total count and rating values of all records in `gym_reviews`.
    - Compute overall average score: `averageRating = (sum / total).toFixed(1)` (default to `5.0` if no reviews exist).
    - Compile star distribution metrics for each rating tier (5 Stars down to 1 Star), calculating both the raw review count and rounded percentage share (`pct`).
  - **Query & Paginate Reviews:**
    - Retrieve review records matching the filter (`whereClause.rating = rating` if specified), joined with `customers` and `accounts` relations (`fullName`, `avatarUrl`).
    - Sort results in descending chronological order (`orderBy: { created_at: 'desc' }`).
    - Apply pagination offset: `skip = (page - 1) * limit`, `take = limit`.
  - **Map & Format Response:**
    - Package items into `GymReviewItemDto` with reviewer name (`customers.fullName` or "Hội viên OmniGym"), avatar URL, star rating, comment text, staff reply (`reply_comment`), formatted submission date (`toLocaleDateString('vi-VN')`), and member tier indicator.
  - **Return:** Return HTTP 200 OK with `GymReviewsResponseDto` containing `summary`, `reviews` array, and `pagination` metadata.

---

## 3.10.2 Screen Layout

*Figure 10.1: Gym Reviews & Community Feedback Section*

The reviews section is integrated into the Gym Facility information page (`/phong-gym`) as a dedicated content tab:

- **Rating Summary Overview Card (Left / Top Column):**
  - **Large Rating Score:** Prominent display of aggregate score (e.g., "4.9 / 5.0") accompanied by gold star icons.
  - **Total Reviews Counter:** Total count of verified community reviews (e.g., "Dựa trên 128 đánh giá thực tế").
  - **Star Breakdown Progress Bars:** Horizontal percentage bars for each rating tier (5 sao to 1 sao) showing visual proportion and exact review counts.
  - **"Viết đánh giá" Action Button:** Triggers the review submission modal (UC-17) for authenticated members.
- **Filter Toolbar:**
  - Interactive filter chips/buttons: "Tất cả", "5 sao", "4 sao", "3 sao", "2 sao", "1 sao".
  - Clicking a rating chip updates the query without resetting overall summary statistics.
- **Review Cards List:**
  - Chronological list of feedback cards:
    - **Reviewer Header:** Customer avatar thumbnail (or fallback initial icon), full name, "Hội viên OmniGym" tier badge, and submission date.
    - **Star Rating:** Visual gold stars corresponding to the submitted rating (1 to 5).
    - **Comment Content:** Qualitative customer comment detailing equipment condition, cleanliness, and service quality.
    - **Official Staff Reply Box (Conditional):** Highlighted indented sub-card with gym staff badge, displaying the official gym response (`reply_comment`).
- **Pagination Navigation:**
  - Standard pagination controls with "Trang trước", numeric page buttons, and "Trang sau" indicating current page and total available pages.
- **Empty State:**
  - Rendered when no reviews match the selected filter, displaying star icon illustration and message "Chưa có đánh giá nào cho mức điểm này."

---

## 3.10.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `page` | Target page number for pagination (Optional query parameter, default: `1`, minimum: `1`). |
| `limit` | Number of review cards per page (Optional query parameter, default: `10`, range: `1` to `50`). |
| `rating` | Star rating filter criterion (Optional query parameter, accepts: `1`, `2`, `3`, `4`, or `5`). |

### Validation Rules

- **Public Availability (BR-001):** No authentication credentials or role restrictions are required.
- **Pagination Boundary Check:** `page` must be >= 1; `limit` must be between 1 and 50.
- **Rating Filter Range:** `rating` must be an integer between 1 and 5 when present.
- **Database Consistency (BR-087):** Summary metrics (average rating, distribution breakdown) reflect all stored reviews in the database, irrespective of individual page offsets.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | HTTP response status code (`200`). |
| `message` | Success confirmation message. |
| `data.summary.averageRating` | Overall average rating score across all gym reviews (e.g., `4.8`). |
| `data.summary.totalReviews` | Total count of all submitted gym reviews. |
| `data.summary.starDistribution` | Breakdown per star rating with labels (`star`), counts (`count`), and percentages (`pct`). |
| `data.reviews[].id` | Unique identifier of review record (`grev_id`). |
| `data.reviews[].user` | Display name of the reviewing customer. |
| `data.reviews[].avatarUrl` | Avatar image URL of the customer account. |
| `data.reviews[].rating` | Assigned star score (1 to 5). |
| `data.reviews[].comment` | Customer's qualitative evaluation text. |
| `data.reviews[].reply` | Official management response to the review. |
| `data.reviews[].date` | Formatted submission date (e.g., `15/10/2026`). |
| `data.reviews[].tier` | Membership identification label ("Hội viên OmniGym"). |
| `data.pagination.page` | Current retrieved page index. |
| `data.pagination.limit` | Items per page limit. |
| `data.pagination.total` | Total matching reviews count for the current filter. |
| `data.pagination.totalPages` | Calculated total number of available pages. |
