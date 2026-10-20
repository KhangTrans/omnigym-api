# 3.14.2 Function: Thiết Lập Khung Giờ Rảnh Hội Viên (UC-14.2: Set Member Availability)

## 3.14.2.1 Function Description

- **Interface:** Web Client Interface (Customer Profile - `/profile?tab=availability`)
- **Data Processing Overview:**
  - Xác thực phiên làm việc an toàn qua mã JWT Bearer và kiểm tra quyền vai trò Hội viên (`Role.CUSTOMER`).
  - Trích xuất định danh Hội viên (`customerId`) từ thông tin phiên làm việc hiện tại (`CurrentUser('sub')`).
  - **Truy xuất lịch rảnh hiện tại (`GET /api/customer-availabilities/my-availability`):**
    - Đọc dữ liệu từ bảng `customer_availabilities` theo `cus_id` với điều kiện `is_active = true`.
    - Trả về danh sách các slot (Thứ trong tuần 2-8, giờ bắt đầu, giờ kết thúc, ghi chú) kèm số lượng slot tối đa (56 slot theo quy chuẩn 8 slot cố định × 7 ngày).
  - **Cập nhật lịch rảnh mới (`PUT /api/customer-availabilities/my-availability`):**
    - Tiếp nhận mảng danh sách `slots` từ `SetAvailabilityDto`.
    - Kiểm tra tính hợp lệ của dữ liệu:
      + **BR-020 (Member Availability Limit):** Kiểm tra `slots.length <= 56`. Nếu vượt quá 56 slot, ném lỗi 400 Bad Request.
      + **Tiêu chuẩn an toàn y tế thể thao (UC-14.1):** Kiểm tra hội viên đã hoàn thành khảo sát thể trạng ban đầu.
      + **Giờ bắt đầu & Giờ kết thúc:** Đảm bảo `startTime < endTime` và tương thích 8 slot cố định của phòng tập.
      + **Không chồng lấn nội bộ:** Đảm bảo các slot trong cùng một ngày không bị giao thoa thời gian với nhau.
      + **BR-021 (Schedule Conflict Prevention):** Đối chiếu với các ca tập PT sắp tới của hội viên trong bảng `workout_sessions` (trạng thái `SCHEDULED` hoặc `RESCHEDULED`), đảm bảo không trùng giờ với các buổi tập đã lên lịch.
    - Khởi tạo giao dịch cơ sở dữ liệu (`$transaction`):
      + Xóa toàn bộ các bản ghi khung giờ rảnh cũ của hội viên (`deleteMany`).
      + Chèn mới danh sách các khung giờ rảnh hợp lệ vào bảng `customer_availabilities`.
    - Trả về danh sách các khung giờ rảnh sau khi cập nhật thành công.

## 3.14.2.2 Screen Layout

*Figure 14.2: Màn hình thiết lập khung giờ rảnh trong tuần của Hội viên*

Giao diện gồm thanh tiêu đề hồ sơ, thanh điều hướng tab cài đặt, khu vực ma trận 8 slot cố định chia theo 3 buổi (Sáng, Trưa & Chiều, Tối), các nút tiện ích thao tác nhanh và trạng thái đồng bộ tức thì.

- **Thẻ Banner Hướng Dẫn & Quy Tắc:**
  - Tiêu đề: "Ghép Lịch Thông Minh Với Huấn Luyện Viên".
  - Mô tả lợi ích: Giúp hệ thống tính toán độ tương thích lịch tập (BR-096) và tối ưu hóa thời gian đặt lịch tập với PT.
  - Các mốc quy tắc: `BR-020` (Hỗ trợ full tuần với 8 slot chuẩn cố định 90 phút/ngày, tối đa 56 slot) và `BR-021` (Không trùng với các ca tập PT đã xác nhận).
- **Bộ Chuyển Đổi Thứ Trong Tuần:**
  - Danh sách nút chuyển ngày từ Thứ 2 đến Chủ nhật, có chỉ báo số lượng slot đã chọn trong từng ngày.
  - Nút tiện ích "Áp dụng cả tuần" và "Bỏ chọn ngày này" cùng dòng gọn gàng.
- **Khu Vực Ma Trận 8 Khung Giờ Cố Định (Chia Theo 3 Buổi):**
  - **Buổi Sáng (05:00 - 10:30):** Slot 1 (05:00 - 06:30), Slot 2 (07:00 - 08:30), Slot 3 (09:00 - 10:30) [Lưới 3 cột đồng nhất].
  - **Trưa & Chiều (11:00 - 16:30):** Slot 4 (11:00 - 12:30), Slot 5 (13:00 - 14:30), Slot 6 (15:00 - 16:30) [Lưới 3 cột đồng nhất].
  - **Buổi Tối (17:00 - 20:30):** Slot 7 (17:00 - 18:30), Slot 8 (19:00 - 20:30) [Kích thước ô cân đối đồng bộ 3 cột].
  - Mỗi ô slot hiển thị tên slot, khung giờ, thời lượng 90 phút, trạng thái Đang rảnh / Không rảnh kèm dấu tích xanh.
- **Cơ Chế Phản Hồi Tức Thì (Optimistic UI Update 0ms):**
  - Khi click vào bất kỳ slot nào hoặc bấm nút "Chọn Cả Tuần", giao diện cập nhật ngay lập tức trong 0ms.
  - Hệ thống ngầm gửi request lưu vào server và hiển thị badge trạng thái "Đang lưu..." / "Đã lưu vào hệ thống", hoàn toàn loại bỏ tình trạng đơ giật hay nút bị reload thành icon xoay.

## 3.14.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `slots` | Mảng danh sách các khung giờ rảnh cần thiết lập (Tối đa 56 phần tử theo BR-020) |
| `slots[].dayOfWeek` | Thứ trong tuần (Số nguyên từ 2 = Thứ 2 đến 8 = Chủ nhật) |
| `slots[].startTime` | Thời gian bắt đầu (Chuỗi định dạng "HH:mm", ví dụ: "07:00") |
| `slots[].endTime` | Thời gian kết thúc (Chuỗi định dạng "HH:mm", ví dụ: "08:30") |
| `slots[].note` | Ghi chú thêm cho khung giờ rảnh (Tùy chọn, tối đa 255 ký tự) |

### Validation Rules

- `slots`: Phải là mảng có tối đa 56 phần tử (`@IsArray()`, `@ArrayMaxSize(56)` - Tuân thủ BR-020).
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

---

## Business Rules

**Applicable Business Rules:** BR-020, BR-021

- **BR-020 (Member Availability):** Hội viên được cài đặt khung giờ rảnh theo 8 slot cố định của phòng gym để hệ thống tự động gợi ý lịch tập phù hợp với PT.
- **BR-021 (Member Availability):** Khung giờ rảnh thiết lập không được trùng lặp với các ca tập PT đã xác nhận trước đó hoặc các khung giờ trong quá khứ.
