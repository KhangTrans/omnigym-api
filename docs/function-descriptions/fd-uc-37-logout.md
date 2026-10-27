# 3.45 Function: Logout (UC-37)

## 3.45.1 Function Description

- **Primary Actor:** Authenticated User (`Customer`, `Trainer`, `Staff`, `Manager`, `Admin`)
- **Interface:** Navigation Header, User Dropdown Profile Menu, Mobile Navigation Drawer, and Admin/Trainer Sidebar (`/`).
- **Data Processing Overview:**
  - Người dùng đang đăng nhập trong hệ thống nhấn vào nút hoặc tùy chọn **"Đăng xuất"** (Logout) trên thanh điều hướng hoặc menu tài khoản cá nhân.
  - Phía Client (`AuthProvider.tsx`):
    - Hủy bỏ các dữ liệu phiên làm việc lưu trữ tại bộ nhớ trình duyệt (`localStorage`, `sessionStorage`, bao gồm `accessToken`, `refreshToken`, và `currentUser`).
    - Reset toàn bộ trạng thái xác thực trong React Context (`isSignedIn = false`, `user = null`).
    - Hủy bỏ các socket kết nối thời gian thực đang lắng nghe sự kiện (chat, notifications).
  - Phía Server (`AuthService.logout`):
    - Tiếp nhận định danh `userId` từ token phiên làm việc hiện tại.
    - Thu hồi và xóa bỏ Refresh Token phiên làm việc đã lưu trong Redis cache:
      - Xóa key `auth:refresh_token:${userId}`.
      - Xóa key lưu token xoay vòng `auth:prev_refresh_token:${userId}`.
    - Ngăn chặn hoàn toàn việc tái sử dụng Refresh Token để xin cấp Access Token mới.
  - Hệ thống trả về thông báo xác nhận thành công và tự động điều hướng người dùng quay về trang đăng nhập (`/login`).

---

## 3.45.2 Screen Layout

*Figure 3.45: Logout Action in Header Dropdown and Sidebar*

Giao diện tích hợp nút kích hoạt đăng xuất tại các vị trí trọng yếu:

- **Client Web Navigation Bar:**
  - Nhấp vào Avatar góc trên cùng bên phải để mở Dropdown Menu.
  - Menu hiển thị tóm tắt thông tin: Họ tên người dùng, Email, Huy hiệu vai trò (`ROLE`).
  - Tùy chọn cuối cùng: Nút **"Đăng xuất"** hiển thị màu đỏ cảnh báo kèm biểu tượng mũi tên thoát (`LogOut` icon).
- **Admin & Trainer Portal Sidebar:**
  - Khu vực chân Sidebar (Footer Sidebar) hiển thị hồ sơ cá nhân và nút bấm rời khỏi phiên làm việc.
  - Nút bấm nhanh **"Đăng xuất"** với hiệu ứng hover trực quan.
- **Phản hồi sau khi đăng xuất:**
  - Hiển thị Toast thông báo: *"Đăng xuất thành công! Cảm ơn bạn đã sử dụng OmniGym."*
  - Điều hướng người dùng về màn hình `/login`.

---

## 3.45.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `Authorization` | String | Có | Header Bearer JWT Access Token của người dùng đang yêu cầu đăng xuất. |

### Validation Rules

- **Xác thực phiên (Authentication):** Người dùng phải có phiên đăng nhập hợp lệ trong hệ thống.
- **Thu hồi Token (Token Revocation - BR-006):** Toàn bộ refresh token gắn liền với `userId` trong Redis phải bị xóa ngay lập tức để vô hiệu hóa phiên.
- **Bảo mật Client:** Xóa sạch token khỏi storage của trình duyệt để ngăn chặn các cuộc tấn công khai thác lại token (Token Replay Attacks).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `HTTP Status Code` | Integer | `200 OK` |
| `message` | String | Thông báo kết quả: `"Đăng xuất thành công!"` |
