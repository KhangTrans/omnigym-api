# 3.14.2 Function: Thiết Lập Khung Giờ Rảnh Hội Viên (UC-14.2: Set Member Availability)

## 3.14.2.1 Function Description

- **Interface:** Web Client Interface (Customer Profile - `/profile?tab=availability`)
- **Data Processing Overview:**
  - Xác thực phiên làm việc an toàn qua mã JWT Bearer và kiểm tra quyền vai trò Hội viên (`Role.CUSTOMER`).
  - Trích xuất định danh Hội viên (`customerId`) từ thông tin phiên làm việc hiện tại (`CurrentUser('sub')`).
  - **Truy xuất lịch rảnh hiện tại (`GET /api/customer-availabilities/my-availability`):**
    - Đọc dữ liệu từ bảng `customer_availabilities` theo `cus_id` với điều kiện `is_active = true`.
    - Trả về danh sách các slot (Thứ trong tuần 2-8, giờ bắt đầu, giờ kết thúc, ghi chú) kèm số lượng slot tối đa (3 slot theo `BR-020`).
  - **Cập nhật lịch rảnh mới (`PUT /api/customer-availabilities/my-availability`):**
    - Tiếp nhận mảng danh sách `slots` từ `SetAvailabilityDto`.
    - Kiểm tra tính hợp lệ của dữ liệu:
      + **BR-020 (Member Availability Limit):** Kiểm tra `slots.length <= 3`. Nếu vượt quá 3 slot, ném lỗi 400 Bad Request.
      + **Giờ bắt đầu & Giờ kết thúc:** Đảm bảo `startTime < endTime` và thời lượng mỗi slot tối thiểu 30 phút.
      + **Không chồng lấn nội bộ:** Đảm bảo các slot trong cùng một ngày không bị giao thoa thời gian với nhau.
      + **BR-021 (Schedule Conflict Prevention):** Đối chiếu với các ca tập PT sắp tới của hội viên trong bảng `workout_sessions` (trạng thái `SCHEDULED` hoặc `RESCHEDULED`), đảm bảo không trùng giờ với các buổi tập đã lên lịch.
    - Khởi tạo giao dịch cơ sở dữ liệu (`$transaction`):
      + Xóa toàn bộ các bản ghi khung giờ rảnh cũ của hội viên (`deleteMany`).
      + Chèn mới danh sách các khung giờ rảnh hợp lệ vào bảng `customer_availabilities`.
    - Trả về danh sách các khung giờ rảnh sau khi cập nhật thành công.

## 3.14.2.2 Screen Layout

*Figure 14.2: Màn hình thiết lập khung giờ rảnh trong tuần của Hội viên*

Giao diện gồm thanh tiêu đề hồ sơ, thanh điều hướng tab cài đặt, khu vực hiển thị danh sách các khung giờ rảnh đã đăng ký, biểu mẫu thêm khung giờ mới và nút hành động lưu thay đổi.

- **Thẻ Banner Hướng Dẫn & Quy Tắc:**
  - Tiêu đề: "Ghép Lịch Thông Minh Với Huấn Luyện Viên".
  - Mô tả lợi ích: Giúp hệ thống tính toán độ tương thích lịch tập (BR-096) và tối ưu hóa thời gian đặt lịch tập với PT.
  - Các mốc quy tắc: `BR-020` (Tối đa 3 khung giờ rảnh ưu tiên/tuần) và `BR-021` (Không trùng với các ca tập PT đã xác nhận).
- **Khu Vực Khung Giờ Rảnh Đã Thiết Lập:**
  - Tiêu đề khối kèm biểu tượng lịch: "Khung Giờ Rảnh Đã Thiết Lập".
  - Huy hiệu đếm số lượng: `Đã chọn: X / 3 khung giờ` (màu xanh lá khi còn chỗ, màu vàng cam khi đã đạt mức tối đa 3/3).
  - Thẻ hiển thị từng khung giờ:
    + Tên thứ trong tuần (Thứ 2, Thứ 3, ..., Chủ nhật).
    + Khoảng thời gian: `08:00 – 10:00`.
    + Ghi chú của hội viên (nếu có).
    + Nút bấm xóa (biểu tượng thùng rác) để gỡ bỏ khung giờ khỏi danh sách.
- **Biểu Mẫu Thêm Khung Giờ Mới (Tối Đa 3):**
  - Dropdown chọn ngày trong tuần: Thứ 2 đến Chủ nhật.
  - Dropdown chọn giờ bắt đầu: Các mốc giờ từ 05:30 đến 22:00.
  - Dropdown chọn giờ kết thúc: Các mốc giờ từ 05:30 đến 22:00.
  - Ô nhập ghi chú bổ sung: Nhập mô tả mục đích hoặc thời gian linh hoạt (tối đa 255 ký tự).
  - Nút "Thêm vào danh sách": Nút bấm nổi bật (màu xanh thương hiệu `bg-emerald-600`), tự động kiểm tra và lưu ngay lập tức khung giờ rảnh vào hệ thống mà không cần nút lưu riêng.
- **Cơ Chế Tự Động Lưu (Auto-sync):**
  - Khi nhấn "Thêm vào danh sách": Hệ thống kiểm tra hợp lệ và tự động lưu ngay khung giờ mới vào cơ sở dữ liệu.
  - Khi nhấn xóa (biểu tượng thùng rác): Hệ thống tự động gỡ bỏ khung giờ khỏi cơ sở dữ liệu ngay lập tức.

## 3.14.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `slots` | Mảng danh sách các khung giờ rảnh cần thiết lập (Tối đa 3 phần tử theo BR-020) |
| `slots[].dayOfWeek` | Thứ trong tuần (Số nguyên từ 2 = Thứ 2 đến 8 = Chủ nhật) |
| `slots[].startTime` | Thời gian bắt đầu (Chuỗi định dạng "HH:mm", ví dụ: "08:00") |
| `slots[].endTime` | Thời gian kết thúc (Chuỗi định dạng "HH:mm", ví dụ: "10:00") |
| `slots[].note` | Ghi chú thêm cho khung giờ rảnh (Tùy chọn, tối đa 255 ký tự) |

### Validation Rules

- `slots`: Phải là mảng có tối đa 3 phần tử (`@IsArray()`, `@ArrayMaxSize(3)` - Tuân thủ BR-020).
- `slots[].dayOfWeek`: Số nguyên trong khoảng từ 2 đến 8 (`@IsInt()`, `@Min(2)`, `@Max(8)`).
- `slots[].startTime`: Chuỗi định dạng giờ 24h hợp lệ (`@Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)`).
- `slots[].endTime`: Chuỗi định dạng giờ 24h hợp lệ (`@Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)`).
- `slots[].note`: Chuỗi ký tự không vượt quá 255 ký tự (`@MaxLength(255)`).
- `startTime < endTime`: Thời gian bắt đầu bắt buộc phải trước thời gian kết thúc ít nhất 30 phút.
- Không trùng lặp: Các khung giờ trong cùng ngày không được giao thoa thời gian với nhau.
- Ràng buộc BR-021: Khung giờ rảnh không được trùng với các ca tập PT trong tương lai đã có trạng thái `SCHEDULED` hoặc `RESCHEDULED`.
- Xác thực phiên làm việc: Bắt buộc truyền mã JWT Bearer hợp lệ của tài khoản có vai trò Hội viên (`Role.CUSTOMER`).

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi (200 OK) |
| `message` | Thông báo kết quả ("Truy xuất danh sách khung giờ rảnh thành công." hoặc "Thiết lập danh sách khung giờ rảnh thành công.") |
| `data` | Danh sách các khung giờ rảnh đã lưu trữ |
| `data[].id` | Mã định danh UUID của khung giờ (`cavail_id`) |
| `data[].dayOfWeek` | Thứ trong tuần (2 - 8) |
| `data[].dayLabel` | Tên hiển thị thứ trong tuần (Thứ 2, ..., Chủ nhật) |
| `data[].startTime` | Giờ bắt đầu (định dạng HH:mm) |
| `data[].endTime` | Giờ kết thúc (định dạng HH:mm) |
| `data[].note` | Ghi chú của hội viên |
| `data[].isActive` | Cờ trạng thái kích hoạt (`true`) |
| `totalSlots` | Tổng số khung giờ rảnh đã thiết lập |
| `maxAllowedSlots` | Giới hạn tối đa khung giờ được phép thiết lập (3 khung giờ theo BR-020) |
