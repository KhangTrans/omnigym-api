# 3.17 Function: Review Gym (UC-17)

## 3.17.1 Function Description

- **Primary Actor:** Customer
- **Interface:** Web Modal Dialog (`/phong-gym` -> "Viết đánh giá" Button -> `ReviewModal`).
- **Data Processing Overview:**
  - **Receive:** Accept review submission request (`POST /api/gym-info/reviews`) accompanied by JWT Bearer Token in `Authorization` header and payload conforming to `CreateGymReviewDto` (`rating`, optional `comment`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard`, enforce role authorization via `RolesGuard` (`CUSTOMER`), and extract customer identifier `customerId` (`sub`) from token payload.
  - **Check Customer Account Status:** Query `customers` joined with `accounts` by `id = customerId`.
    - If customer record does not exist, throw HTTP 404 `NotFoundException` ("Không tìm thấy thông tin hội viên trong hệ thống") (EX-01).
    - If account status is not `ACTIVE`, throw HTTP 403 `ForbiddenException` ("Tài khoản hội viên hiện đang bị khóa hoặc ngưng sử dụng dịch vụ") (EX-02).
  - **Verify Membership Package Eligibility (BR-055):**
    - Query `customer_packages` where `cus_id = customerId` and `status IN ('ACTIVE', 'EXPIRED')`.
    - If no package records exist, reject request with HTTP 400 `BadRequestException` ("Hội viên cần phải sở hữu gói tập tại phòng gym trước khi có thể gửi đánh giá") (EX-03).
  - **Verify Physical Facility Check-in Eligibility (BR-055):**
    - Query `check_in_logs` to count successful check-ins: `checkInLog.count({ where: { customerId, status: 'SUCCESS' } })`.
    - If count is less than 1, abort with HTTP 400 `BadRequestException` ("Hội viên phải hoàn thành ít nhất 1 lần check-in tại phòng gym mới đủ điều kiện gửi đánh giá") (EX-04).
  - **Content Moderation & Profanity Filtering (BR-054):**
    - If a qualitative comment is provided, evaluate text against automated profanity blacklist keywords (screening for vulgarity, abusive language, and offensive terms).
    - If prohibited terms are identified, abort submission with HTTP 400 `BadRequestException` ("Nội dung đánh giá chứa từ ngữ không phù hợp hoặc vi phạm tiêu chuẩn cộng đồng") (EX-05).
  - **Persist or Update Review Record (BR-087):**
    - Check for an existing review by this customer: `gym_reviews.findFirst({ where: { cus_id: customerId } })`.
    - If existing review exists (Alternative Flow AF-1): Update the record with new `rating`, trimmed `comment`, and refreshed `created_at = new Date()`.
    - If first-time review (Normal Flow): Create a new record in `gym_reviews` with fields `cus_id = customerId`, `acc_id = customerId`, `rating = dto.rating`, `comment = dto.comment?.trim() || null`.
  - **Return:** Return HTTP 201 Created with payload containing created review record ID, rating, comment, and submission timestamp.
  - **Client UI Update:** Display success toast notification ("Cảm ơn bạn đã gửi đánh giá về OmniGym!"), close the review modal, and refresh the gym review listing (UC-10) to display the newly submitted feedback and recalculated rating score.

---

## 3.17.2 Screen Layout

*Figure 17.1: Submit Gym Review Modal Dialog*

The review modal dialog is opened when an authenticated member clicks the "Viết đánh giá" button on the gym facility page:

- **Modal Header:**
  - Star rating icon with gold theme container.
  - Title: "Đánh giá phòng gym" (Review Gym).
  - Subtitle: "Chia sẻ cảm nhận của bạn về OmniGym (UC-17)".
  - Dismiss button (X) in the top-right corner.
- **Rating Selector Section:**
  - Prompt label: "Mức độ hài lòng của bạn" with mandatory asterisk (*).
  - Interactive 5-star rating bar: Large clickable star icons that highlight upon hover and selection.
  - Descriptive rating label corresponding to current selection (e.g., "1 sao - Rất tệ", "3 sao - Bình thường", "5 sao - Tuyệt vời!").
- **Review Comment Text Area:**
  - Field label: "Cảm nhận chi tiết của bạn" (Optional).
  - Multi-line text input with placeholder: "Chia sẻ trải nghiệm của bạn về không gian tập luyện, độ sạch sẽ của phòng tập, máy móc và sự phục vụ của nhân viên...".
  - Character counter displaying current length against maximum threshold (e.g., "145 / 1000 ký tự").
- **Eligibility Guidelines Callout:**
  - Brief helper note stating that reviews can only be submitted by members who have completed at least 1 facility check-in, and feedback is subject to community guidelines.
- **Modal Footer Actions:**
  - **"Đóng" Button:** Cancels review drafting and dismisses modal.
  - **"Gửi đánh giá" Button:** Primary submission button with send icon (`Send`). Displays spinning loader (`Loader2`) with label "Đang gửi đánh giá..." while request is being processed.

---

## 3.17.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for customer authentication (`Bearer <token>`). |
| `rating` | Star rating score selected by the member (Integer from `1` to `5`). |
| `comment` | Qualitative evaluation text detailing experience (Optional, maximum `1000` characters). |

### Validation Rules

- **Active Session:** Must provide a valid, unexpired JWT Bearer Token belonging to an account with role `CUSTOMER`.
- **Active Account Status (EX-01, EX-02):** The member account must exist and have status `ACTIVE`. Suspended or deactivated accounts cannot post reviews.
- **Package Ownership Requirement (BR-055, EX-03):** The customer must own at least one gym membership package (`customer_packages` with status `ACTIVE` or `EXPIRED`). Each review can be updated a maximum of 2 times while the corresponding service package remains active.
- **Verified Physical Attendance (BR-055, EX-04):** The customer must have at least one successfully recorded physical check-in (`check_in_logs.count >= 1`).
- **Rating Score Range (EX-05):** `rating` must be an integer between 1 and 5.
- **Profanity & Hate Speech Screening (BR-054, EX-05):** The comment text must not contain vulgarity, profanities, or abusive content matching prohibited keyword filters.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | HTTP response status code (`201`). |
| `message` | User-facing confirmation message: "Gửi đánh giá phòng gym thành công." |
| `data.id` | Unique identifier of the persisted review record (`grev_id`). |
| `data.rating` | Submitted star rating score (1 to 5). |
| `data.comment` | Stored qualitative comment text. |
| `data.createdAt` | ISO timestamp of the review submission or update. |
