# 3.52.3 Function: Reply Gym Reviews (UC-52.3)

## 3.52.3.1 Function Description

- **Primary Actor:** Staff
- **Secondary Actors:** Manager, System Admin
- **Interface:** Web Modal (`/admin/blog-reviews` -> Modal "Reply to Review").
- **Data Processing Overview:**
  - **Receive:** Accept staff review reply request (`POST /api/gym-info/reviews/staff/:id/reply`) accompanied by JWT Bearer Token in `Authorization` header, review identifier `:id` in URL route parameter, and JSON body conforming to `ReplyGymReviewDto` (`replyComment`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard` (`STAFF`, `MANAGER`, `SYSTEM_ADMIN`). If token is missing or invalid, return HTTP 401 `UnauthorizedException`; if role is unauthorized, return HTTP 403 `ForbiddenException` (EX-01).
  - **Validate Request Body:** Verify that `replyComment` is a valid string, non-empty, with minimum length of 5 characters and maximum length of 1000 characters. If validation fails, return HTTP 400 `BadRequestException` (EX-02).
  - **Verify Review Existence:** Query `gym_reviews` by `grev_id = :id`. If no matching review record is found, return HTTP 404 `NotFoundException` (EX-03).
  - **Persist Staff Reply (BR-057):** Execute database update on `gym_reviews` setting `reply_comment = :replyComment` and `acc_id = :staffAccountId` (the authenticated account ID extracted from `sub` claim).
  - **Audit Logging:** Log the reply action with timestamp, review identifier, and staff account identifier for administrative accountability.
  - **Return Response:** Return HTTP 200 OK with the updated review confirmation payload, including updated status ("Đã phản hồi") and staff responder name.

---

## 3.52.3.2 Screen Layout

*Figure 52.3: Reply to Gym Review Modal Screen*

The reply modal dialog is invoked when Staff clicks the "Reply" button on a review table row or clicks "Compose Reply" within the Review Detail modal:

- **Modal Header:**
  - Title: "Reply to Review" with message icon (`MessageSquare`).
  - Close button: "✕" icon to dismiss modal without saving.
- **Review Summary Preview Card:**
  - **Member Name:** Displays customer's full name.
  - **Star Rating:** Golden star icons corresponding to customer's rating (1 to 5 stars).
  - **Submission Date:** Formatted submission timestamp (e.g., "10/01/2026, 17:00").
  - **Customer Comment:** Italicized quotation of the member's qualitative review text.
- **Response Form Section:**
  - **Field Label:** "Official Gym Response Message".
  - **Textarea Input:** Multi-line text field with placeholder "Enter official gym response message..." bound to `replyComment` (supports editing existing replies or writing new ones).
- **Modal Action Buttons:**
  - **Cancel Button:** "Cancel" button to close modal and discard input.
  - **Send Response Button:** High-contrast primary button with send icon (`Send`) or spinning indicator (`RefreshCw`) during asynchronous submission.

---

## 3.52.3.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| `id` | Unique gym review identifier (UUID) passed via URL path parameter (`params`). |
| `replyComment` | Official response text entered by staff (5 to 1000 characters) passed in JSON body. |
| `Authorization` | JWT access token in `Bearer <token>` format, containing user `sub` (Account UUID) and `role`. |

- **Validation Rules**

- `id` must be a valid UUID format; returns HTTP 404 `NotFoundException` if review does not exist in `gym_reviews`.
- `replyComment` must not be blank after trimming; returns HTTP 400 `BadRequestException` ("Nội dung phản hồi không được để trống.").
- `replyComment` must be between 5 and 1000 characters; returns HTTP 400 `BadRequestException` if out of bounds.
- The request must originate from an authenticated session with `STAFF`, `MANAGER`, or `SYSTEM_ADMIN` role; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.

- **Output Data**

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Success confirmation message ("Gửi phản hồi đánh giá phòng gym thành công."). |
| `data` | Object containing updated review details (`id`, `replyComment`, `repliedByAccountId`, `repliedByName`, `status`, `updatedAt`). |
