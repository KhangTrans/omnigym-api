# 3.47.3 Function: Record Post-Session Trainer Feedback (UC-47.3)

## 3.47.3.1 Function Description

- **Interface:** Web Portal Interface (Trainer Ops Area - `/trainer/sessions/[id]/verify` & `/trainer/sessions/[id]/feedback`, Trainee View - `/workout`)
- **Business Rule Applied:** **BR-112** (Post-Session Feedback Policy)
- **Data Processing Overview:**
  1. Xác thực phiên đăng nhập của Huấn luyện viên thông qua Bearer JWT Token (`Role.TRAINER`).
  2. Truy vấn dữ liệu chi tiết ca tập, thông tin học viên, tên giáo án và gói tập áp dụng (`GET /api/workout-plans/sessions/:sessionId/feedback` & `GET /api/workout-plans/sessions/:sessionId/status`).
  3. Kiểm tra tính hợp lệ và quyền sở hữu ca tập (`trn_id = trainerId`).
  4. Hệ thống tích hợp trực tiếp giao diện đánh giá vào màn hình Xác nhận hoàn thành ca tập (`/trainer/sessions/[id]/verify`) theo quy trình hợp nhất (Unified Flow):
     - **Cột Trái (Bước 1 - Đánh giá chuyên môn):** Bắt buộc Huấn luyện viên phải ghi nhận nhận xét và điểm số trước.
     - **Cột Phải (Bước 2 - Xác thực điểm danh):** Khóa chức năng tạo mã QR/OTP (hiển thị thông báo "Evaluation Required First") cho đến khi Bước 1 được lưu thành công.
  5. Cho phép Huấn luyện viên chấm điểm các chỉ số chuyên môn và ghi nhận xét sau buổi dạy:
     - **Thang điểm 1–10:** Technique & Movement Form (Kỹ thuật động tác), Focus & Engagement (Độ tập trung & tinh thần), Endurance & Stamina (Thể lực & sức bền).
     - **Thang đo gắng sức RPE (1–10):** Đánh giá mức độ gắng sức thực tế của học viên.
     - **Nhận xét chuyên sâu:** Điểm sáng & thái độ tập luyện (Member Performance & Attitude - Bắt buộc), Lỗi kỹ thuật cần khắc phục (Technical Errors & Form Correction - Bắt buộc), Ghi chú dặn dò bổ sung (Additional Notes - Tùy chọn `Optional`).
  6. Ghi nhận dữ liệu đánh giá vào cơ sở dữ liệu (`POST /api/workout-plans/sessions/:sessionId/feedback`):
     - Lưu trữ cấu trúc JSON đánh giá đầy đủ gồm các thang điểm (Technique, Focus, Endurance, RPE) và các phần nhận xét vào cột chuyên biệt `trainer_feedback` của bảng `workout_sessions`.
     - Cột `session_notes` được bảo toàn nguyên vẹn cho dữ liệu mã slot và ghi chú vận hành ban đầu của ca tập.
     - Bỏ trường `rpe_score` dư thừa trên cơ sở dữ liệu; điểm số RPE được đồng bộ trực tiếp từ JSON `trainer_feedback`.
  7. Mở khóa và tự động phát mã xác thực:
     - Ở lần lưu đánh giá đầu tiên, hệ thống tự động gọi `initiateSessionCompletion` để phát sinh mã QR động và OTP 6 số kèm đồng hồ đếm ngược 10 phút ở Cột Phải.
     - Khi Huấn luyện viên cập nhật lại nhận xét (Update Feedback), hệ thống chỉ cập nhật nội dung vào `trainer_feedback`, **giữ nguyên mã QR, OTP và thời gian đếm ngược hiện tại của học viên**, không tái sinh mã.
  8. Đồng bộ bản ghi đánh giá vào hồ sơ học viên: Học viên mở chi tiết ca tập đã hoàn thành tại màn hình Luyện tập (`/workout`) sẽ thấy ngay Thẻ đánh giá chuyên môn từ HLV qua modal chuyên biệt `CustomerSessionFeedbackModal` (UC-62).

---

## 3.47.3.2 Screen Layout

*Figure 47.3: Unified Post-Session Evaluation & Attendance Verification Screen (`/trainer/sessions/[id]/verify`)*

Giao diện được thiết kế hiện đại trên nền tối (Dark Theme), bố cục 2 cột (12 cột lưới) hợp nhất luồng nghiệp vụ đánh giá và xác thực:

### 1. Cột Trái (Col 1 — Bước 1: Post-Session Evaluation - 7 Cột)
- **Header Panel:** Tiêu đề "1. Post-Session Evaluation" kèm huy hiệu trạng thái:
  - Khi chưa đánh giá: Badge vàng hổ phách `Required Step *`.
  - Khi đã có đánh giá: Badge xanh lục bảo `Evaluated ✓` kèm thời gian cập nhật gần nhất.
- **Notice Banner:** Hướng dẫn HLV hoàn thành đánh giá kỹ thuật và thái độ để mở khóa mã QR điểm danh bên phải.
- **Khối Điểm số & Mức độ Gắng sức (Sliders 1–10):**
  - **Technique & Form (1–10):** Chấm điểm kỹ thuật, quỹ đạo tạ, tư thế cột sống và khớp.
  - **Focus & Engagement (1–10):** Chấm điểm tinh thần tập luyện, sự tập trung và tuân thủ thời gian nghỉ.
  - **Endurance & Stamina (1–10):** Chấm điểm sức bền tim mạch và khả năng phục hồi giữa các hiệp.
  - **RPE Score (1–10):** Đánh giá mức độ gắng sức thực tế của học viên.
- **Khối Nhận xét Chuyên môn:**
  - **Member Performance & Attitude (Textarea, bắt buộc `*`):** Ghi nhận các động tác làm tốt, thái độ tích cực, tinh thần tập luyện.
  - **Technical Errors & Form Correction (Textarea, bắt buộc `*`):** Ghi chú các lỗi sai cần khắc phục ở các buổi tập tới (gối chụm, cong lưng, góc tay).
  - **Additional Notes (Textarea, tùy chọn - Optional):** Ghi chú thêm, lời khuyên phục hồi hoặc dặn dò dinh dưỡng (không bắt buộc).
- **Thanh Điều khiển Nút Lưu:**
  - Khi chưa lưu: Nút "Save Evaluation & Unlock QR Sign-Off" màu xanh ngọc nổi bật.
  - Khi đã lưu: Nút tự động đổi sang "Update Evaluation" cho phép HLV điều chỉnh trong 48 giờ.
  - Khi quá 48 giờ: Nút chuyển sang trạng thái "Locked (>48h)".

### 2. Cột Phải (Col 2 — Bước 2: Attendance Verification & Session Info - 5 Cột)
- **Panel 2. Attendance Verification:**
  - **Khi chưa đánh giá:** Hộp thông báo "Evaluation Required First" kèm biểu tượng ánh sao vàng, hướng dẫn hoàn thành Bước 1 ở cột trái trước.
  - **Khi đã đánh giá:** Hiển thị Mã QR động sắc nét trên nền trắng, Mã OTP 6 số to rõ màu xanh Emerald (`text-3xl font-extrabold`), Đồng hồ đếm ngược 10 phút, và nút "Regenerate Verification Code" khi mã hết hạn.
  - **Khi học viên đã xác nhận hoàn tất:** Hộp thông báo hoàn thành rực rỡ "Workout Session Verified!" kèm thời gian hoàn tất và nút quay lại Lịch tập.
- **Panel Session Information:**
  - Trạng thái ca tập (`COMPLETED` hoặc `Awaiting Member Sign-off`).
  - Tên giáo án tập luyện.
  - Tên học viên được chỉ định.
  - Khung giờ ca tập theo lịch trình.
  - Nút điều hướng "Back to Schedule".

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
| `improvements` | String | Các lỗi kỹ thuật cần khắc phục và sửa đổi tư thế (Tối đa 1000 ký tự, bắt buộc) |
| `recoveryAdvice` | String | Ghi chú bổ sung, dặn dò hồi phục và sinh hoạt (Tối đa 500 ký tự, tùy chọn - Optional) |
| `nextSessionAdjustments` | Array&lt;String&gt; | Danh sách các đề xuất điều chỉnh cho buổi tập tiếp theo |

### Validation Rules

- **Xác thực phiên & Phân quyền (Authentication & RBAC):** Yêu cầu Bearer Token hợp lệ với vai trò `Role.TRAINER`.
- **Ranh giới sở hữu (Ownership Boundary):** Huấn luyện viên chỉ được phép đánh giá ca tập do chính mình phụ trách (`session.trn_id === trainer.id`). Truy cập ca tập của HLV khác sẽ bị chặn với mã lỗi HTTP 403 Forbidden.
- **Ràng buộc trạng thái ca tập:** Không cho phép ghi nhận đánh giá đối với ca tập đã bị hủy bỏ (`status === 'CANCELLED'`) hoặc đã dời lịch (`status === 'RESCHEDULED'`).
- **Điều kiện tiên quyết hoàn thành ca tập:** Huấn luyện viên bắt buộc phải hoàn tất đánh giá chuyên môn (`trainer_feedback`) trước khi hệ thống cho phép tạo mã xác thực hoàn thành (`initiateSessionCompletion`) hoặc xác nhận hoàn tất buổi tập (`verifySessionCompletion`).
- **Quy định Đánh giá Buổi tập (BR-112):**
  + Ca tập phải đã diễn ra (thời điểm hiện tại >= giờ bắt đầu hoặc đã COMPLETED).
  + Bắt buộc nhập đầy đủ 2 trường nhận xét chuyên sâu (`strengths` - Member Performance & Attitude, `improvements` - Technical Errors & Form Correction), không được để trống.
  + Trường `recoveryAdvice` (Additional Notes) là tùy chọn không bắt buộc.
  + Đánh giá chỉ được tạo mới hoặc chỉnh sửa trong thời hạn tối đa 48 giờ kể từ khi kết thúc buổi tập.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `sessionId` | UUID | Định danh ca tập |
| `status` | String | Trạng thái ca tập (`SCHEDULED` hoặc `COMPLETED`) |
| `startTime` / `endTime` | ISO String | Khung thời gian ca tập |
| `completedAt` | ISO String / null | Thời điểm ca tập hoàn thành |
| `customer` | Object | Thông tin học viên (`id`, `fullName`, `avatarUrl`, `phone`) |
| `trainer` | Object | Thông tin HLV phụ trách (`id`, `fullName`, `avatarUrl`) |
| `planName` | String / null | Tên giáo án tập luyện |
| `packageName` | String / null | Tên gói dịch vụ PT áp dụng |
| `feedback` | Object / null | Chi tiết bản ghi đánh giá chuyên môn đã lưu |
| `canEdit` | Boolean | Cờ xác định quyền chỉnh sửa của HLV |
| `isLocked` | Boolean | Cờ khóa đánh giá khi quá thời hạn 48 giờ |
