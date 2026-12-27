# 3.19 Function: Book Personal Trainer Package (UC-19)

## 3.19.1 Function Description

- **Interface:** Web Customer Portal - Trainer Profile & PT Package Catalog (`/huan-luyen-vien/[id]`, `/goi-tap`, `SelectTrainerModal`, `/payment/success`, `/payment/cancel`)
- **Data Processing Overview:**
  - Khách hàng đã đăng nhập có thể tiếp cận đăng ký mua gói tập PT kèm 1:1 qua 2 luồng tương tác linh hoạt:
    - **Luồng 1 (Xem Huấn luyện viên trước):** Truy cập `/huan-luyen-vien/[id]`, hệ thống tự động lọc danh sách gói PT mở bán theo đúng cấp bậc chuyên môn (`trainerTier`: Junior, Senior, Master) của HLV đó.
    - **Luồng 2 (Xem danh mục gói PT trước):** Truy cập `/goi-tap`, chọn gói PT mong muốn, hệ thống mở popup `SelectTrainerModal` tự động lọc danh sách Huấn luyện viên đủ điều kiện thuộc đúng cấp bậc của gói tập.
  - Phân định 3 cấp bậc Huấn luyện viên (Junior, Senior, Master):
    - Gói tập PT chuẩn hóa chỉ gắn liền với 3 cấp bậc HLV: `JUNIOR`, `SENIOR`, `MASTER` (loại bỏ hoàn toàn cấp bậc chung `ALL`).
    - Hạn mức học viên active tối đa theo cấp bậc (BR-097 & BR-098):
      - **Junior Coach:** Tối đa 10 học viên active.
      - **Senior Coach:** Tối đa 14 học viên active.
      - **Master Coach:** Tối đa 18 học viên active.
    - Khi HLV đạt giới hạn tối đa, hệ thống hiển thị huy hiệu "Đã kín lịch" và vô hiệu hóa nút chọn đăng ký với HLV đó.
  - Đối chiếu độ tương thích lịch rảnh (UC-14.2 & BR-096):
    - Trước khi thanh toán, hệ thống tự động lấy lịch rảnh định kỳ hàng tuần đã lưu của khách hàng (`customer_availabilities` qua `GET /api/customer-availabilities/my-availability` - tối đa 3 slot/tuần theo BR-020).
    - Lấy lịch công khai 14 ngày của HLV qua `GET /api/trainers/:id/schedule` (`getTrainerPublicSchedule`): trả về danh sách ca bận `busySessions` (`SCHEDULED`/`RESCHEDULED`), các khung giờ có cạnh tranh `contestedSlots` và công suất học viên (`activeClientsCount`/`maxClients`/`isFullyBooked`). **Giới hạn hiện tại:** API này chưa truy vấn bảng `trainer_day_offs` (trường `dayOffs` trả về mảng rỗng `[]`), chưa kiểm tra quy tắc đặt trước 12 tiếng hay lịch cá nhân của học viên; việc chặn ngày nghỉ HLV chỉ được thực thi khi xếp lịch/đổi lịch thực tế (`scheduleSingleSession`, reschedule).
    - Thuật toán so sánh khung giờ rảnh hàng tuần của khách với lịch của HLV. Nếu số ca trùng khớp khả dụng < 2 ca/tuần, hệ thống bật Modal cảnh báo *"Mức độ tương thích lịch thấp"* để khách hàng cân nhắc hoặc cập nhật lại lịch rảnh trước khi thanh toán.
  - Khởi tạo đơn hàng thanh toán PayOS VietQR:
    - Khi khách hàng xác nhận tiếp tục, Frontend gửi `POST /api/payments/checkout-membership` kèm `packageId`, `trainerId`, `paymentMethod: 'PAYOS'`.
    - Phía Backend:
      - Xác thực danh tính khách hàng (`JwtAuthGuard`, role `CUSTOMER`).
      - Xác thực gói tập: `type == PT`, `isActive == true`, và kiểm tra tương thích cấp bậc giữa gói và HLV (`package.trainerTier == trainer.trainerTier`).
      - Kiểm tra công suất học viên active của HLV: không vượt quá 10/14/18 học viên tương ứng theo cấp bậc.
      - Sinh mã đơn hàng số nguyên duy nhất (`orderCode`).
      - Tạo bản ghi `customer_packages` (trạng thái `PENDING`) và bản ghi `payment_transactions` (trạng thái `PENDING`, `invoice_code = INV-{orderCode}`).
      - Gọi API PayOS SDK (`payOS.paymentRequests.create`) tạo link thanh toán VietQR động (`checkoutUrl`).
      - Trả về mã HTTP `201 Created` kèm `checkoutUrl` để điều hướng khách hàng.
  - Xử lý hoàn tất giao dịch (Webhook PayOS & Kích hoạt gói):
    - Cổng PayOS gửi tín hiệu Webhook `POST /api/payments/webhook` kèm chữ ký bảo mật.
    - Backend xác thực chữ ký bằng `payOS.webhooks.verify()`.
    - Khi giao dịch thành công (`code == '00'`), Backend cập nhật `payment_transactions` sang `PAID` và kích hoạt `customer_packages` sang `ACTIVE`.
    - Xử lý quyền ra vào phòng gym và cộng dồn thời hạn (BR-101 & BR-102):
      - Gói PT cấp toàn quyền ra vào phòng tập (`startDate = now`).
      - Nếu khách hàng đang sở hữu thẻ hội viên (`MEMBERSHIP`) còn hạn (`status = ACTIVE`, `end_date > now`), hệ thống tự động cộng dồn thời hạn gói PT vào sau ngày hết hạn của thẻ cũ (`endDate = activeMembership.end_date + durationDays`).
    - PayOS chuyển hướng khách hàng về `/payment/success?orderCode=...`, hiển thị thông tin chúc mừng, tên HLV phụ trách, số buổi tập kèm 1:1 và quyền lợi điểm danh vào phòng tập.

---

## 3.19.2 Screen Layout

*Figure 19.1: Giao diện Hồ sơ Huấn luyện viên (`/huan-luyen-vien/[id]`)*

- **Khung thông tin Huấn luyện viên:** Ảnh đại diện, họ tên, huy hiệu cấp bậc chuyên môn (`Junior Coach` / `Senior Coach` / `Master Coach`), thanh tiến độ công suất học viên (`activeClients / maxClients`), đánh giá sao trung bình, số năm kinh nghiệm và chứng chỉ quốc tế đã duyệt.
- **Danh mục gói PT của HLV:** Danh sách các gói tập PT được lọc theo đúng tier của HLV, hiển thị số buổi tập kèm 1:1, thời hạn sử dụng, đơn giá niêm yết và ghi chú quyền lợi vào phòng tập.
- **Nút "Mua gói PT này":** Kích hoạt kiểm tra lịch rảnh UC-14.2 và mở modal tương ứng; bị vô hiệu hóa nếu HLV đã kín lịch.

*Figure 19.2: Modal Cảnh báo Độ Tương Thích Lịch Thấp (BR-096)*

- **Biểu tượng cảnh báo:** Hiển thị mức độ tương thích lịch thấp kèm số ca trùng khớp khả dụng trong tuần (`matchingSlotsCount < 2`).
- **Chi tiết lịch rảnh của khách hàng:** Danh sách các slot rảnh hàng tuần đã lưu từ UC-14.2 (thứ trong tuần, giờ bắt đầu, giờ kết thúc).
- **Nút "Cập nhật lịch rảnh":** Mở trang cài đặt khung giờ rảnh cá nhân tại `/profile?tab=availability`.
- **Nút "Vẫn tiếp tục mua":** Bỏ qua cảnh báo và chuyển sang Modal Xác nhận đơn hàng.

*Figure 19.3: Modal Xác Nhận Đơn Hàng PT & Checkout PayOS*

- **Tóm tắt đơn hàng:** Huấn luyện viên phụ trách, Gói tập đăng ký, Số buổi kèm riêng 1:1, Thời hạn sử dụng, Cam kết toàn quyền vào phòng gym và chính sách cộng dồn hạn thẻ.
- **Tổng thanh toán:** Hiển thị số tiền VNĐ định dạng chuẩn.
- **Nút "Thanh Toán VietQR Qua PayOS":** Nút bấm chính khởi tạo đơn và chuyển hướng tới cổng thanh toán VietQR.
- **Nút "Đổi gói khác / Hủy bỏ":** Đóng modal.

*Figure 19.4: Màn hình Thanh Toán Thành Công (`/payment/success`)*

- **Thông báo thành công:** Biểu tượng tích xanh kèm mã hóa đơn (`INV-...`).
- **Thông tin gói dịch vụ:** Tên gói PT, Huấn luyện viên phụ trách, Tổng số buổi tập kèm 1:1 được cấp, Ngày bắt đầu và Ngày hết hạn (đã tính cộng dồn nếu có thẻ hội viên cũ).
- **Cam kết quyền lợi:** Thông báo sẵn sàng xuất trình mã QR điểm danh vào phòng tập.
- **Nút hành động:** "Vào Dashboard" và "Quản lý thẻ tập".

---

## 3.19.3 Function Details

### Input Data (API Checkout: `POST /api/payments/checkout-membership`)

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `packageId` | `String (UUID)` | Có | Mã định danh duy nhất của gói tập PT muốn mua |
| `trainerId` | `String (UUID)` | Có | Mã định danh duy nhất của Huấn luyện viên được chỉ định cho gói PT |
| `paymentMethod` | `String` | Không | Phương thức thanh toán (mặc định `'PAYOS'`) |
| `returnUrl` | `String` | Không | URL chuyển hướng khi thanh toán thành công |
| `cancelUrl` | `String` | Không | URL chuyển hướng khi hủy thanh toán |

### Validation Rules

- `packageId`: Bắt buộc, chuỗi chuẩn UUID, tồn tại trong bảng `packages`, có `type = 'PT'` và `isActive = true`.
- `trainerId`: Bắt buộc khi mua gói PT, chuỗi chuẩn UUID, tồn tại trong bảng `trainers`, có `approval_status = 'APPROVED'` và tài khoản `ACTIVE`.
- Tính tương thích cấp bậc: Cấp bậc của HLV (`trainer.trainerTier`) phải khớp với cấp bậc yêu cầu của gói tập (`package.trainerTier`).
- Hạn mức học viên active (BR-097, BR-098): Số lượng học viên active hiện tại của HLV không được vượt quá hạn mức tối đa theo cấp bậc:
  - Cấp `JUNIOR`: Tối đa 10 học viên active.
  - Cấp `SENIOR`: Tối đa 14 học viên active.
  - Cấp `MASTER`: Tối đa 18 học viên active.
- Khách hàng phải có phiên đăng nhập hợp lệ với vai trò `CUSTOMER`.

### Output Data (API Checkout: `POST /api/payments/checkout-membership`)

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | `Number` | Mã trạng thái HTTP (`201`) |
| `message` | `String` | Thông điệp kết quả tạo đơn hàng |
| `data` | `Object` | Thông tin thanh toán |
| `data.checkoutUrl` | `String` | Đường dẫn chuyển hướng tới cổng thanh toán VietQR PayOS |
| `data.orderCode` | `Number` | Mã số đơn hàng số nguyên duy nhất |
| `data.transactionId` | `String (UUID)` | Mã định danh bản ghi giao dịch trong cơ sở dữ liệu |
| `data.amount` | `Number` | Số tiền thanh toán (VNĐ) |
| `data.packageName` | `String` | Tên gói PT đã chọn |
| `data.packageType` | `String` | Loại gói dịch vụ (`PT`) |
| `data.totalSessions` | `Number` | Tổng số buổi tập được cấp của gói PT |
