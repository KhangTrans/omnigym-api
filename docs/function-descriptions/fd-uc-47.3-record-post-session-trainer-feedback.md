# 3.47.3 Function: Record Post-Session Trainer Feedback (UC-47.3)

## 3.47.3.1 Function Description

- **Interface:** Web Portal Interface (Trainer Ops Area - `/trainer/sessions/[id]/feedback` & Trainee View - `/workout`)
- **Business Rule Applied:** **BR-112** (Post-Session Feedback Policy)
- **Data Processing Overview:**
  1. Xác thực phiên đăng nhập của Huấn luyện viên thông qua Bearer JWT Token (`Role.TRAINER`).
  2. Truy vấn dữ liệu chi tiết ca tập, thông tin học viên, tên giáo án và gói tập áp dụng (`GET /api/workout-plans/sessions/:sessionId/feedback`).
  3. Kiểm tra tính hợp lệ và quyền sở hữu ca tập (`trn_id = trainerId`).
  4. Cho phép Huấn luyện viên đánh giá các chỉ số chuyên môn và ghi nhận xét sau buổi dạy:
     - **Thang điểm 1–10:** Technique & Movement Form (Kỹ thuật động tác), Focus & Engagement (Độ tập trung & tinh thần), Endurance & Stamina (Thể lực & sức bền).
     - **Thang đo gắng sức RPE (1–10):** Đánh giá mức độ kiệt sức thực tế của học viên.
     - **Nhận xét chuyên sâu:** Điểm sáng & bài tập hoàn thành tốt (Member Performance & Attitude), Lỗi kỹ thuật cần khắc phục (Form Correction / Technical Errors), Dặn dò bài tập về nhà & hồi phục (Additional Notes).
     - **Điều chỉnh ca tập kế tiếp:** Lựa chọn danh mục chiến thuật điều chỉnh giáo án sắp tới.
  5. Ghi nhận dữ liệu đánh giá vào cơ sở dữ liệu (`POST /api/workout-plans/sessions/:sessionId/feedback`):
     - Lưu trữ cấu trúc JSON đánh giá đầy đủ gồm các thang điểm (Technique, Focus, Endurance, RPE) và các phần nhận xét vào cột `trainer_feedback` của bảng `workout_sessions`.
     - Cột `session_notes` được bảo toàn nguyên vẹn cho dữ liệu mã slot và ghi chú vận hành ban đầu của ca tập.
  6. Đồng bộ bản ghi đánh giá vào hồ sơ học viên: Học viên mở chi tiết ca tập đã hoàn thành tại màn hình Luyện tập (`/workout`) sẽ thấy ngay Thẻ đánh giá chuyên môn từ HLV qua modal chuyên biệt `CustomerSessionFeedbackModal`.

---

## 3.47.3.2 Screen Layout

*Figure 47.3: Post-Session Trainer Evaluation Screen*

Giao diện được thiết kế hiện đại trên nền tối (Dark Theme), tối ưu hóa trải nghiệm thao tác nhanh cho Huấn luyện viên sau khi kết thúc ca dạy:

### 1. Khối Tiêu đề & Điều hướng Header
- **Breadcrumb Navigation:** Đường dẫn điều hướng nhanh "Training Schedule / Post-Session Feedback" kèm nút quay lại lịch dạy.
- **Page Title:** "Post-Session Trainer Evaluation" kèm huy hiệu trạng thái "Post-Session Evaluation".

### 2. Thẻ Tóm tắt Học viên & Ca tập (Trainee & Session Summary Card)
- **Cột Trainee:** Avatar học viên, họ và tên, số điện thoại liên hệ.
- **Cột Schedule & Time:** Ngày diễn ra ca tập (`formatDate`), khung giờ bắt đầu và kết thúc (`formatTime`).
- **Cột Curriculum & Package:** Tên giáo án áp dụng (hoặc "Standard PT Workout"), tên gói tập 1:1 Coaching.

### 3. Khối Điểm số & Mức độ Gắng sức (Performance & Engagement Metrics)
- **Thanh trượt Technique & Form (1–10):** Chấm điểm kỹ thuật, quỹ đạo tạ, tư thế cột sống và khớp.
- **Thanh trượt Focus & Engagement (1–10):** Chấm điểm tinh thần tập luyện, sự tập trung và tuân thủ thời gian nghỉ.
- **Thanh trượt Endurance & Stamina (1–10):** Chấm điểm sức bền tim mạch và khả năng phục hồi giữa các hiệp.
- **Thanh trượt RPE Score (1–10):** Đánh giá mức độ gắng sức kèm chú thích hướng dẫn (Ví dụ: RPE 8: Khá mệt, còn 1-2 reps dự trữ; RPE 10: Kiệt sức hoàn toàn).

### 4. Khối Nhận xét Chuyên môn & Khắc phục Lỗi Kỹ thuật
- **Member Performance & Attitude (Textarea, bắt buộc):** Ghi nhận các động tác làm tốt, thái độ tích cực, tinh thần tập luyện.
- **Technical Errors & Form Correction (Textarea, bắt buộc):** Ghi chú các lỗi sai cần khắc phục ở các buổi tập tới (ví dụ: gối chụm khi squat, cong thắt lưng khi deadlift, nhịp thở chưa đều).
- **Additional Notes (Textarea, tùy chọn - Optional):** Ghi chú bổ sung, dặn dò dinh dưỡng, giấc ngủ hoặc lưu ý thêm cho buổi tập (không bắt buộc nhập).

### 5. Thanh Điều khiển & Nút Lưu Hành động (Action Controls)
- Nút "Submit Feedback" màu xanh ngọc nổi bật, tự động chuyển sang "Update Feedback" ngay sau khi gửi thành công để HLV có thể cập nhật linh hoạt trong thời hạn 48 giờ.
- Nút "Back to Schedule" liên kết nhanh quay lại trang Lịch dạy của Huấn luyện viên.

---

## 3.47.3.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `sessionId` | UUID | Mã định danh ca tập cần đánh giá (trích xuất từ URL path) |
| `techniqueScore` | Number | Điểm đánh giá chuẩn kỹ thuật động tác (1–10, mặc định: 8) |
| `focusScore` | Number | Điểm đánh giá mức độ tập trung và tinh thần tập luyện (1–10, mặc định: 8) |
| `enduranceScore` | Number | Điểm đánh giá sức bền và thể lực học viên (1–10, mặc định: 7) |
| `rpeScore` | Number | Thang điểm gắng sức Rating of Perceived Exertion (1–10, mặc định: 7) |
| `strengths` | String | Nhận xét chuyên môn về điểm mạnh và tinh thần buổi tập (Tối đa 1000 ký tự, bắt buộc) |
| `improvements` | String | Các lỗi kỹ thuật cần khắc phục và sửa đổi tư thế (Tối đa 1000 ký tự, tùy chọn) |
| `additionalNotes/recoveryAdvice` | String | Hướng dẫn hồi phục, bài tập về nhà và sinh hoạt (Tối đa 500 ký tự, tùy chọn) |
| `nextSessionAdjustments` | Array&lt;String&gt; | Danh sách các đề xuất điều chỉnh cho buổi tập tiếp theo |

### Validation Rules

- **Xác thực phiên & Phân quyền (Authentication & RBAC):** Yêu cầu Bearer Token hợp lệ với vai trò `Role.TRAINER`.
- **Ranh giới sở hữu (Ownership Boundary):** Huấn luyện viên chỉ được phép đánh giá ca tập do chính mình phụ trách (`session.trn_id === trainer.id`). Truy cập ca tập của HLV khác sẽ bị chặn với mã lỗi HTTP 403 Forbidden.
- **Ràng buộc trạng thái ca tập:** Không cho phép ghi nhận đánh giá đối với ca tập đã bị hủy bỏ (`status === 'CANCELLED'`).
- **Quy định Đánh giá Buổi tập (BR-112):**
  + Ca tập phải đã diễn ra (hiện tại >= giờ bắt đầu hoặc đã COMPLETED).
  + Bắt buộc nhập đầy đủ 3 trường nhận xét (Member Performance & Attitude, Technical Errors & Form Correction, Additional Notes), không được để trống.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `sessionId` | UUID | Định danh ca tập |
| `status` | String | Trạng thái ca tập (`COMPLETED`) |
| `startTime` / `endTime` | ISO String | Khung thời gian ca tập |
| `completedAt` | ISO String / null | Thời điểm ca tập hoàn thành |
| `customer` | Object | Thông tin học viên (`id`, `fullName`, `avatarUrl`, `phone`) |
| `trainer` | Object | Thông tin HLV phụ trách (`id`, `fullName`, `avatarUrl`) |
| `planName` | String / null | Tên giáo án tập luyện |
| `packageName` | String / null | Tên gói dịch vụ PT áp dụng |
| `feedback` | Object / null | Chi tiết bản ghi đánh giá chuyên môn đã lưu |
| `canEdit` | Boolean | Cờ xác định quyền chỉnh sửa của HLV |