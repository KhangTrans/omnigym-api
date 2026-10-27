**ID and Name:**  
UC-24 View Calendar Schedule

**Created By:**  
Dao Van Ha Phuong (CE181438)

**Date Created:**  
2026-10-22 (Cập nhật tối ưu Bàn cờ lịch & Modal chi tiết: 2026-10-27)

**Primary Actor:**  
Customer (Hội viên / Khách hàng)

**Secondary Actors:**  
Personal Trainer (HLV cá nhân - hiển thị thông tin đồng hành và giáo án buổi tập)

**Description:**  
Khách hàng xem lịch trình tập luyện của mình trên giao diện bàn cờ lịch trực quan tập trung duy nhất (`/luyen-tap`). Hệ thống hiển thị các buổi tập đã lên lịch cùng PT, các buổi tập cá nhân theo giáo án rèn luyện, và các mốc nhắc nhở tập luyện theo tuần/tháng. Giao diện tối ưu hóa hiển thị thẻ ca tập trực quan (Avatar & tên HLV trên đầu, badge trạng thái, số bài tập, khung giờ và nội dung buổi tập), tự động ghi nhớ chế độ xem vào bộ nhớ trình duyệt (`localStorage`), đồng thời tích hợp cửa sổ Modal chi tiết ca tập phong cách HLV chuyên nghiệp (lưới bài tập 2 cột, thông số hiệp, reps, mức tạ và video thị phạm kỹ thuật). Hệ thống đối soát và hiển thị rõ các quy định nghiệp vụ về đặt lịch trước tối thiểu 12 tiếng (`BR-040`) và đổi lịch trước tối thiểu 4 tiếng (`BR-042`).

**Trigger:**  
Khách hàng (Customer) truy cập mục "Luyện tập" (`/luyen-tap`) trên thanh điều hướng hoặc menu người dùng.

**Preconditions:**  
1. Hệ thống OmniGym đang vận hành bình thường.
2. Người dùng đã đăng nhập với tài khoản hợp lệ có vai trò Customer (`Role.CUSTOMER`).
3. Khách hàng đã được phân quyền và có phiên làm việc (JWT Token) hợp lệ.

**Postconditions:**  
1. Hệ thống hiển thị toàn bộ lịch trình tập luyện của học viên trên Bàn cờ lịch trình tập trung (7 cột Thứ 2 đến Chủ nhật) cùng 4 thẻ KPI chỉ số tiến độ ở đầu trang.
2. Tùy chọn chế độ xem lịch (`1week`, `2weeks`, `4weeks`) của học viên được lưu bền vững vào `localStorage` (`omnigym_calendar_view_mode`) và tự động khôi phục sau mỗi lần F5 / reload trang.
3. Học viên nắm bắt trọn vẹn thông tin ca tập: Huấn luyện viên phụ trách, trạng thái buổi tập, khung giờ, số lượng bài tập và tiêu điểm rèn luyện.
4. Khi bấm vào ca tập, cửa sổ Modal chi tiết mở ra cung cấp đầy đủ danh mục bài tập lưới 2 cột, bảng hiệp tập chi tiết và hướng dẫn kỹ thuật chuẩn xác.

**Normal Flow:**  
1. Khách hàng bấm chọn mục "Luyện tập" (`/luyen-tap`) trên thanh điều hướng.
2. Giao diện đọc tùy chọn chế độ xem lịch đã lưu trong `localStorage` (`omnigym_calendar_view_mode`, mặc định: `1week`).
3. Hệ thống gửi yêu cầu HTTP `GET /api/workout-plans/my-calendar` đính kèm JWT Bearer Token và tham số truy vấn (`startDate`, `viewMode`, `cpkgId`).
4. Hệ thống xác thực danh tính khách hàng qua `JwtAuthGuard` và `RolesGuard`, trích xuất `customerId`.
5. Hệ thống truy vấn cơ sở dữ liệu:
   - Danh sách ca tập `workout_sessions` của học viên trong khoảng thời gian (1 tuần / 2 tuần / 4 tuần).
   - Khung giờ rảnh cố định của học viên từ `customer_availabilities`.
   - Thông tin hợp đồng gói PT đang kích hoạt từ `customer_packages` & `packages`.
   - Thông tin giáo án rèn luyện đang hoạt động từ `workout_plans` & `workout_plan_details`.
6. Hệ thống tính toán các chỉ số và cờ quy định nghiệp vụ:
   - Đánh giá quy tắc đặt lịch hẹn trước tối thiểu 12 tiếng (`BR-040`).
   - Đánh giá khả năng đổi lịch hẹn trước tối thiểu 4 tiếng (`BR-042`).
   - Tổng hợp số buổi hoàn thành, số buổi sắp diễn ra, số buổi còn lại trong gói PT.
7. Hệ thống phản hồi dữ liệu mã 200 OK kèm payload chuẩn hóa.
8. Giao diện hiển thị Bàn cờ lịch trình tuần tập trung kết hợp 4 thẻ KPI thống kê tiến độ:
   - Thẻ ca tập trên lịch hiển thị tối ưu: Avatar + toàn bộ tên HLV trên cùng, badge trạng thái, chip số bài tập, khung giờ và tên buổi tập.
9. Khách hàng có thể chuyển tuần (Trước / Sau / Hôm nay) hoặc bấm vào từng ca tập để mở Modal chi tiết xem danh mục bài tập lưới 2 cột, bảng hiệp tập (sets, reps, weight) và video thị phạm kỹ thuật.

**Alternative Flows:**  
- **AF-1. Chuyển đổi và lưu trữ chế độ xem lịch (Bước 8):** Khách hàng bấm chuyển đổi giữa chế độ "1 Tuần", "2 Tuần" hoặc "4 Tuần". Hệ thống cập nhật lưới lịch và tự động ghi nhớ vào `localStorage` (`omnigym_calendar_view_mode`) để duy trì trạng thái khi tải lại trang.
- **AF-2. Mở Modal chi tiết ca tập phong cách HLV (Bước 9):** Khách hàng bấm vào thẻ ca tập trên bàn cờ lịch. Hệ thống mở Modal `max-w-4xl` hiển thị:
  + Header: Tên buổi tập, ngày tập, khung giờ (đồng bộ không hiển thị nhãn Slot thừa giống như ngoài bàn cờ lịch).
  + Thông tin đồng hành: Card HLV và Card gói tập PT còn lại.
  + Lời dặn dò của HLV (`sessionNotes`).
  + Danh sách bài tập lưới 2 cột kèm badge nhóm cơ, dụng cụ và bảng thông số từng hiệp tập.
- **AF-3. Xem video thị phạm kỹ thuật bài tập (Bước 9):** Khách hàng bấm nút xem video trên từng bài tập trong Modal, hệ thống mở Exercise Guide Modal hiển thị video HD từ CDN, hướng dẫn hít thở và các lỗi sai cần tránh.

**Exceptions:**  
- **EX-01. Chưa đăng nhập hoặc phiên hết hạn (Bước 3):** Người dùng chưa xác thực hoặc token JWT hết hạn. Hệ thống phản hồi mã lỗi 401 Unauthorized và tự động điều hướng về màn hình đăng nhập (`/login`).
- **EX-02. Không tìm thấy thông tin hội viên (Bước 4):** Tài khoản không liên kết với bản ghi Customer hợp lệ. Hệ thống phản hồi 404 Not Found kèm thông báo lỗi.
- **EX-03. Chưa có ca tập nào trong khoảng thời gian (Bước 7):** Học viên chưa được HLV xếp lịch hoặc chưa đặt lịch tập. Hệ thống hiển thị trạng thái "Nghỉ ngơi" thân thiện kèm icon tách cafe thư giãn trên từng ngày không có ca tập.

**Priority:**  
High (Chức năng cốt lõi của phân hệ Luyện tập dành cho Hội viên)

**Frequency of Use:**  
Daily (Học viên sử dụng hàng ngày để theo dõi thời khóa biểu rèn luyện thể chất)

**Business Rules:**  
- **BR-040 (Session Booking):** Học viên phải đặt lịch hẹn buổi tập với Huấn luyện viên trước thời điểm bắt đầu tối thiểu 12 tiếng. *(PT session booking requires at least 12 hours advance notice before session scheduled start time.)*
- **BR-042 (Rescheduling Rules):** Cho phép đổi lịch hẹn buổi tập tối đa trước 4 tiếng; mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần. *(Session rescheduling is permitted up to 4 hours prior to start time; max 2 reschedules allowed per booked session.)*

**Other Information:**  
- Security: Yêu cầu xác thực JWT Bearer Token, kiểm tra quyền hạn `Role.CUSTOMER`.
- UI/UX: Giao diện chuẩn Dark Mode sang trọng, hiển thị tối ưu trên cả thiết bị di động (Mobile) và máy tính để bàn (Desktop). Bố cục thẻ ca tập phân cấp 4 tầng khoa học và Modal chi tiết ca tập đồng bộ loại bỏ nhãn Slot thừa, tôn vinh thông tin Huấn luyện viên.
- Data Integrity: Dữ liệu ca tập liên kết chặt chẽ với gói PT, HLV và bài tập chuẩn trong cơ sở dữ liệu.
