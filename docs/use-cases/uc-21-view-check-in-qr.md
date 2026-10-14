**ID and Name:**  
UC-21 View Check-in QR Code

**Created By:**  
Duy Khang / OmniGym Team

**Date Created:**  
2026-10-07

**Primary Actor:**  
Customer (Hội viên)

**Secondary Actors:**  
None

**Description:**  
Cho phép hội viên đã đăng nhập mở và xem thẻ hội viên điện tử chứa mã QR cố định (BR-031) trên ứng dụng Web/Mobile để xuất trình tại cổng turnstile tự động hoặc quầy lễ tân khi đến phòng tập. Hệ thống đồng thời hiển thị thông tin gói tập đang sử dụng và trạng thái lượt check-in hợp lệ trong ngày (áp dụng quy định 1 lượt vào mỗi ngày).

**Trigger:**  
Hội viên bấm vào nút "Thẻ Hội Viên" trên thanh điều hướng hoặc xem thẻ QR trực tiếp trên trang cá nhân / Dashboard.

**Preconditions:**  
1. Hội viên đã đăng nhập tài khoản thành công vào hệ thống OmniGym (role: `CUSTOMER`).
2. Tài khoản đang ở trạng thái hoạt động (`Account.status = 'ACTIVE'`).

**Postconditions:**  
1. Mã QR cố định định dạng Base64 Data URL chứa mã định danh hội viên (`customerCode`) được tạo và hiển thị.
2. Thông tin gói tập đang hoạt động (tên gói, hạng thẻ, hạn sử dụng, số ngày còn lại) được đối soát và hiển thị.
3. Trạng thái check-in trong ngày (đã điểm danh hay sẵn sàng điểm danh) được cập nhật theo thời gian thực.

**Normal Flow:**  
1. Hội viên mở ứng dụng và chọn chức năng xem thẻ điểm danh ("Thẻ Check-in").
2. Ứng dụng gửi yêu cầu xác thực `GET /api/check-in/dynamic-qr` kèm Bearer Access Token.
3. Hệ thống giải mã Token và xác định mã định danh hội viên (`customerId`).
4. Hệ thống kiểm tra thông tin tài khoản và đối soát các gói tập đang có hiệu lực (`status = 'ACTIVE'`, `end_date >= now()`) của hội viên (chấp nhận gói Thành viên `MEMBERSHIP` hoặc gói Huấn luyện viên cá nhân `PT`).
5. Hệ thống kiểm tra nhật ký check-in trong ngày hôm nay (`check_in_time >= 00:00:00`). Nếu chưa có lượt check-in nào trong ngày, hệ thống xác nhận `canCheckIn = true`, `todayCheckedIn = false`.
6. Hệ thống tạo mã QR cố định chứa `customerCode` (theo chuẩn BR-031).
7. Hệ thống trả về dữ liệu thẻ hội viên kèm gói tập và trạng thái check-in.
8. Giao diện hiển thị thẻ QR rõ nét, mã thẻ, thông tin gói và huy hiệu `🟢 Sẵn sàng Check-in hôm nay (1 lượt/ngày)`.

**Alternative Flows:**  
- **AF-1. Hội viên đã hoàn tất lượt check-in trong ngày:** Tại Bước 5, nếu hệ thống tìm thấy lượt check-in thành công trong ngày hôm nay, hệ thống trả về `canCheckIn = false`, `todayCheckedIn = true` kèm thông báo *"Hội viên đã điểm danh hôm nay lúc [HH:mm]. Mỗi tài khoản chỉ được phép check-in 1 lần mỗi ngày."* Giao diện hiển thị huy hiệu `✅ Đã điểm danh vào tập hôm nay (1/1 lượt)`.
- **AF-2. Hội viên chưa kích hoạt hoặc hết hạn gói tập:** Tại Bước 4, nếu hội viên không sở hữu gói tập `MEMBERSHIP` hoặc `PT` nào còn hiệu lực, hệ thống hiển thị cảnh báo `Chưa kích hoạt gói thành viên` và cung cấp nút liên kết chuyển hướng sang trang đăng ký gói tập (`/goi-tap`).

**Exceptions:**  
- **EX-01. Phiên đăng nhập hết hạn hoặc chưa đăng nhập (Step 2):** Hệ thống trả về HTTP `401 Unauthorized`. Giao diện hiển thị thông báo yêu cầu đăng nhập lại.
- **EX-02. Tài khoản hội viên bị tạm khóa (Step 4):** Trạng thái tài khoản `Account.status != 'ACTIVE'`. Hệ thống từ chối với HTTP `403 Forbidden`, thông báo tài khoản đang bị khóa hoặc ngưng sử dụng dịch vụ.

**Priority:**  
High

**Frequency of Use:**  
Rất thường xuyên (mỗi khi hội viên đến phòng tập).

**Business Rules:**  
- **BR-031 (Static QR Code):** Mã QR điểm danh là mã QR cố định đại diện cho mã định danh hội viên (`customerCode`) theo gói đã mua. Mã QR không tự động đổi mới hay hết hạn 45 giây để đảm bảo ổn định khi khách đến quầy.
- **BR-032 (Package Eligibility):** Khách hàng phải sở hữu gói tập thành viên (`MEMBERSHIP`) hoặc gói huấn luyện viên cá nhân (`PT`) đang ở trạng thái `ACTIVE` và còn hạn sử dụng mới đủ điều kiện vào phòng gym.
- **BR-033 (Daily Check-in Limit):** Mỗi tài khoản hội viên chỉ được phép điểm danh vào phòng tập 1 lần trong ngày (1 ngày 1 lần). Không áp dụng thời gian đếm ngược 5 phút.
