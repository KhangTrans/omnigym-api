# 3.14.2 Function: Thiết Lập Khung Giờ Rảnh Hội Viên (UC-14.2: Set Member Availability)

## 3.14.2.1 Function Description

- **Interface:** Web Client Interface (Customer Profile - `/profile?tab=availability`)
- **Data Processing Overview:**
  - Xác thực phiên làm việc an toàn qua mã JWT Bearer và kiểm tra quyền vai trò Hội viên (`Role.CUSTOMER`).
  - Trích xuất định danh Hội viên (`customerId`) từ thông tin phiên làm việc hiện tại (`CurrentUser('sub')`).
  - **Truy xuất lịch rảnh hiện tại (`GET /api/customer-availabilities/my-availability`):**
    - Đọc dữ liệu từ bảng `customer_availabilities` theo `cus_id` với điều kiện `is_active = true`.
    - **Kiểm tra trạng thái gói tập PT còn hiệu lực (BR-110):**
      + Truy vấn bảng `customer_packages` với điều kiện `status = ACTIVE`, `remaining_sessions > 0` và `end_date >= ngày hiện tại` (loại gói PT hoặc có gán Huấn luyện viên `trn_id`).
      + Nếu hội viên đang trong thời hạn gói PT và đã có lịch rảnh (`totalSlots > 0`): Hệ thống thiết lập cờ `canEdit = false`, tạo thông điệp giải thích `lockReason` và trả về thông tin chi tiết gói tập `activePackage`.
      + Nếu hội viên chưa từng thiết lập lịch rảnh (`totalSlots = 0`) hoặc gói PT đã hết hạn (`remaining_sessions = 0` hoặc `end_date < ngày hiện tại`): Hệ thống thiết lập `canEdit = true`, cho phép hội viên tự do tùy chỉnh lịch rảnh.
    - Trả về danh sách các slot (Thứ trong tuần 2-8, giờ bắt đầu, giờ kết thúc, ghi chú) kèm số lượng slot tối đa (56 slot theo quy chuẩn 8 slot cố định × 7 ngày) và trạng thái khóa `canEdit`.
  - **Cập nhật lịch rảnh mới (`PUT /api/customer-availabilities/my-availability`):**
    - Tiếp nhận mảng danh sách `slots` từ `SetAvailabilityDto`.
    - Kiểm tra tính hợp lệ của dữ liệu:
      + **Kiểm tra khóa cố định theo gói PT (BR-110):** Nếu hội viên đang có gói PT còn hiệu lực (`ACTIVE`, `remaining_sessions > 0`, `end_date >= ngày hiện tại`) và đã có lịch rảnh trước đó, hệ thống ném ngoại lệ `400 Bad Request` từ chối tuyệt đối việc sửa đổi để bảo vệ lịch dạy của HLV.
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

Giao diện gồm thanh tiêu đề hồ sơ, thanh điều hướng tab cài đặt, Banner cảnh báo trạng thái khóa gói PT (khi kích hoạt), khu vực ma trận 8 slot cố định chia theo 3 buổi (Sáng, Trưa & Chiều, Tối), các nút tiện ích thao tác nhanh và trạng thái đồng bộ tức thì.

- **Banner Khóa Lịch Rảnh Theo Gói PT (Kích hoạt khi vi phạm BR-110):**
  - Hiển thị nổi bật với nền hổ phách (`amber-500/10`), icon ổ khóa (`LockKeyhole`).
  - Tiêu đề: *"Lịch rảnh đang được khóa theo gói tập Huấn luyện viên"*.
  - Badge thông tin: Còn X/Y buổi · Hạn đến DD/MM/YYYY.
  - Nội dung giải thích: *"Bạn đang trong thời hạn gói tập PT [Tên gói] cùng HLV [Tên HLV]. Lịch rảnh cố định được bảo lưu để tránh xung đột với lịch dạy của Huấn luyện viên và đảm bảo các buổi tập được book đúng slot. Bạn chỉ có thể cập nhật lại khi gói tập này hết hạn."*
- **Thẻ Banner Hướng Dẫn & Quy Tắc Khảo Sát:**
  - Tiêu đề: "Ghép Lịch Thông Minh Với Huấn Luyện Viên".
  - Mô tả lợi ích: Giúp hệ thống tính toán độ tương thích lịch tập (`BR-096`) và tối ưu hóa thời gian đặt lịch tập với PT.
  - Các mốc quy tắc: `BR-020` (Hỗ trợ full tuần với 8 slot chuẩn cố định 90 phút/ngày, tối đa 56 slot), `BR-021` (Không trùng ca tập PT) và `BR-110` (Khóa lịch khi gói PT còn hiệu lực).
- **Bộ Chuyển Đổi Thứ Trong Tuần:**
  - Danh sách nút chuyển ngày từ Thứ 2 đến Chủ nhật, có chỉ báo số lượng slot đã chọn trong từng ngày.
  - Nút tiện ích "Áp dụng cả tuần" và "Bỏ chọn ngày này" cùng dòng (Tự động chuyển sang `disabled` và `cursor-not-allowed` khi đang bị khóa theo `BR-110`).
- **Khu Vực Ma Trận 8 Khung Giờ Cố Định (Chia Theo 3 Buổi):**
  - **Buổi Sáng (05:00 - 10:30):** Slot 1 (05:00 - 06:30), Slot 2 (07:00 - 08:30), Slot 3 (09:00 - 10:30) [Lưới 3 cột đồng nhất].
  - **Trưa & Chiều (11:00 - 16:30):** Slot 4 (11:00 - 12:30), Slot 5 (13:00 - 14:30), Slot 6 (15:00 - 16:30) [Lưới 3 cột đồng nhất].
  - **Buổi Tối (17:00 - 20:30):** Slot 7 (17:00 - 18:30), Slot 8 (19:00 - 20:30) [Kích thước ô cân đối đồng bộ 3 cột].
  - Mỗi ô slot hiển thị tên slot, khung giờ, thời lượng 90 phút. Khi bị khóa theo `BR-110`:
    + Ô đã chọn: Hiển thị icon ổ khóa `LockKeyhole`, nhãn **"Cố định theo gói PT"**, `disabled={true}`.
    + Ô chưa chọn: Mờ đi (`opacity-50`), nhãn **"Đã khóa"**, con trỏ `cursor-not-allowed`.
- **Chế Độ Xem Toàn Tuần (Week Matrix Table):**
  - Bảng ma trận 8 slot × 7 ngày. Khi bị khóa theo `BR-110`, tất cả các nút ô trong bảng được gắn `disabled = true` kèm icon ổ khóa cho các slot đã chọn.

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

- **Khóa cố định theo gói PT (BR-110):** Kiểm tra trạng thái gói PT của hội viên. Nếu `status = ACTIVE`, `remaining_sessions > 0`, `end_date >= today` và hội viên đã có lịch rảnh trước đó -> Ném ngoại lệ `400 Bad Request` từ chối cập nhật.
- `slots`: Phải là mảng có tối đa 56 phần tử (`@IsArray()`, `@ArrayMaxSize(56)` - Tuân thủ BR-020).
- `slots[].dayOfWeek`: Số nguyên trong khoảng từ 2 đến 8 (`@IsInt()`, `@Min(2)`, `@Max(8)`).
- `slots[].startTime`: Chuỗi định dạng giờ 24h hợp lệ (`@Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)`).
- `slots[].endTime`: Chuỗi định dạng giờ 24h hợp lệ (`@Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)`).
- `slots[].note`: Chuỗi ký tự không vượt quá 255 ký tự (`@MaxLength(255)`).
- `startTime < endTime`: Thời gian bắt đầu bắt buộc phải trước thời gian kết thúc ít nhất 30 phút.
- Không trùng lặp: Các khung giờ trong cùng ngày không được giao thoa thời gian với nhau.
- Ràng buộc BR-021: Khung giờ rảnh không được trùng với các ca tập PT trong tương lai đã có trạng thái `SCHEDULED` hoặc `RESCHEDULED`.
- Xác thực phiên làm việc (BR-076): Bắt buộc truyền mã JWT Bearer hợp lệ của tài khoản có vai trò Hội viên (`Role.CUSTOMER`). Nếu tài khoản bị vô hiệu hóa, token lập tức bị thu hồi và phiên làm việc bị chấm dứt.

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
| `maxAllowedSlots` | Giới hạn tối đa khung giờ được phép thiết lập (56 khung giờ) |
| `canEdit` | Quyền chỉnh sửa lịch rảnh (`false` nếu đang bị khóa theo gói PT theo BR-110) |
| `lockReason` | Thông điệp giải thích lý do bị khóa chỉnh sửa (nếu `canEdit = false`) |
| `activePackage` | Thông tin gói PT đang hoạt động (`cpkgId`, `packageName`, `trainerName`, `remainingSessions`, `totalSessions`, `startDate`, `endDate`) |

---

## Business Rules

**Applicable Business Rules:** BR-020, BR-021, BR-076, BR-096, BR-110

- **BR-020 (Member Availability):** Hội viên được cài đặt khung giờ rảnh theo 8 slot cố định của phòng gym để hệ thống tự động gợi ý lịch tập phù hợp với PT.
- **BR-021 (Member Availability):** Khung giờ rảnh thiết lập không được trùng lặp với các ca tập PT đã xác nhận trước đó hoặc các khung giờ trong quá khứ.
- **BR-076 (Account Deactivation):** Khi một tài khoản bị vô hiệu hóa, toàn bộ phiên đăng nhập (JWT token) sẽ bị thu hồi và đăng xuất khỏi mọi thiết bị ngay lập tức.
- **BR-096 (Schedule Compatibility):** Tự động so sánh Member Availability của khách với Trainer Schedule. Nếu số ca trùng khớp < 2 ca/tuần, hiển thị màn hình cảnh báo mức độ tương thích lịch thấp.
- **BR-110 (PT Active Package Availability Lock Policy):** Khi hội viên đang sở hữu gói tập Huấn luyện viên cá nhân (PT) còn hiệu lực (`status = ACTIVE`, còn số buổi `remaining_sessions > 0` và chưa quá hạn `end_date >= ngày hiện tại`) và đã có lịch rảnh thiết lập trước đó, hệ thống tự động khóa cố định toàn bộ lịch rảnh, tuyệt đối cấm chỉnh sửa, thêm hoặc xóa khung giờ rảnh nhằm tránh xung đột với lịch dạy của Huấn luyện viên và bảo đảm tính sẵn sàng của các ngày book slot. Lịch rảnh chỉ được tự động mở khóa trở lại khi gói PT hết hạn sử dụng (`end_date < ngày hiện tại`) hoặc học viên đã hoàn thành toàn bộ số buổi tập (`remaining_sessions = 0`).
