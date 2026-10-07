**ID and Name:**  
UC-23 Staff QR Check-in Verification (Điểm Danh Hội Viên Tại Quầy)

**Created By:**  
Duy Khang / OmniGym Team

**Date Created:**  
2026-10-07

**Primary Actor:**  
Staff / Receptionist (Nhân viên lễ tân)

**Secondary Actors:**  
Customer (Hội viên), Cổng Turnstile tự động (Hardware Barrier)

**Description:**  
Khách hàng thực hiện xác nhận lượt vào tập thông qua việc quét mã QR tại quầy tiếp tân hoặc cổng tự động. Nhân viên lễ tân sử dụng camera hoặc máy đọc mã vạch để nhận diện mã thẻ của khách hàng. Hệ thống tự động đối soát điều kiện gói tập (còn hiệu lực hay không) và kiểm soát tần suất vào cổng (mỗi tài khoản chỉ được check-in 1 lần mỗi ngày), tự động ghi nhận lượt check-in thành công vào nhật ký CSDL và mở cổng turnstile.

**Trigger:**  
Nhân viên lễ tân quét mã QR của hội viên qua camera hoặc quét mã vạch bằng máy quét barcode tại màn hình Cổng Soát Vé (`/admin/check-in`).

**Preconditions:**  
1. Nhân viên lễ tân đã đăng nhập vào hệ thống quản lý với vai trò `STAFF`, `MANAGER` hoặc `ADMIN`.
2. Hệ thống camera quét hoặc máy đọc mã vạch kết nối ổn định.

**Postconditions:**  
1. Một bản ghi nhật ký điểm danh mới được lưu vào bảng `check_in_logs` với trạng thái `SUCCESS`, liên kết `customerId` và `staffId`.
2. Cổng turnstile nhận lệnh mở và giao diện phát âm thanh chuông chúc mừng.
3. Bảng danh sách lượt check-in hôm nay được làm mới tự động.
4. Màn hình tự động đếm ngược 6 giây và thiết lập lại trạng thái sẵn sàng đón khách tiếp theo.

**Normal Flow:**  
1. Nhân viên lễ tân mở giao diện Cổng Soát Vé & Điểm Danh Hội Viên (`/admin/check-in`).
2. Khách hàng xuất trình mã QR trên điện thoại trước camera hoặc đưa thẻ hội viên.
3. Thiết bị quét giải mã chuỗi ký tự và gửi yêu cầu `POST /api/check-in/verify` kèm dữ liệu `{ qrPayload: "CUS-..." }` và Bearer Token của nhân viên.
4. Hệ thống kiểm tra khóa chống quét đúp (`activeProcessingLocks`).
5. Hệ thống truy vấn CSDL tìm kiếm hội viên theo mã thẻ `customerCode` hoặc ID UUID hoặc số điện thoại.
6. Hệ thống kiểm tra trạng thái tài khoản hội viên (`Account.status = 'ACTIVE'`).
7. Hệ thống kiểm tra điều kiện gói tập: Hội viên có gói tập `MEMBERSHIP` hoặc `PT` đang `ACTIVE` và ngày kết thúc `end_date >= now()`.
8. Hệ thống kiểm tra lịch sử check-in trong ngày hôm nay: Không có bản ghi `check_in_logs` thành công nào từ `00:00:00` đến thời điểm hiện tại của hội viên này.
9. Hệ thống tạo bản ghi mới trong bảng `check_in_logs` với `customerId`, `staffId`, `method = 'QR'`, `status = 'SUCCESS'`, `checkInTime = new Date()`.
10. Hệ thống trả về kết quả HTTP `200 OK` kèm thông tin hội viên, gói tập, và chỉ số `todayCheckInCount = 1`.
11. Giao diện lễ tân hiển thị HUD Thành Công Xanh Ngọc: Banner "HỢP LỆ - CỔNG TURNSTILE ĐÃ MỞ", avatar, tên hội viên, gói dịch vụ, hạn sử dụng, chỉ số `Lượt check-in trong ngày: 1/1 (Đã hoàn tất)`, và phát âm thanh chuông "checkin-success".
12. Hệ thống tự động cập nhật danh sách nhật ký các lượt vào hôm nay.

**Alternative Flows:**  
- **AF-1. Nhập mã thủ công qua bàn phím:** Tại Bước 3, trong trường hợp màn hình điện thoại của khách hàng bị mờ hoặc camera không nhận diện được, nhân viên lễ tân có thể nhập trực tiếp mã số hội viên hoặc số điện thoại vào ô nhập liệu nhanh và nhấn Enter. Quy trình đối soát tiếp tục từ Bước 4.

**Exceptions:**  
- **EX-01. Không tìm thấy thông tin hội viên (Step 5):** Mã QR hoặc SĐT không khớp với bất kỳ hội viên nào trong hệ thống. Hệ thống trả về HTTP `404 Not Found`, giao diện hiển thị thông báo lỗi màu đỏ, phát âm thanh cảnh báo, cổng turnstile KHÔNG mở.
- **EX-02. Tài khoản hội viên bị tạm khóa (Step 6):** Tài khoản ở trạng thái `BLOCKED` hoặc `LOCKED`. Hệ thống trả về HTTP `403 Forbidden`, từ chối check-in.
- **EX-03. Hội viên chưa có gói tập hoặc gói tập đã hết hạn (Step 7):** Hội viên chưa thanh toán (`PENDING`) hoặc gói đã hết hạn (`EXPIRED`). Hệ thống trả về HTTP `400 Bad Request` nêu rõ lý do gói tập không hợp lệ, cổng turnstile KHÔNG mở.
- **EX-04. Vi phạm quy định check-in 1 lần/ngày (Step 8):** Hội viên đã điểm danh vào phòng tập trong ngày hôm nay. Hệ thống trả về HTTP `400 Bad Request` với thông điệp: *"Hội viên đã điểm danh vào phòng tập hôm nay lúc [HH:mm]. Mỗi tài khoản chỉ được phép check-in 1 lần mỗi ngày."* Giao diện hiển thị Thẻ Từ Chối màu đỏ, cổng turnstile KHÔNG mở.

**Priority:**  
Critical

**Frequency of Use:**  
Liên tục trong giờ mở cửa phòng tập.

**Business Rules:**  
- **BR-031 (Static Member Identifier):** Xác thực mã hội viên cố định, không yêu cầu đổi mã động mỗi 45 giây.
- **BR-032 (Package Validation):** Chấp nhận cả gói Thành viên `MEMBERSHIP` và gói Huấn luyện viên cá nhân `PT` còn hiệu lực.
- **BR-033 (One Check-in Per Day):** Mỗi tài khoản hội viên chỉ được check-in 1 lần mỗi ngày. Cổng từ chối mọi lần quét thứ 2 trong cùng ngày.
