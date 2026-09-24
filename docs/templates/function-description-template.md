# 3.x Function: [Tên Chức năng / Tên Use Case]

## 3.x.1 Function Description
- **Interface:** [Loại giao diện: Web Portal Interface / Mobile App Interface / Management Dashboard...]
- **Data Processing Overview:**
  - [Tiếp nhận và kiểm tra tính hợp lệ của dữ liệu đầu vào]
  - [Kiểm tra nghiệp vụ: kiểm tra trùng lặp email, trạng thái tài khoản...]
  - [Xử lý logic nghiệp vụ: mã hóa mật khẩu, tính toán tiền/ngày hết hạn...]
  - [Lưu/cập nhật dữ liệu vào Database]
  - [Cấp JWT token / Trả kết quả thành công cho người dùng]

---

## 3.x.2 Screen Layout

*Figure xx: [Tên màn hình giao diện]*

*(Mô tả bố cục tổng quan: Ví dụ giao diện gồm 1 form căn giữa hoặc danh sách bảng biểu...)*

- **[Tên Input 1]:** [Mô tả chi tiết: ô nhập liệu thông tin gì, loại control (text, password, select dropdown...), có nút show/hide mật khẩu nếu có...]
- **[Tên Input 2]:** [Mô tả chi tiết ô nhập liệu tiếp theo...]
- **[Tên Button / Action chính]:** [Mô tả nút bấm thực hiện hành động chính, ví dụ: Nút Đăng ký/Lưu...]
- **[Tên Button / Action phụ]:** [Nút Hủy, Quay lại, Đăng nhập bằng Google...]
- **[Tên Link liên kết]:** [Các đường dẫn phụ suy luận từ logic: Quên mật khẩu, Đăng ký tài khoản mới...]

---

## 3.x.3 Function Details

### Input Data
| Data Name | Description |
| :--- | :--- |
| [Tên trường 1] | [Mô tả ý nghĩa của trường dữ liệu, ví dụ: Email đăng ký của tài khoản] |
| [Tên trường 2] | [Mô tả ý nghĩa của trường dữ liệu, ví dụ: Mật khẩu bảo mật của tài khoản] |
| [Tên trường 3] | [Mô tả ý nghĩa của trường dữ liệu, ví dụ: Vai trò người dùng (Customer, Staff...)] |

### Validation Rules
- [Rule 1: Bắt buộc nhập các trường nào (Required fields)]
- [Rule 2: Định dạng dữ liệu (Email hợp lệ, số điện thoại đúng đầu số...)]
- [Rule 3: Độ dài tối thiểu/tối đa (Mật khẩu tối thiểu 8 ký tự, có chữ và số...)]
- [Rule 4: Ràng buộc duy nhất (Email/SĐT chưa từng tồn tại trong hệ thống)...]

### Output Data
| Data Name | Description |
| :--- | :--- |
| [Tên dữ liệu 1] | [Dữ liệu trả về khi thành công, ví dụ: Thông tin tài khoản đã tạo / Access Token] |
| [Tên dữ liệu 2] | [Thông báo kết quả hoặc mã phản hồi, ví dụ: Thông báo đăng ký thành công] |
