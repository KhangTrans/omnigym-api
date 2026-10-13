**ID and Name:**  
UC-22 View Check-in History

**Created By:**  
Duy Khang / OmniGym Team

**Date Created:**  
2026-10-07

**Primary Actor:**  
Customer (Hội viên / Khách hàng)

**Secondary Actors:**  
None

**Description:**  
Cho phép khách hàng tra cứu lịch sử các lần đến phòng tập rèn luyện thể chất. Hệ thống kết xuất danh sách chi tiết gồm ngày giờ điểm danh vào/ra, cổng check-in và trạng thái ghi nhận hợp lệ, kèm các chỉ số thống kê rèn luyện (tổng số buổi tập, số buổi trong tháng/tuần, chuỗi ngày rèn luyện) và các tiện ích lọc theo khoảng ngày, phương thức quét, trạng thái và phân trang.

**Trigger:**  
Khách hàng bấm vào mục "Lịch sử check-in" trên thẻ hội viên điện tử, trang cá nhân (`/profile?tab=check-in-history`) hoặc truy cập trang `/check-in-history`.

**Preconditions:**  
1. Khách hàng đã đăng nhập tài khoản thành công vào hệ thống OmniGym (role: `CUSTOMER`).
2. Tài khoản đang ở trạng thái hoạt động (`Account.status = 'ACTIVE'`).

**Postconditions:**  
1. Danh sách nhật ký điểm danh chi tiết kèm giờ vào, giờ ra, thời lượng rèn luyện, cổng check-in, phương thức quét và trạng thái được kết xuất và hiển thị rõ ràng.
2. Các chỉ số KPI tổng hợp về tần suất rèn luyện thể chất được tính toán và hiển thị cho hội viên.

**Normal Flow:**  
1. Khách hàng truy cập vào mục "Lịch sử điểm danh".
2. Khách hàng có thể tùy chọn khoảng thời gian (Từ ngày - Đến ngày), phương thức quét hoặc trạng thái hợp lệ để lọc kết quả.
3. Ứng dụng gửi yêu cầu `GET /api/check-in/history` kèm Bearer Access Token và các Query Parameters (`startDate`, `endDate`, `method`, `status`, `page`, `limit`).
4. Hệ thống xác thực danh tính khách hàng từ Token (`customerId`).
5. Hệ thống kiểm tra các tham số lọc: xác nhận `startDate <= endDate`.
6. Hệ thống truy vấn bảng `check_in_logs` và kết hợp bảng `staff` để lấy danh sách các lượt check-in thuộc về khách hàng, sắp xếp theo thời gian mới nhất.
7. Hệ thống tính toán thời lượng tập luyện (`durationMinutes`) và ánh xạ tên cổng vào (`gateName`).
8. Hệ thống tổng hợp các chỉ số KPI: tổng số buổi tập, số buổi trong tháng này, số buổi trong tuần này và chuỗi ngày rèn luyện liên tục.
9. Hệ thống đóng gói dữ liệu thành `CheckInHistoryListResponseDto` và trả về mã HTTP `200 OK`.
10. Giao diện hiển thị bảng nhật ký chi tiết, các thẻ KPI trực quan và thanh phân trang điều hướng.

**Alternative Flows:**  
- **AF-1. Khách hàng chưa có lượt check-in nào hoặc không có bản ghi phù hợp với bộ lọc:** Tại Bước 6, nếu không tìm thấy dữ liệu, hệ thống trả về danh sách rỗng (`logs: []`). Giao diện hiển thị thông báo thân thiện: *"Chưa có dữ liệu điểm danh phù hợp"* kèm nút bấm chuyển hướng mở Thẻ hội viên điện tử để xuất trình khi đến tập.
- **AF-2. Khách hàng xóa bộ lọc:** Khách hàng bấm "Xóa bộ lọc", giao diện đặt lại các tiêu chí về mặc định và tự động tải lại danh sách tất cả các lượt check-in.

**Exceptions:**  
- **EX-01. Khoảng ngày lọc không hợp lệ (Step 5):** Khách hàng chọn `startDate > endDate`. Hệ thống trả về HTTP `400 Bad Request` với thông điệp *"Invalid date range"*. Giao diện hiển thị cảnh báo yêu cầu chọn lại khoảng ngày.
- **EX-02. Phiên đăng nhập hết hạn hoặc chưa đăng nhập (Step 3):** Hệ thống trả về HTTP `401 Unauthorized`. Giao diện chuyển hướng sang trang đăng nhập.
- **EX-03. Tài khoản bị tạm khóa (Step 4):** Trạng thái tài khoản không phải `ACTIVE`. Hệ thống từ chối với HTTP `403 Forbidden`.

**Priority:**  
Medium

**Frequency of Use:**  
Thường xuyên (khi hội viên muốn theo dõi tiến độ và tần suất tập luyện hàng tuần/tháng).

**Business Rules:**  
- **BR-033 (Daily Check-in Record):** Mỗi bản ghi check-in thành công ghi nhận thời gian `checkInTime` chính xác vào hệ thống, phương thức quét (`QR`, `FACE`, `MANUAL`) và nhân viên/cổng phụ trách.
- **Data Privacy:** Hội viên chỉ có quyền tra cứu lịch sử check-in của chính bản thân mình (bảo mật dữ liệu cá nhân theo JWT token).
