# 3.23 Function: Staff QR Check-in Verification (UC-23)

## 3.23.1 Function Description

- **Interface:** Web Management Interface (Receptionist Portal `/admin/check-in`).
- **Data Processing Overview:**
  - Nhận yêu cầu xác thực điểm danh từ Nhân viên lễ tân (`Staff`), Quản lý (`Manager`) hoặc Quản trị viên (`Admin`) khi quét mã QR hoặc nhập mã thẻ của khách hàng.
  - Chuẩn hóa mã quét đầu vào: làm sạch khoảng trắng, hỗ trợ giải mã tiền tố `OGQR:v1:` nếu có, hoặc nhận diện mã `CUS-...`, số điện thoại, ID UUID.
  - Sử dụng cơ chế khóa tạm thời (`activeProcessingLocks`) để ngăn chặn việc quét đúp đồng thời trong cùng một phần triệu giây gây xung đột dữ liệu.
  - Xác thực danh tính hội viên: truy vấn bảng `customers` và bảng `accounts`. Nếu không tìm thấy $\rightarrow$ trả về HTTP `404 Not Found` (EX-01). Nếu tài khoản bị khóa $\rightarrow$ trả về HTTP `403 Forbidden` (EX-02).
  - Đối soát điều kiện gói tập (BR-032):
    - Kiểm tra gói tập trong `customer_packages` có `status = 'ACTIVE'` và `end_date >= CURRENT_TIMESTAMP()`.
    - Chấp nhận cả gói Thành viên thông thường (`MEMBERSHIP`) lẫn gói Huấn luyện viên cá nhân (`PT`).
    - Nếu khách chỉ có gói ở trạng thái `PENDING` (chưa thanh toán) hoặc `EXPIRED` (hết hạn) $\rightarrow$ trả về HTTP `400 Bad Request` với lý do cụ thể, cổng turnstile không mở.
  - Kiểm soát tần suất ra vào phòng tập (BR-033 - 1 lần/ngày):
    - Truy vấn bảng `check_in_logs` với điều kiện `customerId`, `status = 'SUCCESS'`, và `checkInTime >= startOfDay`.
    - Nếu đã có bản ghi trong ngày: Từ chối với HTTP `400 Bad Request`, thông báo: *"Hội viên đã điểm danh vào phòng tập hôm nay lúc [HH:mm]. Mỗi tài khoản chỉ được phép check-in 1 lần mỗi ngày."*, cổng turnstile không mở.
  - Ghi nhận lượt check-in thành công:
    - Tạo bản ghi mới trong bảng `check_in_logs` với `customerId`, `staffId` (lấy từ tài khoản nhân viên đang thực hiện), `method = 'QR'`, `status = 'SUCCESS'`, `checkInTime = new Date()`.
    - Trả về mã HTTP `200 OK` kèm dữ liệu `CheckInResultDto` chứa thông tin hội viên, gói tập và chỉ số `todayCheckInCount = 1`.
  - Phía Client:
    - Phát âm thanh chuông "checkin-success" (nếu bật âm thanh).
    - Hiển thị HUD Thành Công Xanh Ngọc với thông báo "HỢP LỆ - CỔNG TURNSTILE ĐÃ MỞ", avatar, tên khách hàng, mã thẻ, số điện thoại, gói tập và hạn sử dụng.
    - Hiển thị chỉ số: `Lượt check-in trong ngày: 1/1 (Đã hoàn tất)`.
    - Tự động làm mới danh sách nhật ký các lượt vào hôm nay.
    - Tự động kích hoạt bộ đếm ngược 6 giây để xóa kết quả và đưa màn hình về trạng thái sẵn sàng đón lượt khách tiếp theo.

---

## 3.23.2 Screen Layout

*Figure 3.23: Reception Desk Check-in Turnstile Gate Management Screen*

Giao diện chia bố cục 2 cột chuyên nghiệp theo phong cách GymCore Dark Theme tại `/admin/check-in`:
- **Thanh tiêu đề & Thanh điều khiển (Top Banner):**
  - Huy hiệu *"CỔNG CHECK-IN LỄ TÂN"*, đèn tín hiệu trạng thái *"Turnstile Online"*.
  - Tiêu đề chính: *"Cổng Soát Vé & Điểm Danh Hội Viên"*.
  - Chú thích phụ: *"Hệ thống đối soát tự động điều kiện gói tập thành viên và giới hạn 1 lượt vào mỗi ngày."*
  - Nút bật/tắt âm thanh chuông thông báo (Sound On/Off).
  - Nút *"Làm mới lượt quét"* để xóa trắng màn hình và tập trung vào ô nhập liệu.
- **Hàng chỉ số KPI thống kê trong ngày:**
  - *Lượt vào hôm nay*: Tổng số lượt check-in thành công trong ngày.
  - *Hội viên duy nhất*: Số lượng khách hàng khác nhau đã đến phòng gym hôm nay.
  - *Chế độ kiểm soát*: Tự động đối soát.
  - *Thời gian đối soát*: Tức thì (< 0.1s).
- **Cột bên trái (Scanner & Input Control):**
  - **Khung quét Camera Webcam:** Tích hợp camera quét mã QR độ nhạy cao với đường quét laser hiệu ứng radar.
  - **Form nhập mã thủ công:** Ô nhập mã hội viên hoặc số điện thoại dành cho máy đọc mã vạch (Barcode Scanner) hoặc bàn phím lễ tân, kèm nút bấm *"Xác nhận Check-in"*.
- **Cột bên phải (HUD Kết Quả Đối Soát Trực Quan):**
  - **Trạng thái chờ ban đầu (Idle HUD):** Biểu tượng khiên bảo mật, tiêu đề "Sẵn sàng quét thẻ hội viên" kèm 3 tiêu chí: *Xác thực thẻ hội viên, Kiểm tra gói thành viên, Giới hạn 1 lượt vào mỗi ngày*.
  - **Trạng thái thành công (Success HUD):**
    - Viền sáng xanh ngọc neon, huy hiệu *"Hợp Lệ - Cổng Turnstile Đã Mở"*.
    - Thời gian ghi nhận điểm danh chính xác đến từng giây.
    - Khung hồ sơ hội viên: Ảnh đại diện lớn, họ tên, mã hội viên, số điện thoại.
    - Khung thông tin gói dịch vụ: Tên gói, loại gói (`MEMBERSHIP` / `PT`), hạn sử dụng và số ngày còn lại.
    - Hộp trạng thái ngày: `Lượt check-in trong ngày: 1/1 lượt (Đã hoàn tất)`.
    - Thanh đếm ngược tự động làm mới sau 6 giây.
  - **Trạng thái từ chối (Rejection HUD):**
    - Viền đỏ cảnh báo, huy hiệu *"Từ chối Check-in - CỔNG KHÔNG MỞ"*.
    - Thông báo lỗi chi tiết giải thích rõ nguyên nhân (chưa có gói, gói hết hạn, hoặc đã check-in hôm nay).
    - Hộp nhắc nhở các lý do từ chối thường gặp.
- **Bảng Nhật Ký Check-in Hôm Nay (Today Logs Table):**
  - Bảng hiển thị danh sách các hội viên vừa vào phòng tập trong ngày: Thời gian, Hội viên, Mã thẻ, Số điện thoại, Gói tập, Phương thức, Trạng thái (Hợp lệ), Nhân viên thực hiện.

---

## 3.23.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `qrPayload` (Body, Required) | `String` | Mã quét từ mã QR, chuỗi mã số hội viên (`CUS-...`), ID UUID hoặc số điện thoại |
| `Authorization` (Header, Required) | `String` | Bearer Token của nhân viên Lễ tân (`Staff`, `Manager`, `Admin`) |

### Validation Rules

- **Phân quyền người dùng (Role Authorization):** Người thực hiện quét phải có vai trò `STAFF`, `MANAGER` hoặc `ADMIN`.
- **Dữ liệu không được để trống:** `qrPayload` phải chứa chuỗi ký tự hợp lệ sau khi cắt khoảng trắng.
- **Tính hợp lệ của hội viên (EX-01):** Khách hàng phải tồn tại trong CSDL.
- **Trạng thái tài khoản (EX-02):** Tài khoản hội viên phải ở trạng thái `ACTIVE`.
- **Gói tập hợp lệ (BR-032):** Hội viên phải có ít nhất một gói tập `MEMBERSHIP` hoặc `PT` đang `ACTIVE` và `end_date >= now()`.
- **Quy định tần suất 1 lần/ngày (BR-033):** Không có bản ghi `check_in_logs` nào trong cùng ngày hôm nay (`checkInTime >= startOfDay`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `success` | `Boolean` | `true` khi điểm danh thành công |
| `message` | `String` | Thông điệp thông báo mở cổng tự động và chúc buổi tập tốt lành |
| `checkInId` | `UUID` | ID của bản ghi nhật ký check-in vừa tạo trong bảng `check_in_logs` |
| `checkInTime` | `String` | Thời điểm check-in (ISO 8601 string) |
| `customer.customerId` | `UUID` | ID của khách hàng |
| `customer.customerCode`| `String` | Mã số hội viên |
| `customer.fullName` | `String` | Họ tên đầy đủ của hội viên |
| `customer.avatarUrl` | `String` | Ảnh đại diện hội viên |
| `customer.phone` | `String` | Số điện thoại hội viên |
| `packageInfo.hasActivePackage` | `Boolean` | `true` |
| `packageInfo.packageName` | `String` | Tên gói tập của hội viên |
| `packageInfo.endDate` | `String` | Ngày hết hạn của gói tập (YYYY-MM-DD) |
| `packageInfo.remainingDays` | `Integer` | Số ngày hiệu lực còn lại |
| `packageInfo.tier` | `String` | Hạng thẻ hoặc loại gói (`MEMBERSHIP` / `PT`) |
| `todayCheckInCount` | `Integer` | `1` (Số lượt vào tập trong ngày hôm nay) |
