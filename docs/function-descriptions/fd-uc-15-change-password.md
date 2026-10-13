# 3.15 Function: Change Password (UC-15)

## 3.15.1 Function Description
- **Primary Actor:** Authenticated User (Customer, Trainer, Staff, Manager, Admin)
- **Interface:** Web Portal & Mobile App Settings Interface (`/tai-khoan/doi-mat-khau` hoặc `/settings/change-password`)
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu đổi mật khẩu từ người dùng (`PUT /api/auth/change-password`), bao gồm: Mật khẩu hiện tại (`oldPassword`) và Mật khẩu mới (`newPassword`).
  - Kiểm tra tính hợp lệ dữ liệu đầu vào (ValidationPipe): hai trường không được để trống, mật khẩu mới tối thiểu 6 ký tự.
  - Kiểm tra quy tắc nghiệp vụ:
    - Mật khẩu mới không được trùng với mật khẩu hiện tại (`oldPassword !== newPassword`).
    - Tìm tài khoản người dùng theo `userId` từ token phiên đăng nhập và xác thực trạng thái tài khoản đang hoạt động (`status = ACTIVE`).
    - So sánh và xác thực mật khẩu hiện tại với chuỗi băm lưu trữ bằng `bcryptjs.compare`. Nếu không khớp, từ chối yêu cầu và báo lỗi `BadRequestException`.
  - Xử lý logic nghiệp vụ và cập nhật cơ sở dữ liệu:
    - Băm mật khẩu mới bằng thuật toán bcrypt với độ an toàn tiêu chuẩn (salt rounds = 10).
    - Cập nhật chuỗi băm mật khẩu mới (`passwordHash`) vào bảng `Account`.
    - Hủy bỏ Refresh Token phiên làm việc cũ lưu trong hệ thống bộ nhớ đệm (Redis: `auth:refresh_token:${userId}`) để buộc người dùng đăng nhập lại trên các thiết bị khác, đảm bảo an toàn tài khoản.
  - Trả về thông báo thành công cho người dùng.

---

## 3.15.2 Screen Layout

*Figure 15: Màn hình Đổi Mật Khẩu (Change Password Page)*

Giao diện gồm một biểu mẫu căn giữa hiển thị trong khu vực thiết lập tài khoản bảo mật:

- **Tiêu đề Form:** "Đổi Mật Khẩu" kèm đoạn mô tả khuyến nghị bảo mật (định kỳ cập nhật mật khẩu, không dùng lại mật khẩu cũ).
- **Mật khẩu hiện tại (`oldPassword`):** Ô nhập liệu kiểu password, có nút icon ẩn/hiện mật khẩu, thông báo lỗi nếu để trống.
- **Mật khẩu mới (`newPassword`):** Ô nhập liệu kiểu password, có nút icon ẩn/hiện mật khẩu, tối thiểu 6 ký tự, thanh đo độ mạnh mật khẩu trực quan (Weak/Medium/Strong).
- **Xác nhận mật khẩu mới (`confirmNewPassword`):** Ô nhập liệu kiểu password hỗ trợ kiểm tra đối khớp trực tiếp trên Client trước khi gửi request.
- **Nút "Cập Nhật Mật Khẩu":** Nút bấm chính (primary button) kích hoạt gửi yêu cầu đổi mật khẩu lên máy chủ, hiển thị trạng thái đang xử lý (loading spinner).
- **Nút "Hủy / Quay lại":** Nút điều hướng phụ cho phép quay lại trang tổng quan tài khoản.
- **Thông báo thành công / Thông báo lỗi:** Banner thông báo phản hồi kết quả và gợi ý đăng nhập lại sau khi đổi mật khẩu thành công.

---

## 3.15.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `oldPassword` | String | Có | Mật khẩu hiện tại đang sử dụng của tài khoản. |
| `newPassword` | String | Có | Mật khẩu mới muốn thay đổi (tối thiểu 6 ký tự). |

### Validation Rules
- **Bắt buộc nhập:** `oldPassword` và `newPassword` không được để trống.
- **Quy tắc khác biệt:** `newPassword` không được trùng với `oldPassword`.
- **Độ dài mật khẩu:** `newPassword` phải có độ dài tối thiểu từ 6 ký tự trở lên.
- **Xác thực mật khẩu cũ:** Mật khẩu cũ phải trùng khớp hoàn toàn với bản băm mật khẩu đang lưu trong cơ sở dữ liệu.
- **Trạng thái tài khoản:** Tài khoản phải ở trạng thái hoạt động (`ACTIVE`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `message` | String | Thông báo kết quả: "Đổi mật khẩu thành công! Vui lòng đăng nhập lại." |
