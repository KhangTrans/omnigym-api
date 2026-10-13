# 3.21 Function: View Check-in QR Code (UC-21)

## 3.21.1 Function Description

- **Interface:** Mobile Web / Client Portal Interface (Customer QR Card / Modal).
- **Data Processing Overview:**
  - Nhận yêu cầu hiển thị thẻ hội viên từ Hội viên (`Customer`) khi bấm vào chức năng "Thẻ Hội Viên" hoặc truy cập màn hình Dashboard.
  - Tiếp nhận và giải mã JWT Access Token từ HTTP Authorization Header để trích xuất `customerId`.
  - Kiểm tra trạng thái tài khoản hội viên trong bảng `accounts`: tài khoản phải ở trạng thái `ACTIVE` (nếu `BLOCKED` thì ném lỗi 403 Forbidden).
  - Đối soát điều kiện gói tập trong bảng `customer_packages` và `packages`:
    - Tìm gói tập đang kích hoạt (`status = 'ACTIVE'`) và còn thời hạn (`end_date >= CURRENT_TIMESTAMP()`).
    - Hỗ trợ linh hoạt cả gói Thành viên (`MEMBERSHIP`) lẫn gói Huấn luyện viên cá nhân (`PT`).
    - Tính toán số ngày hiệu lực còn lại (`remainingDays`) và định dạng chuỗi ngày kết thúc.
  - Kiểm tra lịch sử điểm danh trong ngày hôm nay theo quy tắc 1 lần/ngày (BR-033):
    - Truy vấn bảng `check_in_logs` với điều kiện `customerId`, `status = 'SUCCESS'`, và `checkInTime >= startOfDay (00:00:00)`.
    - Nếu đã có lượt check-in hôm nay: Trả về `canCheckIn = false`, `todayCheckedIn = true` kèm thông điệp thông báo thời gian đã check-in.
    - Nếu chưa check-in hôm nay: Trả về `canCheckIn = true`, `todayCheckedIn = false` kèm thông điệp sẵn sàng điểm danh.
  - Sinh ảnh mã QR cố định (chuẩn Base64 Data URL) chứa mã định danh hội viên (`customerCode`) theo quy định BR-031 thông qua thư viện `qrcode`.
  - Đóng gói dữ liệu thành `DynamicQrResponseDto` và trả về mã phản hồi HTTP `200 OK`.
  - Phía Client hiển thị thẻ hội viên, mã QR rõ nét, tên gói dịch vụ và huy hiệu trạng thái ngày.

---

## 3.21.2 Screen Layout

*Figure 3.21: Customer Check-in QR Card Interface Screen*

Giao diện thẻ hội viên điện tử hiển thị dạng Card trên Dashboard hoặc Modal nổi (Pop-up Modal):
- **Khung thẻ hội viên (Digital Membership Card):**
  - **Header Card:** Logo OmniGym, nhãn danh mục *"THẺ HỘI VIÊN OMNIGYM"*, trạng thái kết nối *"Turnstile Online"* và đồng hồ thời gian thực kỹ thuật số (`liveTime`).
  - **Khung mã QR (QR Code Frame):** Vùng hiển thị mã QR kích thước 320x320px nền trắng viền tối, mã hóa mã thẻ hội viên cố định ở mức sửa lỗi cao (Error Correction Level H).
  - **Mã định danh hội viên:** Dòng mã chữ in hoa nổi bật (ví dụ: `CUS-924169`) kèm chú thích *"Mã QR cố định theo gói thành viên"* và huy hiệu *"Thẻ Cố Định"*.
- **Khối trạng thái gói tập và lượt vào ngày:**
  - **Trường hợp chưa có gói tập:** Hộp cảnh báo màu hổ phách *"Chưa kích hoạt gói thành viên"* kèm liên kết *"Đăng ký gói tập ngay &rarr;"* dẫn sang màn hình `/goi-tap`.
  - **Trường hợp đã điểm danh hôm nay:** Hộp thông báo màu xanh dương *"✅ Đã điểm danh vào tập hôm nay (1/1 lượt)"* hiển thị rõ giờ đã check-in và nhắc nhở quy định mỗi tài khoản được vào 1 lần/ngày.
  - **Trường hợp sẵn sàng điểm danh:** Hộp thông báo màu xanh ngọc với chấm sáng nhấp nháy *"🟢 Sẵn sàng Check-in hôm nay"* hướng dẫn đưa mã trước máy quét tại quầy.
- **Hành động phụ (Footer Links):**
  - Hướng dẫn xuất trình mã tại cổng check-in hoặc quầy lễ tân.
  - Nút bấm *"Lịch sử check-in"* mở danh sách các lần vào phòng tập trước đây.

---

## 3.21.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `Authorization` (Header, Required) | `String` | Bearer Token chứa JWT Access Token hợp lệ của hội viên |

### Validation Rules

- **Xác thực phiên đăng nhập (Authentication):** Bắt buộc phải có Bearer Token. Nếu thiếu hoặc token không hợp lệ/hết hạn $\rightarrow$ trả về HTTP `401 Unauthorized`.
- **Trạng thái tài khoản (Account Status):** Tài khoản hội viên phải ở trạng thái `ACTIVE`. Nếu bị khóa $\rightarrow$ trả về HTTP `403 Forbidden`.
- **Mã QR cố định (BR-031):** Mã QR mang giá trị tĩnh là `customerCode` của hội viên, không thay đổi liên tục, không hết hạn sau 45s.
- **Giới hạn lượt check-in (BR-033):** Mỗi tài khoản hội viên chỉ được check-in 1 lần mỗi ngày. Hệ thống đối soát mốc thời gian `startOfDay` (00:00:00).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `qrPayload` | `String` | Chuỗi mã định danh hội viên dùng để quét (VD: `CUS-924169`) |
| `qrCodeDataUrl` | `String` | Ảnh mã QR dạng Data URL base64 (`data:image/png;base64,...`) |
| `isStatic` | `Boolean` | Cờ xác nhận mã QR cố định (`true`) |
| `customer.customerId` | `UUID` | ID của khách hàng |
| `customer.customerCode`| `String` | Mã số hội viên |
| `customer.fullName` | `String` | Họ tên đầy đủ của hội viên |
| `customer.avatarUrl` | `String` | Đường dẫn ảnh đại diện của hội viên |
| `activePackage.hasActivePackage` | `Boolean` | Cờ xác định hội viên có gói tập còn hiệu lực hay không |
| `activePackage.packageName` | `String` | Tên gói tập (Thành viên hoặc PT) đang sử dụng |
| `activePackage.tier` | `String` | Hạng thẻ hoặc loại gói (`MEMBERSHIP` / `PT`) |
| `activePackage.endDate` | `String` | Ngày hết hạn của gói tập (YYYY-MM-DD) |
| `activePackage.remainingDays` | `Integer` | Số ngày hiệu lực còn lại |
| `cooldown.canCheckIn` | `Boolean` | True nếu hội viên đủ điều kiện check-in hôm nay |
| `cooldown.todayCheckedIn` | `Boolean` | True nếu hội viên đã điểm danh trong ngày hôm nay |
| `cooldown.remainingSeconds` | `Integer` | `0` (không áp dụng countdown 5 phút) |
| `cooldown.message` | `String` | Thông báo trạng thái hướng dẫn cho hội viên |
