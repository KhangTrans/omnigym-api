# 3.52.1 Function: View Gym Reviews List (UC-52.1)

## 3.52.1.1 Function Description

- **Primary Actor:** Staff
- **Secondary Actors:** Manager, System Admin
- **Interface:** Staff / Admin Portal (`/admin/blog-reviews` -> Tab: "Đánh Giá & Phản Hồi Phòng Gym").
- **Data Processing Overview:**
  - **Receive:** Accept staff query request for gym reviews (`GET /api/gym-info/reviews/staff`) accompanied by JWT Bearer Token in `Authorization` header and query parameters conforming to `StaffGymReviewQueryDto` (`page`, `limit`, `rating`, `search`, `startDate`, `endDate`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard` (`STAFF`, `MANAGER`, `SYSTEM_ADMIN`). If token is missing or invalid, return HTTP 401 `UnauthorizedException`; if role is unauthorized, return HTTP 403 `ForbiddenException` (EX-01).
  - **Parse & Validate Filter Parameters:**
    - Pagination parameters: `page` (default: 1), `limit` (default: 20, max: 100).
    - Star rating filter: `rating` (integer between 1 and 5).
    - Free-text keyword search: `search` (searches case-insensitively across `comment` and `customers.fullName`).
    - Date range bounds: `startDate` and `endDate` parsed to cover full day intervals (`00:00:00` to `23:59:59.999`).
  - **Query Database & Aggregate Statistics (BR-087, BR-054):**
    - Execute parallel queries against `gym_reviews`:
      - Count matching records matching the active filter criteria (`totalMatching`).
      - Fetch paginated review records joining `customers` (`fullName`, `customerCode`) and linked `accounts` (`avatarUrl`, `phone`, `email`), ordered chronologically descending (`created_at DESC`).
      - Retrieve total count of all reviews in the system (`totalAll`).
      - Retrieve all ratings across the facility to calculate overall average score (`averageRating`).
      - Count reviews awaiting staff response (`unrepliedCount` where `reply_comment IS NULL`).
  - **Format Output DTO:**
    - Map each item to `StaffGymReviewItemDto` including member identifiers, phone, email, rating, comment text, staff reply text, response status badge ("Đã trả lời" vs "Chưa trả lời"), and formatted date.
  - **Return:** Return HTTP 200 OK with `StaffGymReviewsResponseDto` encapsulating summary statistics, review records, and pagination metadata.

---

## 3.52.1.2 Screen Layout

*Figure 52.1: Staff Gym Reviews & Customer Feedback Management Screen*

The interface is accessed via the staff administration menu under "Truyền thông & Đánh giá" (`/admin/blog-reviews`):

- **Page Header & Tabs Navigation:**
  - Header title: "Quản lý Truyền thông & Đánh giá" with subtitle explaining community moderation.
  - Tab switch: "Bài viết & Tin tức" vs "Đánh giá phòng gym (UC-52.1 & UC-52.2)".
- **KPI Summary Cards Row:**
  - **Tổng lượt đánh giá:** Total number of member reviews submitted across the facility.
  - **Điểm đánh giá trung bình:** Aggregate star rating (e.g., "4.9 / 5.0") with golden star illustration.
  - **Chờ phản hồi (Unreplied Reviews):** Count of customer reviews that have not received an official staff response, styled with an amber alert indicator to draw immediate staff attention.
- **Search & Filter Control Bar:**
  - **Search Input:** Search box with magnifying glass icon (`Search`) with placeholder: "Tìm kiếm theo tên hội viên hoặc nội dung nhận xét...".
  - **Rating Filter Dropdown:** Select dropdown: "Tất cả mức sao", "5 sao", "4 sao", "3 sao", "2 sao", "1 sao".
  - **Date Range Pickers:** Start date and End date inputs for temporal inspection of customer feedback trends.
- **Reviews Data Table:**
  - **Columns:**
    - **Hội viên:** Customer avatar, bold full name, customer code (`customerCode`), and contact phone number.
    - **Đánh giá:** Visual star rating badge (1 to 5 stars) colored gold.
    - **Nội dung nhận xét:** Truncated preview of the member's qualitative comments with tooltip on hover.
    - **Ngày gửi:** Formatted submission date (`DD/MM/YYYY`).
    - **Trạng thái:** Status pill indicator:
      - Emerald badge: "Đã phản hồi" (when `replyComment` exists).
      - Amber badge: "Chưa phản hồi" (when `replyComment` is null).
    - **Thao tác:** Action button with eye icon (`Eye`) titled "Xem chi tiết" — clicking opens the review detail modal (UC-52.2).
- **Pagination Footer:** Displays total matching record count, items per page selector, and navigation buttons ("Trước", numeric pages, "Sau").

---

## 3.52.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for staff session authentication (`Bearer <token>`). |
| `page` | Target page index for pagination (Optional query parameter, default: `1`, minimum: `1`). |
| `limit` | Number of review records per page (Optional query parameter, default: `20`, maximum: `100`). |
| `rating` | Star rating filter criterion (Optional query parameter, accepts: `1` to `5`). |
| `search` | Free-text search keyword matching member name or comment content (Optional query parameter). |
| `startDate` | Filter reviews created from this date (Optional query parameter, format: `YYYY-MM-DD`). |
| `endDate` | Filter reviews created up to this date (Optional query parameter, format: `YYYY-MM-DD`). |

### Validation Rules

- **Active Session:** Must provide a valid, unexpired JWT Bearer Token belonging to `STAFF`, `MANAGER`, or `SYSTEM_ADMIN`.
- **Role Access Control (EX-01):** Customers and unauthenticated users are denied access with HTTP 401 or HTTP 403.
- **Pagination Boundaries:** `page` must be >= 1; `limit` must be within range 1 to 100.
- **Rating Filter Range:** When provided, `rating` must be an integer between 1 and 5.
- **Date Format:** `startDate` and `endDate` must conform to standard date strings if supplied.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | HTTP response status code (`200`). |
| `message` | Success confirmation message. |
| `data.summary.totalReviews` | Total count of all recorded gym reviews in the database. |
| `data.summary.averageRating` | Overall average rating score rounded to one decimal place. |
| `data.summary.unrepliedCount` | Number of reviews currently awaiting staff response. |
| `data.reviews[].id` | Unique review identifier (`grev_id`). |
| `data.reviews[].memberName` | Full name of the reviewing customer. |
| `data.reviews[].customerCode` | Membership customer code (e.g., `CUS-10024`). |
| `data.reviews[].memberPhone` | Registered phone number of the customer. |
| `data.reviews[].memberEmail` | Registered email address of the customer. |
| `data.reviews[].memberAvatar` | Avatar URL of the customer account. |
| `data.reviews[].rating` | Star rating score (1 to 5). |
| `data.reviews[].comment` | Full qualitative feedback comment. |
| `data.reviews[].replyText` | Text of official staff response (null if unreplied). |
| `data.reviews[].status` | Resolution status label ("Đã trả lời" / "Chưa trả lời"). |
| `data.reviews[].createdAt` | ISO date-time string of submission. |
| `data.reviews[].formattedDate` | Localized submission date (`vi-VN`). |
| `data.pagination.page` | Current page index. |
| `data.pagination.limit` | Items per page limit. |
| `data.pagination.total` | Total count of reviews matching active filters. |
| `data.pagination.totalPages` | Calculated total available pages. |
