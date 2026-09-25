# 3.43.2 Function: View Trainer Profile (UC-43.2)

## 3.43.2.1 Function Description

- **Interface:** Web Portal - Trainer Management Dashboard (`/trainer/profile`)
- **Data Processing Overview:**
  - Nhận yêu cầu xem trang hồ sơ chuyên môn cá nhân từ Huấn luyện viên (Trainer) đã đăng nhập hệ thống.
  - Trích xuất định danh người dùng (`sub` / `userId`) từ JWT Access Token thông qua `JwtAuthGuard` và kiểm tra quyền hạn `RolesGuard` (`Role.TRAINER`).
  - Truy vấn thông tin tài khoản cơ sở (`Account`) và hồ sơ huấn luyện viên (`Trainer`) từ cơ sở dữ liệu quan hệ PostgreSQL theo mô hình kế thừa ISA:
    - Lấy thông tin cá nhân: Họ tên, email, số điện thoại, ảnh đại diện, chuyên môn (`specialization`), số năm kinh nghiệm (`experience_years`), tiểu sử tóm tắt (`bio`), trạng thái duyệt (`approval_status`).
    - Lấy danh sách chứng chỉ thể hình đã được quản lý phê duyệt (`TrainerCertificate` với `status = APPROVED`) và gắn huy hiệu xác thực bằng cấp theo **BR-011**.
    - Tính toán điểm đánh giá trung bình (`ratingAvg`) và tổng số lượt đánh giá từ học viên (`TrainerReview`).
    - Đếm tổng số buổi dạy thực tế đã hoàn thành (`WorkoutSession` với `status = COMPLETED`) theo **BR-011**.
    - Đếm số lượng học viên đang hướng dẫn hoạt động (`customer_packages` với `status = ACTIVE`).
    - Truy vấn danh sách các gói tập PT kèm riêng đang mở bán của phòng gym (`Package` với `type = PT`, `isActive = true`).
    - Lấy 6 đánh giá nhận xét gần nhất từ học viên kèm câu phản hồi của PT (nếu có).
  - Áp dụng quy tắc bảo mật dữ liệu cá nhân theo **BR-012**: Che giấu số điện thoại cá nhân (chỉ hiển thị định dạng ẩn như `090****456`) và ẩn địa chỉ riêng của Huấn luyện viên trên giao diện xem trước.
  - Đóng gói dữ liệu vào `TrainerProfileResponseDto` và trả về mã phản hồi `200 OK`.
  - Frontend render toàn bộ các khối nội dung ở chế độ chỉ xem (View-Only), không hỗ trợ thao tác chỉnh sửa trực tiếp trên màn hình này.

## 3.43.2.2 Screen Layout

*Figure 43.2: Trainer Profile View Screen*

Giao diện hiển thị hồ sơ cá nhân huấn luyện viên dưới góc nhìn công khai (như khách hàng nhìn thấy), tuân thủ thiết kế GymCore Dark Theme với 2 phân vùng cột chính:
- **Cột trái (Tổng quan định danh & Chỉ số hoàn thành):** Thẻ thông tin cá nhân gồm Avatar lớn, Họ tên HLV, Chuyên môn, Điểm đánh giá sao và số lượt đánh giá, Nhãn trạng thái tài khoản đang hoạt động, Hộp thống kê nổi bật số lượng "Tổng buổi đã hoàn thành" thực tế và số học viên đang hoạt động.
- **Cột phải (Chi tiết chuyên môn & Dịch vụ):**
  - Khối **Thông tin chung:** Bảng danh sách thông tin liên lạc gồm Email, Số điện thoại (đã che giấu bảo mật theo BR-012), Kinh nghiệm thực tế, Ngày gia nhập, Học viên hiện tại, Buổi dạy hoàn thành.
  - Khối **Giới thiệu:** Đoạn văn giới thiệu triết lý tập luyện và kinh nghiệm chuyên môn của HLV.
  - Khối **Chứng chỉ đã duyệt:** Danh sách chứng chỉ kèm tên bằng cấp, đơn vị cấp, ngày cấp, ngày hết hạn và Huy hiệu xác thực "Đã xác thực" (BR-011).
  - Khối **Gói tập PT mở bán:** Danh mục thẻ các gói huấn luyện 1:1 kèm số buổi, thời hạn và đơn giá niêm yết.
  - Khối **Đánh giá gần đây từ học viên:** Danh sách bình luận, số sao chấm điểm từ học viên và phản hồi chính thức từ HLV.

- **Avatar HLV:** Hiển thị ảnh đại diện của HLV hoặc avatar chữ cái viết tắt nếu chưa tải ảnh.
- **Họ tên & Chuyên môn:** Hiển thị tên hiển thị và các mảng chuyên môn (Tăng cơ, Giảm mỡ, Phục hồi chức năng...).
- **Đánh giá sao:** Điểm số trung bình (thang điểm 5) kèm số lượt đánh giá thực tế.
- **Hộp thống kê buổi hoàn thành:** Thống kê tổng số buổi dạy thực tế đã hoàn thành và số học viên đang theo học.
- **Thông tin liên lạc & Công tác:** Email, Số điện thoại che giấu, Số năm kinh nghiệm, Ngày bắt đầu làm việc.
- **Danh sách chứng chỉ xác thực:** Danh sách chứng chỉ kèm huy hiệu "Đã xác thực" màu xanh ngọc.
- **Danh sách gói PT:** Các gói tập mở bán kèm đơn giá định dạng VNĐ.
- **Đánh giá & Phản hồi:** Lịch sử đánh giá thực tế từ học viên.

## 3.43.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` (Header) | Chuỗi JWT Bearer Access Token của Huấn luyện viên đã đăng nhập |

### Validation Rules

- **Xác thực phiên (Authentication):** Yêu cầu Access Token hợp lệ, chưa hết hạn; nếu không hợp lệ hoặc thiếu token, hệ thống trả về mã lỗi `401 Unauthorized` (EX-02).
- **Kiểm tra phân quyền (Authorization):** Chỉ người dùng sở hữu vai trò `TRAINER` (hoặc cấp quản lý `SYSTEM_ADMIN`, `MANAGER` phục vụ đối soát) mới được phép gọi API; các vai trò khác bị từ chối với mã lỗi `403 Forbidden`.
- **Tồn tại hồ sơ (Record Existence):** Hồ sơ Huấn luyện viên phải tồn tại trong bảng `trainers`; nếu không tìm thấy dữ liệu, trả về mã lỗi `404 Not Found` (EX-01).
- **Quy tắc BR-011 (Huy hiệu & Số liệu thực tế):** Chỉ hiển thị các chứng chỉ có trạng thái `APPROVED` kèm nhãn xác thực; tính toán trung bình điểm đánh giá sao và đếm tổng số ca tập có trạng thái `COMPLETED`.
- **Quy tắc BR-012 (Bảo mật thông tin liên lạc):** Che giấu số điện thoại cá nhân (chỉ hiển thị 3 số đầu và 3 số cuối dạng `090****456`), ẩn hoàn toàn địa chỉ nhà riêng của HLV.
- **Chế độ xem tĩnh (View-Only):** Tuyệt đối không chứa nút bấm chỉnh sửa hoặc gửi yêu cầu cập nhật dữ liệu từ màn hình này.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất (UUID) của Huấn luyện viên |
| `fullName` | Họ và tên đầy đủ của Huấn luyện viên |
| `email` | Địa chỉ email liên hệ |
| `phone` | Số điện thoại đã được che giấu bảo mật (BR-012) |
| `avatarUrl` | Đường dẫn ảnh đại diện (Cloudinary URL hoặc null) |
| `specialization` | Chuyên môn thế mạnh của Huấn luyện viên |
| `experienceYears` | Số năm kinh nghiệm huấn luyện thực tế |
| `bio` | Tiểu sử giới thiệu bản thân và triết lý đào tạo |
| `approvalStatus` | Trạng thái phê duyệt hồ sơ huấn luyện viên (`APPROVED`) |
| `ratingAvg` | Điểm đánh giá trung bình từ học viên (BR-011) |
| `reviewCount` | Tổng số lượt nhận xét, đánh giá từ học viên |
| `completedSessions`| Tổng số buổi tập thực tế HLV đã hoàn thành (BR-011) |
| `activeClients` | Số lượng học viên hiện đang có hợp đồng PT kích hoạt |
| `joinedDate` | Ngày tài khoản HLV được khởi tạo trong hệ thống |
| `certificates` | Danh sách chứng chỉ đã duyệt (status = APPROVED theo BR-011) |
| `packages` | Danh mục gói tập PT kèm riêng đang mở bán |
| `reviews` | Danh sách các đánh giá, phản hồi gần đây từ học viên |
