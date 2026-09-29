# 3.16.2 Function: View Profile

## 3.16.2.1 Function Description
- **Primary Actor:** Customer, Staff, Manager, Admin
- **Interface:** 
  - Giao diện Hội viên / Khách hàng (`/profile`): Giao diện web portal dành cho Customer (Hội viên/Khách hàng) và Trainer (Huấn luyện viên) xem thông tin cá nhân, chỉ số tập luyện và các thông tin liên lạc đã đăng ký.
  - Giao diện Quản trị / Nhân viên (`/admin/profile`): Giao diện quản lý nội bộ dành cho Staff (Lễ tân/Nhân viên), Manager (Quản lý) và Admin (Quản trị viên) hiển thị thẻ định danh nhân sự, mã nhân viên (`staffCode`), mã quản lý (`managerCode`), vai trò tài khoản và thông tin ca trực.
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu xem thông tin hồ sơ người dùng từ Client kèm JWT Bearer Token trong Authorization header.
  - Tầng Middleware / Guard giải mã và kiểm tra chữ ký số, tính hợp lệ cũng như thời hạn của Access Token để trích xuất định danh người dùng (`userId`).
  - Hệ thống truy vấn CSDL để tìm kiếm bản ghi tài khoản tương ứng (`prisma.account.findUnique`) bao gồm toàn bộ các quan hệ bảng vai trò con theo mô hình ISA (`customers`, `staff`, `trainers`, `managers`, `system_admins`).
  - Kiểm tra điều kiện tồn tại và tính hợp lệ của tài khoản:
    - Nếu không tìm thấy bản ghi người dùng trong CSDL, hệ thống ném ngoại lệ `NotFoundException` (HTTP 404).
    - Nếu tài khoản ở trạng thái bị khóa (`LOCKED`), hệ thống ném ngoại lệ `UnauthorizedException` (HTTP 401) để ngăn chặn truy cập trái phép.
  - Trích xuất dữ liệu cơ bản chung của tài khoản qua hàm `extractAccountInfo` (`id`, `email`, `phone`, `fullName`, `avatarUrl`, `status`, `createdAt`, `role`, `roles`, mã định danh).
  - Trích xuất các trường dữ liệu nghiệp vụ đặc thù theo từng vai trò:
    - **Customer:** Giới tính (`gender`), Ngày sinh (`dob`), Địa chỉ (`address`), Ghi chú thể chất (`health_notes`), Mã hội viên (`customerCode`).
    - **Staff:** Mã nhân viên (`staffCode`).
    - **Manager:** Mã quản lý (`managerCode`).
    - **Trainer:** Chuyên môn (`specialization`), Số năm kinh nghiệm (`experience_years`), Tiểu sử tóm tắt (`bio`), Đánh giá trung bình (`ratingAvg`), Trạng thái phê duyệt (`approval_status`).
  - Xử lý hiển thị ảnh đại diện mặc định (Alternative Flow AF-1): Nếu người dùng chưa tải ảnh đại diện cá nhân (`avatarUrl` là null), phía Client tự động hiển thị ảnh đại diện mặc định / avatar placeholder phù hợp theo vai trò.
  - Trả về phản hồi thành công HTTP 200 OK kèm thông điệp xác nhận và đối tượng `profile` chi tiết cho Client hiển thị lên giao diện.

## 3.16.2.2 Screen Layout

### 1. Giao diện Hồ sơ Cá nhân Hội viên / Khách hàng (`/profile`)

*Figure 16.2a: Màn hình Xem hồ sơ cá nhân Hội viên (Member Profile View)*

Giao diện gồm thanh tiêu đề hồ sơ và tab Thông tin cá nhân được bố trí theo dạng thẻ trực quan và lưới 2 cột:

- **Thẻ tiêu đề hồ sơ (Header Banner):** Hiển thị ảnh đại diện người dùng, họ và tên đầy đủ, địa chỉ email kèm huy hiệu xác thực, và địa chỉ nơi ở.
- **Ảnh đại diện (Avatar):** Khung ảnh tròn hiển thị ảnh đại diện của hội viên (tải từ Cloudinary). Nếu người dùng chưa cập nhật ảnh, hệ thống hiển thị avatar mặc định theo ký tự đầu của tên hoặc icon người dùng.
- **Họ và tên:** Trường thông tin hiển thị họ tên đầy đủ đã lưu trong hệ thống.
- **Email:** Trường thông tin hiển thị địa chỉ email đăng nhập của tài khoản kèm nhãn "ĐÃ XÁC THỰC".
- **Số điện thoại:** Trường thông tin hiển thị số điện thoại liên lạc của hội viên.
- **Ngày sinh:** Trường thông tin hiển thị ngày tháng năm sinh định dạng DD/MM/YYYY.
- **Giới tính:** Trường thông tin hiển thị giới tính (`Nam` / `Nữ`).
- **Địa chỉ:** Trường thông tin hiển thị địa chỉ cư trú hoặc nơi ở hiện tại.
- **Ghi chú sức khỏe:** Vùng văn bản hiển thị các lưu ý thể chất hoặc tình trạng bệnh lý do hội viên cung cấp (nếu có).
- **Trạng thái tài khoản:** Huy hiệu trạng thái thể hiện tài khoản đang hoạt động bình thường.
- **Trạng thái tải dữ liệu (Loading Skeleton):** Hiển thị hiệu ứng mờ nhấp nháy trong lúc hệ thống đang gọi API nạp dữ liệu từ máy chủ.

---

### 2. Giao diện Hồ sơ Nhân viên Quầy / Quản trị (`/admin/profile`)

*Figure 16.2b: Màn hình Xem hồ sơ Nhân viên Quầy / Quản trị (Staff Admin Profile View)*

Giao diện dành riêng cho nhân sự phòng tập thuộc phân hệ quản trị OmniGym:

- **Thẻ định danh nhân sự (Staff Header Card):** Hiển thị avatar nhân viên, họ tên nhân viên, chức danh công việc ("Nhân Viên Lễ Tân" / "Quản Lý Cơ Sở" / "Quản Trị Viên"), mã nhân viên (`staffCode`), mã quản lý (`managerCode`), email và số điện thoại liên lạc.
- **Mã định danh nhân viên:** Ô thông tin cố định hiển thị mã nhân sự độc nhất trong hệ thống phòng gym.
- **Vai trò & Phân quyền:** Huy hiệu thể hiện cấp bậc trách nhiệm của nhân viên trong hệ thống.
- **Email công vụ & Số điện thoại:** Hiển thị thông tin liên lạc phục vụ công tác ca trực và quản lý.
- **Ngày tham gia:** Hiển thị ngày tài khoản nhân sự được khởi tạo trong hệ thống.
- **Trạng thái hoạt động:** Huy hiệu trạng thái tài khoản nhân sự (Đang hoạt động).

## 3.16.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token gửi trong HTTP Request Header để xác thực phiên đăng nhập |

*(Ghi chú: Endpoint `GET /api/auth/profile` là truy vấn đọc dữ liệu, không có Request Body hay Query Parameter bắt buộc).*

### Validation Rules

- **Quy tắc xác thực phiên đăng nhập (EX-02):** Bắt buộc phải có Access Token hợp lệ, đúng cấu trúc Bearer, chưa hết hạn và đúng chữ ký mật mã JWT.
- **Quy tắc kiểm tra tồn tại người dùng (EX-01):** Bản ghi người dùng tương ứng với `userId` trong token bắt buộc phải tồn tại trong bảng `accounts` của CSDL.
- **Quy tắc trạng thái tài khoản (BR-076):** Tài khoản bắt buộc phải ở trạng thái hoạt động `ACTIVE`. Nếu tài khoản bị vô hiệu hóa hoặc khóa (`LOCKED`), hệ thống từ chối truy cập và lập tức thu hồi phiên làm việc.
- **Quy tắc an toàn dữ liệu (BR-083):** Tuân thủ bảo mật dữ liệu; không bao giờ trả về trường `passwordHash` hay thông tin nhạy cảm trong dữ liệu phản hồi cho Client.
- **Quy tắc phạm vi truy cập (BR-080):** Người dùng chỉ được trích xuất và xem thông tin hồ sơ của chính tài khoản mình được xác thực qua JWT token.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `message` | Chuỗi thông báo kết quả xử lý ("Lấy thông tin hồ sơ cá nhân thành công.") |
| `profile` | Đối tượng thông tin hồ sơ chi tiết của người dùng |
| `profile.id` | Định danh UUID của tài khoản |
| `profile.email` | Địa chỉ email của tài khoản |
| `profile.phone` | Số điện thoại liên lạc |
| `profile.fullName` | Họ và tên đầy đủ |
| `profile.avatarUrl` | Đường dẫn ảnh đại diện cá nhân hoặc null |
| `profile.role` | Vai trò chính của tài khoản (CUSTOMER, STAFF, TRAINER, MANAGER, SYSTEM_ADMIN) |
| `profile.status` | Trạng thái hoạt động của tài khoản (ACTIVE, LOCKED) |
| `profile.createdAt` | Thời điểm khởi tạo tài khoản trong hệ thống |
| `profile.gender` | Giới tính (dành cho Customer: MALE, FEMALE) |
| `profile.dob` | Ngày sinh (dành cho Customer, định dạng YYYY-MM-DD) |
| `profile.address` | Địa chỉ cư trú (dành cho Customer) |
| `profile.health_notes` | Ghi chú sức khỏe (dành cho Customer) |
| `profile.customerCode` | Mã định danh khách hàng (dành cho Customer) |
| `profile.staffCode` | Mã số nhân viên (dành cho Staff) |
| `profile.managerCode` | Mã số quản lý (dành cho Manager) |
| `profile.specialization` | Chuyên môn huấn luyện (dành cho Trainer) |
| `profile.bio` | Tiểu sử giới thiệu (dành cho Trainer) |
| `profile.ratingAvg` | Điểm đánh giá trung bình (dành cho Trainer) |
