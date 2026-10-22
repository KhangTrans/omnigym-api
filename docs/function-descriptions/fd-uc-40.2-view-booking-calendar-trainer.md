# 3.40.2 Function: Xem Lịch Giảng Dạy Huấn Luyện Viên (UC-40.2: View Booking Calendar Trainer)

## 3.40.2.1 Function Description

- **Interface:** Web Client Interface (Trainer Portal - `/trainer/schedule` hoặc `/trainer/calendar`)
- **Data Processing Overview:**
  - **Xác thực & Phân quyền bảo mật:**
    - Kiểm tra tính hợp lệ của mã thông báo JWT Bearer token và quyền vai trò Huấn luyện viên (`Role.TRAINER`).
    - Trích xuất định danh tài khoản HLV từ phiên làm việc hiện tại (`userId = CurrentUser('sub')`).
    - Kiểm tra sự tồn tại của hồ sơ HLV trong bảng `trainers`.
  - **Xử lý tham số truy vấn (`TrainerPersonalScheduleQueryDto`):**
    - `startDate`: Ngày bắt đầu khoảng thời gian tra cứu (mặc định Thứ Hai đầu tuần hiện tại lúc 00:00:00).
    - `endDate`: Ngày kết thúc khoảng thời gian tra cứu (mặc định Chủ Nhật cuối tuần hiện tại lúc 23:59:59.999).
    - `status`: Lọc theo trạng thái ca tập (`ALL`, `SCHEDULED`, `COMPLETED`, `RESCHEDULED`, `CANCELLED`).
    - `search`: Từ khóa tìm kiếm theo tên học viên, mã học viên hoặc tên gói tập.
  - **Kiểm tra tính hợp lệ nghiệp vụ:**
    - Ngày bắt đầu không được lớn hơn ngày kết thúc (`startDate <= endDate`).
    - Khoảng thời gian tra cứu tối đa không được vượt quá 90 ngày (`EX-01`).
  - **Truy vấn cơ sở dữ liệu (PostgreSQL / Prisma ORM):**
    - Bảng `workout_sessions`: Lấy danh sách các ca tập có `trn_id = trainer.id` và `startTime` nằm trong khoảng thời gian `[startDate, endDate]`.
    - Join bảng `customers` và `accounts` để lấy thông tin chi tiết học viên (ảnh đại diện `avatarUrl`, họ tên `fullName`, mã học viên `customerCode`, số điện thoại liên hệ `phone`).
    - Join bảng `customer_packages` và `packages` để lấy thông tin hợp đồng PT (tên gói tập `name`, số buổi còn lại `remaining_sessions`, tổng số buổi `total_sessions`).
    - Join bảng `workout_plans` để lấy tên giáo án rèn luyện (`plan_name`).
    - Bảng `trainer_day_offs`: Lấy danh sách các ngày nghỉ phép hoặc thứ nghỉ cố định trong tuần đã được phê duyệt (`status = 'APPROVED'`).
  - **Tổng hợp chỉ số KPI & Đối chiếu Business Rules:**
    - Thống kê tổng số ca dạy trong kỳ (`totalSessions`), số ca sắp diễn ra (`scheduledSessions`), số ca hoàn thành (`completedSessions`), số ca dời lịch (`rescheduledSessions`), số ca hủy (`cancelledSessions`), tổng số giờ huấn luyện (`totalTeachingHours`) và số lượng học viên duy nhất (`activeClientsCount`).
    - **Quy tắc BR-040 (Session Booking):** Học viên phải đặt lịch hẹn buổi tập với Huấn luyện viên trước thời điểm bắt đầu tối thiểu 12 tiếng. Hệ thống gắn cờ tuân thủ `isAdvanceBookingCompliant`.
    - **Quy tắc BR-041 (Session Verification):** Buổi tập chỉ được chuyển sang trạng thái 'Hoàn thành' khi cả Hội viên và PT cùng xác nhận qua mã OTP hoặc chữ ký điện tử kép.
  - Trả về đối tượng `TrainerPersonalScheduleResponseDto` kèm mã HTTP `200 OK`.

---

## 3.40.2.2 Screen Layout

*Figure 40.2: Giao diện Lịch Hướng Dẫn Giảng Dạy & Thời Khóa Biểu Huấn Luyện Viên*

Giao diện được thiết kế hiện đại, khoa học, tối ưu trải nghiệm người dùng với Dark Mode chuẩn học thuật:
- **Thanh tiêu đề (Page Header):**
  - Tiêu đề: "Lịch huấn luyện".
  - Bộ 3 nút chuyển đổi chế độ xem: `Bàn cờ 8 Slot` (mặc định), `Cột ngày`, `Tháng` và nút Làm mới dữ liệu tức thì.
- **Hàng 4 Thẻ Thống Kê KPI (Summary KPI Cards):**
  - *Tổng ca dạy:* Hiển thị tổng số ca trong kỳ cùng tổng số giờ huấn luyện.
  - *Sắp diễn ra:* Thẻ viền xanh ngọc (Emerald), hiển thị số lượng ca chờ dạy và số học viên đặt lịch.
  - *Đã hoàn thành:* Thẻ viền xanh dương (Cyan), ghi nhận số ca đã xác thực hoàn thành theo BR-041.
  - *Dời / Hủy:* Thẻ viền vàng hổ phách (Amber), thống kê số ca có phát sinh dời lịch hoặc hủy.
- **Thanh Điều Hướng & Bộ Lọc Thời Gian (Navigation & Filter Bar):**
  - Cụm nút chuyển tuần: "Tuần trước", "Hôm nay", "Tuần sau".
  - Nhãn hiển thị khoảng ngày hiện tại (ví dụ: `19/10/2026 – 25/10/2026`).
  - Cụm nút lọc trạng thái ca tập: `Tất cả`, `Sắp tới`, `Hoàn thành`.
  - Ô tìm kiếm nhanh theo tên học viên hoặc số điện thoại.
- **Bàn Cờ Lịch Ma Trận 8 Khung Giờ Cố Định (Timetable 8 Slots Grid):**
  - **Trục dọc (8 Slot chuẩn 90 phút):**
    + *Buổi Sáng:* Slot 1 (05:00 – 06:30), Slot 2 (07:00 – 08:30), Slot 3 (09:00 – 10:30).
    + *Trưa & Chiều:* Slot 4 (11:00 – 12:30), Slot 5 (13:00 – 14:30), Slot 6 (15:00 – 16:30).
    + *Buổi Tối:* Slot 7 (17:00 – 18:30), Slot 8 (19:00 – 20:30).
  - **Trục ngang (7 ngày trong tuần):** Thứ Hai đến Chủ Nhật, hiển thị ngày trong tháng và đánh dấu ngày "Hôm nay", huy hiệu "Nghỉ" nếu ngày đó HLV nghỉ phép.
  - Mỗi ô giao nhau giữa Slot và Ngày:
    + Nếu có ca tập (ví dụ: Slot 8 Thứ Năm lúc 19:00 - 20:30, Slot 5 Thứ Bảy lúc 13:00 - 14:30): Hiển thị thẻ ca tập chuẩn sắc nét, khung giờ, avatar, tên học viên, gói tập PT.
    + Kiểm soát trạng thái thời gian thông minh:
      * Nếu chưa tới giờ tập: Huy hiệu `Sắp diễn ra`, nút bị khóa `🔒 Chưa tới giờ` (chỉ cho phép vào trước 15 phút).
      * Nếu đang trong giờ tập: Huy hiệu `Đang diễn ra`, nút hành động sáng `Dạy ngay →`.
      * Nếu đã qua giờ tập mà chưa xác nhận: Huy hiệu chuyển sang màu vàng `Chờ xác nhận`, nút chuyển thành `Xác nhận →` điều hướng tới trang xác thực hoàn thành theo `BR-041`.
      * Nếu đã hoàn thành: Huy hiệu màu xanh dương `Hoàn thành`, nút chuyển thành `Đánh giá →` mở trang phản hồi buổi tập.
    + Nếu là ngày nghỉ phép: Hiển thị ô màu đỏ nhạt "Nghỉ phép".
    + Nếu rảnh: Hiển thị ô trống tinh tế với ký hiệu `—`.
- **Cửa Sổ Modal Chi Tiết Ca Tập (Session Detail Modal):**
  - Mở ra khi bấm vào bất kỳ ca tập nào trên lịch.
  - Hiển thị chi tiết: Thời gian, thông tin học viên (Avatar, tên, mã, SĐT), gói tập, số buổi còn lại, giáo án rèn luyện, điểm đánh giá nỗ lực RPE, ghi chú ca tập.
  - Khung kiểm soát quy định nghiệp vụ: Xác nhận đạt chuẩn quy định đặt trước 12 tiếng (`BR-040`) và trạng thái xác thực kép OTP/chữ ký (`BR-041`).
  - Nút "Bắt đầu ca dạy" trực tiếp từ modal.

---

## 3.40.2.3 Function Details

### Input Data

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `startDate` | String (YYYY-MM-DD / ISO) | Không | Ngày bắt đầu khoảng thời gian tra cứu. Mặc định là Thứ Hai đầu tuần. |
| `endDate` | String (YYYY-MM-DD / ISO) | Không | Ngày kết thúc khoảng thời gian tra cứu. Mặc định là Chủ Nhật cuối tuần. |
| `status` | String (Enum) | Không | Trạng thái ca tập: `ALL`, `SCHEDULED`, `COMPLETED`, `RESCHEDULED`, `CANCELLED`. |
| `search` | String | Không | Từ khóa tìm kiếm theo tên học viên, mã học viên hoặc tên gói tập. |

### Business Validation Rules

| Mã quy tắc | Tên quy tắc | Nội dung kiểm tra |
| :--- | :--- | :--- |
| **BR-040** | Session Booking | Học viên phải đặt lịch hẹn buổi tập với Huấn luyện viên trước thời điểm bắt đầu tối thiểu 12 tiếng. Hệ thống kiểm tra khoảng cách thời gian đặt lịch và hiển thị cờ tuân thủ trên giao diện. |
| **BR-041** | Session Verification | Buổi tập chỉ được chuyển sang trạng thái 'Hoàn thành' khi cả Hội viên và PT cùng xác nhận qua mã OTP hoặc chữ ký điện tử kép. |
| **EX-01** | Time Range Limit | `startDate <= endDate` và `(endDate - startDate) <= 90 ngày`. Nếu vi phạm trả về 400 Bad Request. |
| **EX-02** | Authentication | Yêu cầu JWT token hợp lệ và tài khoản có vai trò `Role.TRAINER`. Nếu vi phạm trả về 401 Unauthorized. |

### Output Data

| Tên trường | Kiểu dữ liệu | Mô tả |
| :--- | :--- | :--- |
| `timeRange` | Object | Chứa `startDate` và `endDate` tính toán theo chuẩn ISO 8601. |
| `kpi` | Object | Bộ chỉ số: `totalSessions`, `scheduledSessions`, `completedSessions`, `rescheduledSessions`, `cancelledSessions`, `totalTeachingHours`, `activeClientsCount`. |
| `sessions` | Array | Danh sách chi tiết các ca tập (`sessionId`, `startTime`, `endTime`, `status`, `customer`, `package`, `workoutPlanTitle`, `isAdvanceBookingCompliant`, `isVerifiedCompleted`). |
| `dayOffs` | Array | Danh sách ngày nghỉ phép của HLV trong khoảng thời gian (`id`, `offDate`, `dayOfWeek`, `reason`, `status`). |
