**ID and Name:**  
UC-20 View Purchased Packages & Transactions (Tra cứu danh sách gói dịch vụ đã mua và các giao dịch tài chính cá nhân)

**Created By:**  
Duy Khang / OmniGym Team

**Date Created:**  
2026-10-08

**Primary Actor:**  
Customer (Hội viên / Khách hàng)

**Secondary Actors:**  
None

**Description:**  
Cho phép khách hàng tra cứu danh sách các gói dịch vụ thể thao và giao dịch tài chính cá nhân đã phát sinh trên hệ thống OmniGym. Hệ thống hiển thị danh sách các gói thẻ hội viên (Membership), gói huấn luyện viên cá nhân (PT 1:1) đã mua kèm số buổi còn lại, hạn sử dụng, huấn luyện viên phụ trách, mã hóa đơn điện tử và trạng thái thanh toán. Cung cấp bộ lọc theo phân loại gói, lọc theo trạng thái và tìm kiếm nhanh.

**Trigger:**  
Khách hàng truy cập vào mục "Gói đã mua & Giao dịch" trên menu điều hướng bên, mục "Lịch sử mua gói & gia hạn" trên Thẻ hội viên (`/profile`), hoặc truy cập trực tiếp đường dẫn `/lich-su-giao-dich`.

**Preconditions:**  
1. Khách hàng đã đăng nhập tài khoản thành công vào hệ thống OmniGym (role: `CUSTOMER`).
2. Tài khoản đang ở trạng thái hoạt động (`Account.status = 'ACTIVE'`).

**Postconditions:**  
1. Hệ thống hiển thị đầy đủ danh sách các gói dịch vụ và giao dịch đã mua: tên gói, loại gói (Thẻ hội viên / Gói PT), số buổi còn lại / tổng số buổi, tiến độ hoàn thành, thời hạn hiệu lực (ngày bắt đầu - ngày kết thúc, số ngày còn lại), huấn luyện viên phụ trách, mã hóa đơn, số tiền và trạng thái thanh toán.
2. Hiển thị các chỉ số thống kê tổng quan: tổng chi tiêu dịch vụ, tổng số buổi PT còn lại, số gói đang kích hoạt, tổng số giao dịch.

**Normal Flow:**  
1. Khách hàng truy cập trang "Lịch Sử Giao Dịch & Gói Dịch Vụ" (`/lich-su-giao-dich`).
2. Giao diện gửi yêu cầu `GET /api/payments/my-purchased-packages` kèm Bearer Access Token.
3. Hệ thống xác thực danh tính khách hàng từ JWT Token (`userId`).
4. Hệ thống tự động kiểm tra và cập nhật trạng thái `EXPIRED` cho các gói tập đã quá hạn ngày kết thúc (`end_date < now`).
5. Hệ thống truy vấn bảng `customer_packages` kết hợp bảng `packages`, `trainers`, `payment_transactions` và `workout_sessions` của khách hàng.
6. Hệ thống tính toán các chỉ số nghiệp vụ:
   - Số buổi đã tập: `usedSessions = total_sessions - remaining_sessions`
   - Phần trăm tiến độ rèn luyện: `sessionProgressPercent`
   - Số ngày hiệu lực còn lại: `daysRemaining`
   - Cảnh báo gói sắp hết hạn: `isExpiringSoon` (còn $\le 7$ ngày)
7. Hệ thống tổng hợp các chỉ số KPI: tổng số giao dịch đã mua, số gói đang kích hoạt, tổng số buổi PT còn lại, tổng tiền đã thanh toán.
8. Hệ thống đóng gói dữ liệu và trả về mã HTTP `200 OK`.
9. Giao diện hiển thị bảng danh sách gói tập và giao dịch trực quan, tiến độ buổi tập, hạn dùng, mã hóa đơn và trạng thái thanh toán.

**Alternative Flows:**  
- **AF-1. Khách hàng lọc hoặc tìm kiếm dữ liệu:**  
  1. Khách hàng nhập từ khóa tìm kiếm (mã hóa đơn, tên gói, tên HLV) hoặc chọn lọc theo loại gói / trạng thái.
  2. Giao diện cập nhật danh sách hiển thị tức thì và đồng bộ truy vấn `GET /api/payments/my-purchased-packages` kèm query parameters.
  3. Hệ thống lọc và trả về danh sách kết quả phù hợp.
  4. Giao diện cập nhật danh sách hiển thị tương ứng.
- **AF-2. Khách hàng tiếp tục thanh toán đơn hàng PENDING:**  
  1. Khách hàng bấm nút "Thanh toán" tại đơn hàng chờ xử lý.
  2. Giao diện chuyển hướng đến trang thanh toán PayOS theo mã đơn hàng `orderCode`.

**Exceptions:**  
- **EX-01. Chưa đăng nhập hoặc Token hết hạn:** Hệ thống trả về HTTP `401 Unauthorized`. Giao diện chuyển hướng về trang đăng nhập.

**Priority:**  
High (Chức năng cốt lõi cho hội viên theo dõi dịch vụ và quyền lợi tài chính cá nhân)

**Frequency of Use:**  
Thường xuyên (mỗi khi hội viên kiểm tra số buổi tập còn lại, tra cứu hạn dùng thẻ, hoặc đối soát giao dịch thanh toán).

**Business Rules:**  
- **BR-020 (Purchased Packages Visibility):** Khách hàng có quyền tra cứu tất cả các gói dịch vụ (thẻ gym và PT 1:1) đã từng đăng ký kèm số buổi còn lại, ngày bắt đầu, ngày hết hạn và mã hóa đơn liên quan.
- **BR-021 (Automatic Expiry Enforcement):** Các gói tập đã quá ngày kết thúc (`end_date < now`) tự động được hệ thống đánh dấu trạng thái hết hạn (`EXPIRED`).
- **BR-022 (Data Privacy):** Khách hàng chỉ xem được lịch sử gói tập và giao dịch phát sinh từ chính tài khoản của mình.
