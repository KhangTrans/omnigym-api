# 3.48.1 Function: View List My Customer (Xem danh sách học viên của Huấn luyện viên)

## 3.48.1.1 Function Description

- **Interface:** Web Portal Interface (Cổng quản lý nghiệp vụ Huấn luyện viên - Trainer Portal).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu xem danh sách học viên từ Huấn luyện viên đăng nhập qua giao diện web.
  - Xác thực phiên làm việc thông qua JWT Access Token (trích xuất thông tin định danh `sub` của Huấn luyện viên) và kiểm tra quyền hạn `TRAINER`.
  - Truy vấn thông tin Huấn luyện viên từ bảng `trainers` dựa trên `trainerAccountId`.
  - Truy vấn các hợp đồng gói tập cá nhân từ bảng `customer_packages` có `trn_id = trainer.id`, kết hợp liên kết dữ liệu với bảng `customers`, `accounts`, `packages`, `workout_sessions`, và `body_metrics`.
  - Thực hiện lọc dữ liệu theo từ khóa tìm kiếm (họ tên học viên, mã học viên) và trạng thái gói tập (`ACTIVE`, `EXPIRED`, `PENDING`, `CANCELLED`).
  - Sắp xếp ưu tiên các hợp đồng đang hoạt động (`ACTIVE`) lên đầu, sau đó sắp xếp theo ngày bắt đầu mới nhất (`start_date` giảm dần).
  - Tính toán các chỉ số tiến độ rèn luyện: số buổi đã hoàn thành (`total_sessions - remaining_sessions`), phần trăm tiến độ, trích xuất ngày buổi tập hoàn thành gần nhất và chỉ số cân nặng gần nhất.
  - Áp dụng quy tắc bảo mật dữ liệu riêng tư: chỉ hiển thị thông tin học tập và tiến độ rèn luyện, ẩn toàn bộ thông tin liên hệ nhạy cảm (số điện thoại cá nhân, địa chỉ, email).
  - Trả về danh sách học viên kèm thông tin hợp đồng và tiến độ để hiển thị trực quan lên giao diện bảng dữ liệu.

---

## 3.48.1.2 Screen Layout

*Figure 48.1: Màn hình danh sách học viên của Huấn luyện viên (Trainer Customer Roster)*

Giao diện quản lý danh sách học viên nằm trong phân vùng Huấn luyện viên (`area="trainer"`), thiết kế theo phong cách hiện đại với nền tối (`bg-[#0c1424]`), viền mờ và bố cục bảng biểu khoa học:

- **Header phân vùng:** Hiển thị tiêu đề "Danh sách học viên", mô tả số lượng học viên đang phụ trách kèm breadcrumbs điều hướng "Cổng HLV > Danh sách học viên".
- **Nút Làm mới:** Nút chức năng ở góc phải header cho phép Huấn luyện viên chủ động tải lại dữ liệu danh sách học viên mới nhất từ máy chủ.
- **Ô tìm kiếm học viên:** Ô nhập văn bản hỗ trợ tìm kiếm nhanh học viên theo Họ và tên hoặc Mã học viên (`customerCode`).
- **Dropdown Lọc trạng thái:** Hộp chọn cho phép lọc danh sách theo các trạng thái gói tập ("Tất cả", "Đang hoạt động", "Hết hạn", "Chờ kích hoạt", "Đã hủy").
- **Bảng dữ liệu học viên (DataTable):**
  - **Cột Học viên:** Hiển thị ảnh đại diện (Avatar), Họ và tên học viên dưới dạng đường dẫn liên kết, kèm Mã định danh học viên (`customerCode`).
  - **Cột Gói tập:** Tên gói huấn luyện cá nhân PT đã đăng ký (ví dụ: "PT Tăng Cơ Giảm Mỡ - 24 Buổi").
  - **Cột Tiến độ:** Thanh tiến độ trực quan (`ProgressBar`) kèm tỷ lệ phần trăm và số buổi tập đã hoàn thành / tổng số buổi (ví dụ: `14/24 buổi` - `58%`).
  - **Cột Thời hạn:** Ngày bắt đầu hợp đồng và ngày dự kiến kết thúc (`DD/MM/YYYY ➔ DD/MM/YYYY`).
  - **Cột Cân nặng:** Chỉ số cân nặng mới nhất từ nhật ký thể trạng (ví dụ: `68,5 kg` hoặc "Chưa ghi nhận").
  - **Cột Buổi gần nhất:** Ngày diễn ra ca tập hoàn thành gần nhất theo định dạng ngày thân thiện hoặc "Chưa có buổi tập".
  - **Cột Trạng thái:** Huy hiệu trạng thái trực quan với màu sắc tương ứng ("Đang tập" - xanh lá, "Sắp hết buổi" - vàng cam, "Đã hoàn thành" - xanh lá mờ, "Hết hạn" - xám, "Đã hủy" - đỏ).
- **Phân trang:** Bộ điều hướng chuyển trang nằm ở chân bảng khi số lượng học viên vượt quá số dòng cấu hình.
- **Trạng thái Đang tải (Loading State):** Hiển thị khung xương Skeleton rows nhấp nháy trong lúc hệ thống truy xuất dữ liệu từ Backend.
- **Trạng thái Trống (Empty State):** Hiển thị thông báo thân thiện kèm biểu tượng khi Huấn luyện viên chưa được phân công học viên nào hoặc không tìm thấy kết quả phù hợp.
- **Trạng thái Lỗi (Error State):** Hiển thị thông báo mất kết nối mạng kèm nút "Thử lại".
- **Liên kết chi tiết học viên:** Khi click vào tên học viên, hệ thống điều hướng sang trang chi tiết học viên tại `/trainer/customers/[id]`.

---

## 3.48.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `trainerAccountId` | Mã định danh tài khoản Huấn luyện viên (lấy tự động từ trường `sub` trong JWT Access Token) |
| `search` | Từ khóa tìm kiếm theo họ tên hoặc mã học viên (Tùy chọn) |
| `status` | Bộ lọc theo trạng thái gói tập (`ACTIVE`, `EXPIRED`, `PENDING`, `CANCELLED`, `ALL`) (Tùy chọn) |

### Validation Rules

- **Xác thực phiên đăng nhập:** Bắt buộc có Bearer Token hợp lệ trong tiêu đề `Authorization`; trả về lỗi `401 Unauthorized` nếu chưa đăng nhập hoặc token hết hạn.
- **Kiểm tra vai trò người dùng:** Người dùng bắt buộc phải có vai trò `TRAINER`; trả về lỗi `403 Forbidden` nếu người dùng không có quyền Huấn luyện viên.
- **Kiểm tra tồn tại hồ sơ HLV:** Tài khoản phải có bản ghi Huấn luyện viên tương ứng trong bảng `trainers`; trả về lỗi `404 Not Found` nếu không tìm thấy.
- **Phạm vi truy cập dữ liệu:** Huấn luyện viên chỉ được xem các hợp đồng gói tập được gán trực tiếp cho chính mình (`trn_id = trainer.id`).
- **Bảo mật dữ liệu riêng tư:** Tuyệt đối không trả về số điện thoại, mật khẩu, địa chỉ cá nhân của học viên qua API.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh bản ghi hợp đồng gói tập (UUID) |
| `customerPackageId` | Mã định danh hợp đồng gói tập của học viên (`cpkg_id`) |
| `customerId` | Mã định danh duy nhất của học viên (`cus_id`) |
| `fullName` | Họ và tên đầy đủ của học viên |
| `customerCode` | Mã định danh hiển thị của học viên (ví dụ: `CUS-2026-0042`) |
| `avatarUrl` | Đường dẫn ảnh đại diện của học viên từ tài khoản |
| `packageId` | Mã định danh gói tập PT (`pkg_id`) |
| `packageName` | Tên gói huấn luyện cá nhân PT |
| `totalSessions` | Tổng số buổi tập theo hợp đồng |
| `remainingSessions` | Số buổi tập còn lại chưa sử dụng |
| `completedSessions` | Số buổi tập đã hoàn thành (`totalSessions - remainingSessions`) |
| `progressPercentage` | Tỉ lệ % tiến độ hoàn thành gói tập |
| `startDate` | Ngày bắt đầu có hiệu lực của hợp đồng (ISO String) |
| `endDate` | Ngày dự kiến kết thúc gói tập (ISO String) |
| `status` | Trạng thái gói tập (`ACTIVE`, `EXPIRED`, `CANCELLED`, `PENDING`) |
| `lastSessionDate` | Thời gian ca tập hoàn thành gần nhất (ISO String hoặc null) |
| `latestWeight` | Chỉ số cân nặng mới nhất được ghi nhận từ bảng `body_metrics` (kg hoặc null) |
