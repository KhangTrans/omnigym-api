# 3.43.1 Function: Update Trainer Profile (UC-43.1)

## 3.43.1.1 Function Description

- **Interface:** Web Page (`/trainer/profile/edit`) — Trainer Profile Edit Screen.
- **Data Processing Overview:**
  - Receive: Tiếp nhận yêu cầu cập nhật hồ sơ Huấn luyện viên (`PATCH /api/trainers/profile`) kèm JWT Bearer Token trong `Authorization` header và payload `UpdateTrainerProfileDto`.
  - Validate: Xác thực phiên đăng nhập qua `JwtAuthGuard`, kiểm tra phân quyền `RolesGuard` (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`), và trích xuất mã người dùng `userId` (`sub`) từ token payload.
  - Check Existence: Kiểm tra sự tồn tại của hồ sơ Huấn luyện viên trong bảng `trainers` theo `userId`. Nếu không tìm thấy, trả về lỗi HTTP 404 `NotFoundException` (EX-01).
  - Check Uniqueness: Nếu có cập nhật số điện thoại (`phone`), tiến hành chuẩn hóa và kiểm tra trùng lặp trên bảng `accounts`. Nếu số điện thoại đã thuộc về tài khoản khác, ném lỗi HTTP 409 `ConflictException`.
  - Upload Media: Nếu trường ảnh đại diện (`avatarUrl`) chứa chuỗi dữ liệu ảnh Base64 Data URI, chuyển đổi và tải lên dịch vụ đám mây Cloudinary vào thư mục `omnigym/avatars` để lấy secure URL.
  - Enforce Identity Protection (BR-015): Thông tin Căn cước công dân (Số CCCD, ảnh mặt trước, ảnh mặt sau) đã qua xác minh sinh trắc học eKYC bị khóa chỉnh sửa tự do và không bị thay đổi bởi API cập nhật hồ sơ cá nhân.
  - Update & Persist: Thực thi giao dịch cơ sở dữ liệu (`prisma.$transaction`) cập nhật đồng thời bảng `accounts` (`fullName`, `phone`, `avatarUrl`) và bảng `trainers` (`fullName`, `specialization`, `bio`). Thông tin số năm kinh nghiệm (`experience_years`) và định danh CCCD được giữ nguyên cố định. Nếu hồ sơ HLV trước đó ở trạng thái `REJECTED`, tự động chuyển `approval_status` về `PENDING` để Quản lý thẩm định lại.
  - Return: Truy vấn dữ liệu hồ sơ mới nhất, bao gồm số buổi dạy hoàn thành, học viên active và chứng chỉ đã xác thực (BR-011), đóng gói vào `TrainerProfileResponseDto` và trả về mã phản hồi HTTP 200 OK.

---

## 3.43.1.2 Screen Layout

[Insert UI screenshot here]

*Figure xx: Update Trainer Profile Screen*

Giao diện gồm thanh tiêu đề điều hướng quay lại trang hồ sơ cá nhân cùng bố cục biểu mẫu chia làm 2 cột chính:

- **Breadcrumb Navigation:** Thanh chỉ mục điều hướng cho phép quay lại trang xem hồ sơ (`/trainer/profile`).
- **Avatar Panel (Ảnh chân dung / Đại diện):**
  - Khung tròn hiển thị ảnh đại diện hiện tại hoặc biểu tượng avatar mặc định kèm spinner khi đang tải.
  - Nút bấm "Thay đổi ảnh": Mở hộp thoại chọn tệp hình ảnh từ thiết bị cục bộ (hỗ trợ JPG, PNG, WEBP, tối đa 5 MB).
- **Citizen Identification (CCCD) Panel (Khóa chỉnh sửa - BR-015):**
  - Ô "Số CCCD / Định danh cá nhân": Hiển thị 12 chữ số CCCD đã xác thực ở chế độ chỉ đọc (read-only / disabled) kèm huy hiệu xanh "Đã xác thực".
  - Ô "Ảnh mặt trước CCCD": Khung xem trước ảnh mặt trước thẻ CCCD ở chế độ xem cố định (không hỗ trợ tải đè ảnh mới).
  - Ô "Ảnh mặt sau CCCD": Khung xem trước ảnh mặt sau thẻ CCCD ở chế độ xem cố định (không hỗ trợ tải đè ảnh mới).
  - Hộp ghi chú hướng dẫn: "Thông tin Căn cước công dân đã được xác minh qua eKYC và không thể chỉnh sửa. Nếu cần thay đổi thông tin định danh, vui lòng liên hệ quản lý phòng gym."
- **Personal & Professional Info Panel (Thông tin cá nhân & Chuyên môn):**
  - Ô nhập Họ và tên đầy đủ (`fullName`): Bắt buộc nhập, tối đa 100 ký tự.
  - Ô nhập Số điện thoại liên hệ (`phone`): Bắt buộc nhập, định dạng 10 chữ số chuẩn di động Việt Nam.
  - Ô hiển thị Số năm kinh nghiệm (`experienceYears`): Hiển thị số năm kinh nghiệm ban đầu ở chế độ chỉ đọc (read-only/disabled), không cho phép HLV tự ý thay đổi để đảm bảo tính xác thực quản lý.
  - Ô nhập Chuyên môn / Lĩnh vực huấn luyện (`specialization`): Ví dụ "Tăng cơ, Giảm mỡ, Calisthenics", tối đa 100 ký tự.
- **Biography Panel (Giới thiệu bản thân & Triết lý huấn luyện):**
  - Ô nhập nhiều dòng (`bio`): Khung văn bản cho phép HLV trình bày phương pháp kèm cặp, chứng nhận và thành tích huấn luyện.
- **Action Buttons (Thao tác hoàn tất):**
  - Nút "Lưu thay đổi" (Primary Button): Kích hoạt gửi dữ liệu cập nhật, hiển thị trạng thái đang xử lý (loading spinner) trong quá trình tải dữ liệu.
  - Nút "Hủy / Quay lại" (Secondary Button): Hủy các chỉnh sửa chưa lưu và quay lại màn hình xem hồ sơ cá nhân.

---

## 3.43.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token cung cấp trong HTTP Request Header để xác thực phiên đăng nhập của HLV. |
| `fullName` | Họ và tên đầy đủ mới của Huấn luyện viên. |
| `phone` | Số điện thoại liên lạc mới của Huấn luyện viên. |
| `avatarUrl` | Đường dẫn ảnh đại diện mới hoặc chuỗi Base64 Data URI ảnh tải lên từ thiết bị. |
| `specialization` | Lĩnh vực/chuyên môn thế mạnh huấn luyện. |
| `bio` | Đoạn văn bản giới thiệu bản thân, mục tiêu và triết lý đào tạo. |

### Validation Rules

- **Xác thực phiên làm việc:** Yêu cầu JWT Bearer Token hợp lệ, chưa hết hạn và thuộc quyền của `TRAINER` (hoặc `MANAGER`, `SYSTEM_ADMIN`).
- **Kiểm tra tồn tại (EX-01):** Bản ghi HLV tương ứng với mã định danh người dùng (`sub`) phải tồn tại trong cơ sở dữ liệu.
- **Tính bắt buộc của Họ tên:** Trường `fullName` không được để trống khi gửi lên, độ dài tối đa 100 ký tự.
- **Ràng buộc định dạng & Duy nhất của Số điện thoại:** Trường `phone` phải tuân thủ chuẩn số điện thoại Việt Nam (`/^(0|\+84)[3|5|7|8|9][0-9]{8}$/`) và không được trùng với bất kỳ tài khoản nào khác trong hệ thống.
- **Cố định số năm kinh nghiệm & CCCD (BR-015):** Số năm kinh nghiệm và dữ liệu thẻ CCCD đã qua đối soát ban đầu bị khóa chỉnh sửa tự do trên hồ sơ cá nhân.
- **Giới hạn tệp ảnh tải lên (EX-02):** Tệp ảnh đại diện chỉ chấp nhận định dạng ảnh hợp lệ (JPG, PNG, WEBP) với dung lượng không vượt quá 5 MB.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `message` | Thông báo cập nhật hồ sơ Huấn luyện viên thành công. |
| `profile.id` | Mã định danh duy nhất của Huấn luyện viên (UUID). |
| `profile.fullName` | Họ và tên Huấn luyện viên sau khi cập nhật. |
| `profile.email` | Địa chỉ email tài khoản (giữ nguyên). |
| `profile.phone` | Số điện thoại sau khi cập nhật. |
| `profile.avatarUrl` | Đường dẫn ảnh đại diện mới trên Cloudinary. |
| `profile.specialization` | Chuyên môn huấn luyện sau khi cập nhật. |
| `profile.experienceYears` | Số năm kinh nghiệm sau khi cập nhật. |
| `profile.bio` | Tiểu sử giới thiệu sau khi cập nhật. |
| `profile.ratingAvg` | Điểm đánh giá sao trung bình của HLV (BR-011). |
| `profile.completedSessions`| Tổng số buổi dạy thực tế đã hoàn thành (BR-011). |
| `profile.activeClients` | Số lượng học viên đang theo học trực tiếp. |
| `profile.approvalStatus` | Trạng thái phê duyệt hồ sơ hiện tại (`APPROVED` hoặc `PENDING`). |
| `profile.certificates` | Danh sách các chứng chỉ hợp lệ đính kèm huy hiệu xác thực (BR-011). |
