# FUNCTION DESCRIPTION: UC-31 SUBMIT CUSTOMER WORKOUT FEEDBACK

## 1. Overview
- **Function ID:** FD-UC-31
- **Function Name:** Submit Customer Workout Feedback
- **Use Case:** UC-31 (Submit Customer Workout Feedback)
- **Primary Actor:** Customer (Học viên)
- **Applicable Business Rules:** BR-056, BR-057, BR-112

## 2. API Endpoints
### 2.1. Submit Customer Workout Feedback
- **Method & Route:** `POST /api/workout-plans/sessions/:sessionId/customer-feedback`
- **Guards:** `JwtAuthGuard`, `RolesGuard(Role.CUSTOMER)`
- **Request Parameters:**
  - `sessionId`: `UUID` (Path parameter, ca tập cần phản hồi)
- **Request Body (`SubmitCustomerWorkoutFeedbackDto`):**
  - `satisfactionScore`: `number` (Bắt buộc, 1–5 sao, mức độ hài lòng buổi tập)
  - `fatigueLevel`: `number` (Bắt buộc, 1–10, mức độ mệt mỏi năng lượng)
  - `sorenessLevel`: `number` (Bắt buộc, 1–10, mức độ đau mỏi cơ bắp)
  - `completionRate`: `number` (Bắt buộc, 1–10, mức độ hoàn thành bài tập)
  - `physicalNotes`: `string` (Tùy chọn, ghi chú cảm giác cơ thể và dặn dò HLV, tối đa 1000 ký tự)
- **Response Body (200 OK):**
  ```json
  {
    "statusCode": 200,
    "message": "Workout feedback submitted successfully.",
    "data": {
      "sessionId": "b47c0a76-2e6b-4bfa-b9eb-03d19fb54311",
      "customerFeedback": {
        "satisfactionScore": 5,
        "fatigueLevel": 6,
        "sorenessLevel": 4,
        "completionRate": 9,
        "physicalNotes": "Khớp gối trái hơi cấn ở hiệp cuối bài Squat.",
        "submittedAt": "2026-11-06T15:30:00.000Z"
      }
    }
  }
  ```

### 2.2. Get Customer Workout Feedback
- **Method & Route:** `GET /api/workout-plans/sessions/:sessionId/customer-feedback`
- **Guards:** `JwtAuthGuard`, `RolesGuard(Role.CUSTOMER, Role.TRAINER, Role.SYSTEM_ADMIN, Role.MANAGER)`
- **Request Parameters:**
  - `sessionId`: `UUID` (Path parameter)
- **Response Body (200 OK):** `CustomerWorkoutFeedbackResponseDto`
  - `sessionId`: `UUID`
  - `status`: `string`
  - `customer`: `{ id, fullName, avatarUrl }`
  - `trainer`: `{ id, fullName, avatarUrl }`
  - `customerFeedback`: `{ satisfactionScore, fatigueLevel, sorenessLevel, completionRate, physicalNotes, submittedAt } | null`
  - `isSubmitted`: `boolean` (true nếu ca tập đã được gửi feedback)
  - `isLocked`: `boolean` (true nếu đã qua 48 giờ)

## 3. Detailed Business Logic
1. **Kiểm tra quyền sở hữu ca tập (Ownership Check):**
   - Xác thực `session.cus_id === customerId` (hoặc thông qua liên kết `accounts.id`). Nếu không khớp, từ chối với mã lỗi `403 Forbidden`.
2. **Kiểm tra trạng thái ca tập (Status Check):**
   - Buổi tập bắt buộc phải ở trạng thái `COMPLETED`. Nếu ca tập đang ở trạng thái `SCHEDULED`, `RESCHEDULED`, hoặc `CANCELLED`, từ chối với lỗi `400 Bad Request`.
3. **Quy tắc gửi phản hồi 1 lần duy nhất (Single Submission Policy - BR-057):**
   - Nếu `session.customer_feedback` đã có dữ liệu, hệ thống từ chối gửi thêm với mã lỗi `400 Bad Request` ("Workout feedback has already been submitted for this session").
4. **Kiểm tra thời hạn phản hồi 48 giờ (BR-112 Policy):**
   - Thời gian tính từ thời điểm hoàn tất ca tập (`session.completed_at || session.endTime`). Nếu vượt quá 48 giờ (`hoursSinceEnd > 48`), từ chối gửi mới với lỗi `400 Bad Request`.
5. **Lưu vết và duy trì lịch sử:**
   - Ghi nhận `submittedAt = now` và lưu cấu trúc JSON vào trường `workout_sessions.customer_feedback`.
6. **Đồng bộ hiển thị 2 chiều:**
   - Dữ liệu lưu bền vững vào `workout_sessions.customer_feedback`.
   - Huấn luyện viên mở trang phản hồi ca tập (`/trainer/sessions/[id]/feedback`) sẽ thấy khối "Member Experience & Bodily Sensation" hiển thị đồng thời bên cạnh bảng đánh giá chuyên môn của mình.

## 4. Error Codes & Handling
| HTTP Status | Error Name | Condition | Error Message |
|---|---|---|---|
| 400 | Bad Request | Ca tập chưa hoàn thành | `You can only submit feedback for a completed workout session.` |
| 400 | Bad Request | Đã gửi feedback trước đó | `Workout feedback has already been submitted for this session.` |
| 400 | Bad Request | Quá thời hạn 48 giờ (BR-112) | `Feedback window has expired. You can only submit or update feedback within 48 hours of session completion.` |
| 400 | Bad Request | ValidationPipe lỗi dữ liệu | `Fatigue level must be an integer between 1 and 10`, etc. |
| 404 | Not Found | Ca tập không tồn tại hoặc không thuộc quyền sở hữu | `Workout session not found.` |
