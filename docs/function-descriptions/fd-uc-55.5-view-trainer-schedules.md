# 3.55.5 Function: View Trainer Schedules (UC-55.5)

## 3.55.5.1 Function Description

- **Interface:** Management Dashboard Interface (Web Admin / Manager Portal - `/admin/schedule`)
- **Data Processing Overview:**
  - Xác thực phiên làm việc và kiểm tra phân quyền người dùng (chỉ cho phép các vai trò `MANAGER`, `SYSTEM_ADMIN`).
  - Tiếp nhận và xác thực các tham số truy vấn (`AdminTrainerScheduleQueryDto`):
    - `startDate`: Ngày bắt đầu kỳ tra cứu (mặc định là Thứ Hai đầu tuần hiện tại).
    - `endDate`: Ngày kết thúc kỳ tra cứu (mặc định là Chủ Nhật cuối tuần hiện tại).
    - `trainerId`: Lọc theo Huấn luyện viên cụ thể (tùy chọn, UUID).
    - `status`: Lọc theo trạng thái ca tập (`ALL`, `SCHEDULED`, `COMPLETED`, `RESCHEDULED`, `CANCELLED`).
    - `timeSlot`: Lọc theo khung ca trong ngày (`ALL`, `MORNING`: 06:00-12:00, `AFTERNOON`: 12:00-17:00, `EVENING`: 17:00-22:00).
    - `search`: Từ khóa tìm kiếm theo tên HLV, học viên hoặc gói tập.
  - Kiểm tra các quy tắc nghiệp vụ:
    - Ngày bắt đầu không được lớn hơn ngày kết thúc (`startDate <= endDate`).
    - Khoảng thời gian tra cứu không được vượt quá 90 ngày (`EX-01`).
    - Nếu có `trainerId`, kiểm tra sự tồn tại của HLV trong bảng `trainers` (`EX-03`).
  - Truy vấn dữ liệu từ cơ sở dữ liệu PostgreSQL thông qua Prisma ORM:
    - Bảng `workout_sessions` kết hợp `trainers`, `customers`, `customer_packages`, `packages`, `workout_plans`.
    - Bảng `trainer_day_offs` lấy danh sách ngày nghỉ đã duyệt của HLV trong khoảng thời gian.
  - Tổng hợp dữ liệu phân tích:
    - **KPIs:** Tổng số ca dạy, số ca theo từng trạng thái, tổng số giờ dạy, số HLV tham gia, khung giờ cao điểm nhất (`peakHour`).
    - **Heatmap:** Bản đồ nhiệt mật độ ca dạy theo từng khung giờ trong tuần (phân loại mức độ: `LOW`, `MEDIUM`, `HIGH`, `PEAK`).
    - **Workload Summary:** Thống kê khối lượng công việc từng HLV (số ca, số giờ, số học viên active).
  - Trả về đối tượng `AdminTrainerScheduleResponseDto` mã HTTP `200 OK`.

---

## 3.55.5.2 Screen Layout

_Figure 55.5: Giao diện Giám sát Thời khóa biểu & Mật độ Ca dạy HLV (Manager/Admin)_

Giao diện được tổ chức trực quan, hiện đại tại đường dẫn `/admin/schedule`:
- **Thanh tiêu đề (Header):** Tiêu đề "Thời Khóa Biểu & Mật Độ Ca Dạy Huấn Luyện Viên", chú thích chức năng UC-55.5, đồng hồ thời gian thực và nút làm mới dữ liệu.
- **Bộ lọc tra cứu (Filter Bar):**
  - Bộ chọn khoảng thời gian (Date Range Picker): Tuần này, Tháng này, hoặc tùy chỉnh ngày.
  - Dropdown chọn Huấn luyện viên cụ thể hoặc xem toàn bộ đội ngũ.
  - Dropdown lọc trạng thái ca tập (`SCHEDULED`, `COMPLETED`, `RESCHEDULED`, `CANCELLED`).
  - Dropdown lọc ca sáng/chiều/tối (`MORNING`, `AFTERNOON`, `EVENING`).
  - Ô tìm kiếm nhanh theo tên HLV, học viên, gói dịch vụ.
- **Hàng chỉ số KPI thống kê (KPI Cards):**
  - *Tổng ca dạy*, *Ca sắp diễn ra*, *Ca hoàn thành*, *Ca dời lịch*, *Tổng giờ dạy*, *Số HLV giảng dạy*, *Khung giờ cao điểm*.
- **Bản đồ nhiệt mật độ (Schedule Density Heatmap):**
  - Lưới trực quan thể hiện phân bố ca dạy theo ngày trong tuần và khung giờ.
  - Hiển thị màu sắc theo cấp độ mật độ (Xanh lá - Thấp, Vàng - Trung bình, Cam - Cao, Đỏ - Cao điểm).
  - Cho phép nhấp vào ô để xem danh sách ca dạy chi tiết tại khung giờ đó.
- **Danh sách thời khóa biểu & Thống kê tải công việc (Workload & Master Schedule):**
  - Chuyển đổi giữa chế độ xem Lịch (Calendar View) và Danh sách (List View).
  - Thẻ thông tin từng ca tập: Thời gian, HLV phụ trách, Học viên, Tên gói tập, Trạng thái và Điểm RPE.
  - Cột thống kê khối lượng công việc (Workload Summary) của từng Huấn luyện viên.

---

## 3.55.5.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `startDate` (Query, Optional) | `String` | Ngày bắt đầu tra cứu (YYYY-MM-DD hoặc ISO 8601) |
| `endDate` (Query, Optional) | `String` | Ngày kết thúc tra cứu (YYYY-MM-DD hoặc ISO 8601) |
| `trainerId` (Query, Optional) | `UUID` | Lọc theo một Huấn luyện viên cụ thể |
| `status` (Query, Optional) | `String` | Lọc theo trạng thái ca tập (`ALL`, `SCHEDULED`, ...) |
| `timeSlot` (Query, Optional) | `String` | Lọc theo khung giờ (`ALL`, `MORNING`, `AFTERNOON`, `EVENING`) |
| `search` (Query, Optional) | `String` | Từ khóa tìm kiếm HLV, học viên hoặc gói tập |
| `Authorization` (Header, Required) | `String` | Bearer Token của Manager hoặc Admin |

### Validation Rules

- **Authentication & Authorization (EX-02):** Bắt buộc Bearer Token hợp lệ. Vai trò phải là `MANAGER` hoặc `SYSTEM_ADMIN` (nếu sai trả về `401 Unauthorized` hoặc `403 Forbidden`).
- **Khoảng thời gian hợp lệ (EX-01):** `startDate <= endDate` và `(endDate - startDate) <= 90 ngày` (nếu sai trả về `400 Bad Request`).
- **HLV hợp lệ (EX-03):** Nếu truyền `trainerId`, HLV phải tồn tại trong bảng `trainers` (nếu không tồn tại trả về `404 Not Found`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `timeRange` | `TimeRangeDto` | Khoảng thời gian áp dụng thực tế |
| `kpi` | `TrainerScheduleKpiDto` | Chỉ số thống kê tổng quan (tổng ca, giờ dạy, ca cao điểm...) |
| `densityHeatmap` | `HeatmapSlotDto[]` | Mảng dữ liệu bản đồ nhiệt mật độ ca dạy |
| `trainerWorkloads` | `TrainerWorkloadSummaryDto[]` | Bảng phân bố khối lượng công việc từng HLV |
| `sessions` | `TrainerScheduleItemDto[]` | Danh sách chi tiết các buổi tập trong kỳ |
| `dayOffs` | `TrainerDayOffItemDto[]` | Danh sách ngày nghỉ của HLV trong kỳ |
