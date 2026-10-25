**ID and Name:**  
UC-24 View Calendar Schedule

**Created By:**  
Dao Van Ha Phuong (CE181438)

**Date Created:**  
2026-10-22

**Primary Actor:**  
Customer

**Secondary Actors:**  
None

**Description:**  
Khách hàng xem lịch trình tập luyện của mình trên giao diện lịch trực quan. Hệ thống hiển thị các buổi tập đã lên lịch cùng PT, các buổi tập cá nhân theo giáo án rèn luyện, và các mốc nhắc nhở tập luyện theo tuần/tháng. Đồng thời, hệ thống đối soát và hiển thị rõ các quy định nghiệp vụ về đặt lịch trước tối thiểu 12 tiếng (BR-040) và đổi lịch trước tối thiểu 4 tiếng (BR-042).

**Trigger:**  
Khách hàng (Customer) truy cập mục "Luyện tập" hoặc bấm nút "Lịch trình tập luyện" trên giao diện hội viên.

**Preconditions:**  
1. Hệ thống OmniGym đang vận hành bình thường.
2. Người dùng đã đăng nhập với tài khoản hợp lệ có vai trò Customer (`Role.CUSTOMER`).
3. Khách hàng đã được phân quyền và có phiên làm việc (JWT Token) hợp lệ.

**Postconditions:**  
1. Hệ thống hiển thị toàn bộ lịch trình tập luyện của học viên trên Bàn cờ lịch tuần (Calendar Grid) hoặc danh sách chi tiết bài tập theo giáo án.
2. Học viên nắm bắt được thời gian các ca tập sắp diễn ra, ca tập đã hoàn thành, tên Huấn luyện viên phụ trách, và các bài tập cụ thể trong từng buổi.

**Normal Flow:**  
1. Khách hàng bấm chọn mục "Luyện tập" (`/luyen-tap`) trên thanh điều hướng hoặc menu người dùng.
2. Hệ thống gửi yêu cầu HTTP `GET /api/workout-plans/my-calendar` đính kèm JWT Bearer Token lên máy chủ.
3. Hệ thống xác thực danh tính khách hàng qua `JwtAuthGuard` và `RolesGuard`, trích xuất `customerId`.
4. Hệ thống truy vấn cơ sở dữ liệu:
   - Danh sách ca tập `workout_sessions` của học viên trong khoảng thời gian (1 tuần / 2 tuần / 4 tuần).
   - Khung giờ rảnh cố định của học viên từ `customer_availabilities`.
   - Thông tin hợp đồng gói PT đang kích hoạt từ `customer_packages` & `packages`.
   - Thông tin giáo án rèn luyện đang hoạt động từ `workout_plans` & `workout_plan_details`.
5. Hệ thống tính toán các chỉ số và cờ quy định nghiệp vụ:
   - Đánh giá quy tắc đặt lịch hẹn trước tối thiểu 12 tiếng (`BR-040`).
   - Đánh giá khả năng đổi lịch hẹn trước tối thiểu 4 tiếng (`BR-042`).
   - Tổng hợp số buổi hoàn thành, số buổi sắp diễn ra, số buổi còn lại trong gói PT.
6. Hệ thống phản hồi dữ liệu mã 200 OK kèm payload chuẩn hóa.
7. Giao diện hiển thị Bàn cờ lịch trình tuần (7 cột Thứ 2 đến Chủ nhật) cùng các thẻ ca tập trực quan.
8. Khách hàng xem lịch, chuyển tuần (Trước / Sau / Hôm nay) hoặc bấm vào từng ca tập để xem chi tiết bài tập (hiệp, reps, mức tạ, video thị phạm).

**Alternative Flows:**  
- AF-1. Chuyển đổi chế độ hiển thị (Bước 7): Khách hàng bấm chuyển đổi giữa chế độ "1 Tuần", "2 Tuần" hoặc "4 Tuần (Tháng)". Hệ thống tự động tính toán lại ngày bắt đầu/kết thúc và hiển thị lưới lịch tương ứng.
- AF-2. Chuyển sang xem danh mục bài tập (Bước 7): Khách hàng bấm tab "Chi tiết bài tập", hệ thống chuyển sang giao diện danh sách bài tập của từng ca tập với hướng dẫn kỹ thuật chi tiết.
- AF-3. Xem video thị phạm kỹ thuật (Bước 8): Khách hàng bấm "Xem kỹ thuật", hệ thống mở cửa sổ Modal hiển thị video và hướng dẫn động tác chuẩn.

**Exceptions:**  
- EX-01. Chưa đăng nhập hoặc phiên hết hạn (Bước 2): Người dùng chưa xác thực hoặc token JWT hết hạn. Hệ thống phản hồi mã lỗi 401 Unauthorized và tự động điều hướng về màn hình đăng nhập (`/login`).
- EX-02. Không tìm thấy thông tin hội viên (Bước 3): Tài khoản không liên kết với bản ghi Customer hợp lệ. Hệ thống phản hồi 404 Not Found kèm thông báo lỗi.
- EX-03. Chưa có ca tập nào trong khoảng thời gian (Bước 6): Học viên chưa được HLV xếp lịch hoặc chưa đặt lịch tập. Hệ thống hiển thị trạng thái Empty State thân thiện kèm gợi ý đặt lịch hoặc xem khung giờ rảnh đã cài đặt.

**Priority:**  
High (Chức năng cốt lõi của phân hệ Luyện tập dành cho Hội viên)

**Frequency of Use:**  
Daily (Học viên sử dụng hàng ngày để theo dõi thời khóa biểu rèn luyện thể chất)

**Business Rules:**  
- **BR-040 (Session Booking):** Học viên phải đặt lịch hẹn buổi tập với Huấn luyện viên trước thời điểm bắt đầu tối thiểu 12 tiếng. *(PT session booking requires at least 12 hours advance notice before session scheduled start time.)*
- **BR-042 (Rescheduling Rules):** Cho phép đổi lịch hẹn buổi tập tối đa trước 4 tiếng; mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần. *(Session rescheduling is permitted up to 4 hours prior to start time; max 2 reschedules allowed per booked session.)*

**Other Information:**  
- Security: Yêu cầu xác thực JWT Bearer Token, kiểm tra quyền hạn `Role.CUSTOMER`.
- UI/UX: Giao diện chuẩn Dark Mode sang trọng, hiển thị tối ưu trên cả thiết bị di động (Mobile) và máy tính để bàn (Desktop).
- Data Integrity: Dữ liệu ca tập liên kết chặt chẽ với gói PT, HLV và bài tập chuẩn trong cơ sở dữ liệu.
