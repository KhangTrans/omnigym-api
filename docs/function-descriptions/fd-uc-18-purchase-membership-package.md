# 3.18 Function: Purchase Membership Package (UC-18)

## 3.18.1 Function Description

- **Interface:** Web Customer Portal - Package Detail & Payment Gateway (`/goi-tap/[id]`, `/payment/success`, `/payment/cancel`)
- **Data Processing Overview:**
  - Khách hàng đã đăng nhập truy cập vào trang chi tiết gói thẻ hội viên `/goi-tap/[id]`.
  - Khách hàng xem quyền lợi, giá niêm yết, thời hạn của gói tập và bấm nút *"Đăng ký mua gói ngay"*, sau đó chọn *"Tiến hành thanh toán"*.
  - Giao diện Client Component (`PackageDetailPage`) gửi yêu cầu `POST /api/payments/checkout-membership` kèm `packageId` và Bearer Token qua Next.js Route Handler Proxy chuyển tiếp tới Backend NestJS API (`PaymentController.checkoutMembership`).
  - Phía Backend:
    - Xác thực định danh khách hàng qua `JwtAuthGuard` và lấy `userId` (`Account.id` / `Customer.id`).
    - Kiểm tra gói tập trong cơ sở dữ liệu: Phải tồn tại, thuộc loại `MEMBERSHIP`, và đang mở bán (`isActive = true`).
    - Sinh mã đơn hàng số nguyên duy nhất (`orderCode`) dùng cho cổng thanh toán PayOS.
    - Tạo bản ghi `customer_packages` với trạng thái `PENDING`, `start_date = CURRENT_DATE`, `end_date = CURRENT_DATE + durationDays`, `actual_price = package.price`, `total_sessions = 0`, `remaining_sessions = 0`.
    - Tạo bản ghi `payment_transactions` với trạng thái `PENDING`, `amount = package.price`, `payment_method = PAYOS`, `invoice_code = INV-{orderCode}`.
    - Gọi API PayOS SDK (`payOS.createPaymentLink`) truyền `orderCode`, `amount`, `description`, `returnUrl`, `cancelUrl`.
    - Nhận link thanh toán VietQR (`checkoutUrl`) từ PayOS, cập nhật `transaction_ref` vào `payment_transactions`.
    - Trả về mã HTTP `201 Created` kèm `checkoutUrl` và thông tin giao dịch.
  - Phía Frontend:
    - Tiếp nhận `checkoutUrl` và điều hướng khách hàng sang cổng thanh toán PayOS.
    - Khách hàng quét mã VietQR bằng app ngân hàng để chuyển khoản thanh toán.
  - Xử lý hoàn tất giao dịch (Webhook & Status Verification):
    - Cổng PayOS gửi tín hiệu Webhook `POST /api/payments/webhook` kèm chữ ký bảo mật `signature`.
    - Backend xác thực tính toàn vẹn bằng hàm `payOS.verifyPaymentWebhookData()` với `PAYOS_CHECKSUM_KEY`.
    - Sau khi xác thực thành công, Backend cập nhật `payment_transactions` thành `PAID`, kích hoạt `customer_packages` thành `ACTIVE`, cập nhật ngày bắt đầu (`start_date`) và ngày hết hạn (`end_date`).
    - PayOS chuyển hướng khách hàng về trang kết quả `/payment/success?orderCode=...`.
    - Trang kết quả hiển thị thông tin chúc mừng, mã đơn hàng, tên gói và thời hạn thẻ tập vừa kích hoạt.

---

## 3.18.2 Screen Layout

- **Màn hình Chi tiết gói & Modal Xác nhận (`/goi-tap/[id]`):**
  - Khung Sticky Panel hiển thị tổng thanh toán niêm yết (VNĐ), cam kết kích hoạt tự động, biểu tượng cổng PayOS/VietQR.
  - Nút *"Đăng ký mua gói ngay"* mở Modal xác nhận đơn hàng tóm tắt thông tin gói tập và nút *"Tiến hành thanh toán"*.
- **Cổng thanh toán PayOS (Hosted Gateway):**
  - Hiển thị mã QR ngân hàng chuẩn VietQR động, số tiền chính xác, nội dung chuyển khoản tự động, và đồng hồ đếm ngược.
- **Màn hình Thanh toán thành công (`/payment/success`):**
  - Biểu tượng tích xanh thành công kèm hiệu ứng chúc mừng.
  - Thẻ tóm tắt đơn hàng: Mã hóa đơn, Tên gói thẻ hội viên, Số tiền đã thanh toán, Thời hạn hiệu lực từ ngày đến ngày.
  - Các nút hành động: *"Vào trang quản lý thẻ / Dashboard"* và *"Khám phá lịch tập"*.
- **Màn hình Thanh toán bị hủy / Thất bại (`/payment/cancel`):**
  - Biểu tượng cảnh báo, giải thích đơn hàng chưa được thanh toán hoặc đã bị hủy.
  - Nút *"Thử lại"* (quay lại trang gói tập) và nút *"Liên hệ hotline hỗ trợ"*.

---

## 3.18.3 Function Details

### Input Data (API Checkout: `POST /api/payments/checkout-membership`)

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `packageId` | `String (UUID)` | Mã định danh duy nhất của gói thẻ hội viên muốn mua |

### Validation Rules
- `packageId`: Bắt buộc, chuỗi chuẩn UUID, tồn tại trong bảng `packages`, có `type = 'MEMBERSHIP'` và `isActive = true`.
- Khách hàng phải có phiên đăng nhập hợp lệ với vai trò `CUSTOMER`.

### Output Data (API Checkout: `POST /api/payments/checkout-membership`)

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | `Number` | Mã trạng thái HTTP (`201`) |
| `message` | `String` | Thông điệp kết quả tạo đơn hàng |
| `data` | `Object` | Thông tin thanh toán |
| `data.checkoutUrl` | `String` | Đường dẫn chuyển hướng tới cổng thanh toán VietQR PayOS |
| `data.orderCode` | `Number` | Mã số đơn hàng duy nhất |
| `data.transactionId` | `String (UUID)` | Mã định danh bản ghi giao dịch trong cơ sở dữ liệu |
| `data.amount` | `Number` | Số tiền thanh toán (VNĐ) |
| `data.packageName` | `String` | Tên gói thẻ hội viên đã chọn |
