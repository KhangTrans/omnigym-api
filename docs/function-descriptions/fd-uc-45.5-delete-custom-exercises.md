# 3.45.5 Function: Delete Custom Exercises

## 3.45.5.1 Function Description
- **Primary Actor:** Trainer
- **Interface:** Trainer Web Portal Interface (`/trainer/exercises`)
- **Data Processing Overview:**
  - Tiếp nhận và xác thực phiên làm việc qua JWT Bearer Token trong Authorization header của yêu cầu, kiểm tra quyền hạn của vai trò Huấn luyện viên (`TRAINER`) thông qua `JwtAuthGuard` và `RolesGuard`.
  - Tiếp nhận mã định danh bài tập (`id`) từ tham số đường dẫn URL qua endpoint `DELETE /api/exercises/custom/:id`.
  - Kiểm tra tính hợp lệ của định dạng UUID của bài tập. Nếu mã không đúng định dạng UUID hoặc không tìm thấy bài tập trong hệ thống, ném ngoại lệ `NotFoundException` (HTTP 404) kèm thông báo "Không tìm thấy thông tin bài tập cần xóa."
  - Kiểm tra tính hợp lệ và quyền sở hữu: Bài tập bắt buộc phải có thuộc tính `isCustom = true` và `acc_id` trùng khớp với mã tài khoản của Huấn luyện viên đang đăng nhập. Nếu là bài tập chuẩn của hệ thống hoặc thuộc quyền sở hữu của Huấn luyện viên khác, từ chối và ném ngoại lệ `ForbiddenException` (HTTP 403) kèm thông báo "Bạn chỉ có quyền xóa bài tập tùy chỉnh do chính mình tạo."
  - Kiểm tra ràng buộc toàn vẹn dữ liệu (Data Integrity Dependency Check): Truy vấn bảng `workout_plan_details` để đếm số lượng bản ghi giáo án tập luyện đang tham chiếu đến bài tập này (`where: { ex_id: id }`). Nếu bài tập đang được gán vào bất kỳ giáo án tập luyện nào (`count > 0`), từ chối xóa và ném ngoại lệ `BadRequestException` (HTTP 400) kèm thông báo "Không thể xóa bài tập này do đang được sử dụng trong giáo án tập luyện."
  - Khi thỏa mãn đầy đủ các điều kiện an toàn, thực hiện xóa bản ghi bài tập khỏi bảng `exercises` trong cơ sở dữ liệu qua Prisma (`prisma.exercise.delete`).
  - Phản hồi thông báo thành công với mã trạng thái `200 OK` kèm nội dung `{"message": "Xóa bài tập tùy chỉnh thành công."}`. Giao diện người dùng tự động đóng hộp thoại xác nhận, hiển thị thông báo toast thành công và cập nhật lại danh sách bài tập.

---

## 3.45.5.2 Screen Layout

*Figure 45.5: Hộp thoại Xác Nhận Xóa Bài Tập Tùy Chỉnh dành cho Huấn Luyện Viên (Trainer Delete Custom Exercise Confirmation Dialog)*

Giao diện chức năng xóa bài tập tùy chỉnh được tích hợp trực tiếp trên trang danh sách bài tập của Huấn luyện viên (`/trainer/exercises`):

- **Nút Icon Thùng Rác (Xóa bài tập):** Nút icon thùng rác màu đỏ viền xám (`Trash2`) nằm ở cột "Thao tác" trên từng dòng bài tập của bảng dữ liệu, chỉ hiển thị đối với các bài tập tùy chỉnh do chính Huấn luyện viên đang đăng nhập sở hữu (`isCustom = true` và `acc_id = currentUserId`).
- **Hộp thoại xác nhận xóa (Modal Dialog):** Hộp thoại nổi bật ở giữa màn hình khi Huấn luyện viên nhấn vào icon thùng rác:
  - **Biểu tượng cảnh báo:** Icon cảnh báo (`AlertTriangle`) màu đỏ viền nổi bật.
  - **Tiêu đề hộp thoại:** "Xác nhận xóa bài tập tùy chỉnh".
  - **Nội dung cảnh báo chi tiết:** "Bạn có chắc chắn muốn xóa bài tập “[Tên bài tập]” khỏi danh mục cá nhân không? Hành động này không thể hoàn tác."
  - **Nút "Hủy":** Nút phụ (outline button) đóng hộp thoại và giữ nguyên trạng thái danh sách bài tập.
  - **Nút "Xác nhận xóa":** Nút nguy hiểm (destructive button màu đỏ) kích hoạt gửi yêu cầu xóa bài tập đến máy chủ, chuyển sang trạng thái xoay vòng đang xử lý (loading spinner) trong lúc chờ phản hồi.
- **Thông báo kết quả (Toast notification):** Hiển thị ở góc màn hình sau khi hoàn tất thao tác:
  - Thành công: Toast xanh lá cây "Xóa bài tập tùy chỉnh thành công."
  - Thất bại: Toast đỏ hiển thị rõ lý do từ chối (ví dụ: "Không thể xóa bài tập này do đang được sử dụng trong giáo án tập luyện.").

---

## 3.45.5.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | String (UUID) | Có | Mã định danh duy nhất của bài tập tùy chỉnh cần xóa (truyền qua URL param) |

### Validation Rules

- **Xác thực phiên đăng nhập:** Người dùng bắt buộc phải mang JWT Access Token hợp lệ của tài khoản có vai trò `TRAINER` đang hoạt động (`ACTIVE`, `APPROVED`).
- **Định dạng mã bài tập (`id`):** Phải là chuỗi định dạng UUID v4 hợp lệ.
- **Kiểm tra tồn tại:** Bản ghi bài tập phải tồn tại trong bảng `exercises` của hệ thống.
- **Quyền sở hữu:** Bài tập bắt buộc phải có `isCustom = true` và `acc_id` trùng khớp với mã tài khoản của Huấn luyện viên gửi yêu cầu. Không cho phép xóa bài tập chuẩn của hệ thống hoặc bài tập do Huấn luyện viên khác tạo.
- **Ràng buộc phụ thuộc giáo án (`workout_plan_details`):** Bài tập không được liên kết với bất kỳ giáo án tập luyện nào hiện có (`workout_plan_details.count({ where: { ex_id: id } }) === 0`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `message` | String | Thông báo kết quả thao tác: "Xóa bài tập tùy chỉnh thành công." |
