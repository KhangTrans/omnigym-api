# 3.52.2 Function: View Gym Reviews Detail (UC-52.2)

## 3.52.2.1 Function Description

- **Primary Actor:** Staff
- **Secondary Actors:** Manager, System Admin
- **Interface:** Modal Dialog (`/admin/blog-reviews` -> Action: "Xem chi tiết" on Review Row).
- **Data Processing Overview:**
  - **Receive:** Accept request to retrieve comprehensive details of a specific gym review (`GET /api/gym-info/reviews/staff/:id`) along with JWT Bearer Token in `Authorization` header and URL path parameter `id` (`grev_id`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard` (`STAFF`, `MANAGER`, `SYSTEM_ADMIN`). If authentication is missing or token is invalid, return HTTP 401 `UnauthorizedException`; if role is unauthorized, return HTTP 403 `ForbiddenException` (EX-02).
  - **Query Review Record & Relationships (BR-087, BR-054):**
    - Query `gym_reviews` by primary key `grev_id = id` with deep relations:
      - `customers`: `id`, `fullName`, `customerCode`, `gender`, `dob`, `address`, `health_notes`.
      - `customers.accounts`: `avatarUrl`, `email`, `phone`, `status`.
      - `customers.customer_packages`: active package (`where: { status: 'ACTIVE' }`) including linked `packages` (`name`, `type`).
  - **Check Existence (EX-01):**
    - If the review record is not found in the database, return HTTP 404 `NotFoundException` ("Không tìm thấy bản ghi đánh giá phòng gym trong hệ thống (EX-01)").
  - **Map Detailed DTO:**
    - Format response payload into `StaffGymReviewDetailResponseDto` containing review rating, full qualitative comment, response text (`reply_comment`), submission timestamps (`ISO` and localized `vi-VN`), status indicator ("Đã phản hồi" / "Chờ phản hồi"), facility target details ("OmniGym Fitness & Yoga Center"), attached media array, and customer profile metadata (full name, code, contact details, active membership package).
  - **Return:** Return HTTP 200 OK with formatted review detail payload.
  - **Client UI Presentation:** Populate and open the review detail modal window on the staff dashboard, allowing staff to review customer feedback thoroughly and coordinate follow-up responses.

---

## 3.52.2.2 Screen Layout

*Figure 52.2: Staff Gym Review Detail Modal Dialog*

The detail modal appears when clicking the "Xem chi tiết" icon button on any entry in the reviews table:

- **Modal Header:**
  - Rating badge container displaying the star score.
  - Title: "Chi tiết Đánh giá & Phản ánh của Hội viên" (Customer Review Details).
  - Review Identifier & Timestamp: Subtitle showing review ID and submission date/time.
  - Close button (X) in the upper-right corner.
- **Customer Information Card (Top Section):**
  - **Avatar & Identity:** Large customer avatar thumbnail, bold member name, and customer ID code (e.g., `CUS-10024`).
  - **Contact Information Grid:**
    - Email address with mail icon (`Mail`).
    - Phone number with phone icon (`Phone`).
    - Gender & account activity status badge (Active).
  - **Active Membership Package Badge:** Displays currently enrolled package (e.g., "Gói Tập 12 Tháng Gold", Package type: `MEMBERSHIP`), proving verified patronage.
- **Evaluation Content Panel (Middle Section):**
  - **Target Facility:** "Phòng gym OmniGym Fitness & Yoga Center".
  - **Submitted Rating:** Visual 5-star rating presentation with numerical score.
  - **Submission Date & Time:** Localized timestamp (e.g., `14:35:20 18/10/2026`).
  - **Full Comment Box:** Dedicated bordered callout displaying the complete qualitative text feedback of the member without truncation.
  - **Attached Media Gallery (if present):** Thumbnail strip of photos attached by the member (facility cleanliness, equipment conditions) with zoom preview on click.
- **Official Staff Response Section (Bottom Section):**
  - If already responded: Highlights the official response text, responder identity, and reply date.
  - If awaiting response: Displays status banner "Chưa có phản hồi chính thức từ nhân viên" along with shortcut action to compose a response.
- **Modal Footer Actions:**
  - **"Đóng" Button:** Dismisses the detail modal and returns focus to the reviews data table.

---

## 3.52.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for staff session authentication (`Bearer <token>`). |
| `id` | Unique UUID identifier of the gym review record to inspect (`grev_id`, URL path parameter). |

### Validation Rules

- **Active Session:** Must provide a valid, unexpired JWT Bearer Token belonging to `STAFF`, `MANAGER`, or `SYSTEM_ADMIN`.
- **Review Existence Check (EX-01):** The review record corresponding to `id` must exist in `gym_reviews`.
- **Access Authorization (EX-02):** Unauthenticated users or users with role `CUSTOMER` are prohibited from accessing staff review endpoints.
- **Data Integrity (BR-087):** The retrieved details reflect real-time database state and accurately map the member's current active package and contact records.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | HTTP response status code (`200`). |
| `message` | Success confirmation message. |
| `data.id` | Unique identifier of the review record (`grev_id`). |
| `data.rating` | Submitted star rating score (1 to 5). |
| `data.comment` | Complete customer evaluation text. |
| `data.replyComment` | Official management/staff reply text (null if unreplied). |
| `data.createdAt` | ISO date-time string of submission. |
| `data.formattedDate` | Localized Vietnamese submission date and time. |
| `data.status` | Response status string ("Đã phản hồi" / "Chờ phản hồi"). |
| `data.targetType` | Target classification label ("Phòng gym"). |
| `data.targetName` | Facility name ("OmniGym Fitness & Yoga Center"). |
| `data.images` | URLs of customer attached evidence photos (if any). |
| `data.customer.id` | Customer account unique identifier. |
| `data.customer.fullName` | Full name of the customer. |
| `data.customer.customerCode` | Customer code identifier. |
| `data.customer.email` | Registered email address. |
| `data.customer.phone` | Registered telephone number. |
| `data.customer.avatarUrl` | Customer avatar URL. |
| `data.customer.gender` | Gender specification of customer. |
| `data.customer.packageName` | Current active gym package name. |
| `data.customer.packageType` | Type of active package (e.g., `MEMBERSHIP`). |
