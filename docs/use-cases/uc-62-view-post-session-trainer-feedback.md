# USE CASE SPECIFICATION: UC-62 VIEW POST-SESSION TRAINER FEEDBACK

| Field | Content |
|---|---|
| **ID and Name:** | UC-62: View Post-Session Trainer Feedback |
| **Created By:** | PhuongDVH |
| **Date Created:** | 2026-10-30 |
| **Primary Actor:** | Customer |
| **Secondary Actors:** | None |
| **Description:** | Enables the Customer to view detailed feedback, technical notes, and ratings provided by their Personal Trainer following completed workout sessions. |
| **Trigger:** | Customer clicks on the "View Trainer Feedback" button on a completed session card on the Workout Schedule screen. |
| **Preconditions:** | 1. Customer has authenticated with a valid JWT access token (`Role.CUSTOMER`).<br>2. Target workout session has status `COMPLETED` and belongs to the customer. |
| **Postconditions:** | 1. Trainer's post-session remarks, technical feedback, and performance ratings are displayed in a modal dialog. |
| **Normal Flow:** | 1. **Customer** clicks on the "View Trainer Feedback" button on a completed session card on the Workout Schedule screen (`/workout`).<br>2. **System** retrieves feedback records via `GET /api/session-feedback/session/[sessionId]` and displays the Trainer Feedback modal dialog with session information, trainer profile, and feedback content.<br>3. **System** renders trainer subjective evaluation, technique adjustments, form guidance, and homework recommendations (AF-1).<br>4. **Customer** reads the trainer's comments and performance assessment.<br>5. **Customer** closes the modal dialog to return to the workout schedule. |
| **Alternative Flows:** | - **AF-1. Feedback Pending:**<br>If the trainer has not yet recorded feedback for the session, system displays a placeholder state informing the customer that feedback is pending from the trainer. |
| **Exceptions:** | - **EX-01. Unauthorized Customer (Step 1):**<br>The session does not belong to the authenticated customer. System returns HTTP 403 Forbidden.<br>- **EX-02. Session Not Found (Step 2):**<br>The requested session record cannot be located. System displays an error toast. |
| **Priority:** | Medium |
| **Frequency of Use:** | Daily / Post-session |
| **Business Rules:** |  - **BR-112 (Post-Session Feedback Policy):** Huấn luyện viên chỉ được đánh giá và cập nhật nhận xét chuyên môn cho ca tập trong thời hạn tối đa 48 giờ kể từ thời điểm kết thúc buổi tập. Đánh giá bắt buộc phải hoàn thành 2 trường nhận xét chuyên sâu (Member Performance & Attitude, Technical Errors & Form Correction); trường Ghi chú bổ sung & dặn dò (Additional Notes) là tùy chọn không bắt buộc. Toàn bộ thông số điểm lượng hóa (Kỹ thuật, Tập trung, Thể lực, RPE) và nhận xét được lưu trữ chuyên biệt trong trường trainer_feedback của ca tập. *(Trainers may only create and update professional evaluations for workout sessions within a maximum window of 48 hours following session completion. Evaluations strictly require two primary feedback fields (Member Performance & Attitude, Technical Errors & Form Correction) to be non-empty, while Additional Notes is optional. All quantitative metrics (Technique, Focus, Endurance, RPE) and narrative evaluations are stored in the dedicated trainer_feedback column of the session.)*  |
| **Other Information:** | - Security: Customer can only view feedback for their own workout sessions.<br>- Authorization: Restricted to `Role.CUSTOMER` via `JwtAuthGuard` and `RolesGuard`.<br>- Data Integrity: Feedback data is linked directly to the session entity.<br>- Notification: None. |
| **Assumptions:** | The session was conducted under an active PT package at the single gym facility. |
