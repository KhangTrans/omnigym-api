# 3.54.4 Function: View Staff Detail

## 3.54.4.1 Function Description

- **Interface:** Web Page (/admin/staff) — Staff Management Screen (StaffDetailModal dialog)
- **Data Processing Overview:**
  - Receive staff identifier parameter (`id`) from route URL.
  - Validate UUID format and check existence of the staff entity in the database.
  - Retrieve detailed staff profile, demographic attributes, and linked account data from PostgreSQL.
  - Map demographic attributes (gender, date of birth formatted as vi-VN, province hometown) and account timestamps.
  - Redact sensitive security fields (password hashes) from the response data object.
  - Return HTTP 200 OK response containing the complete staff profile.

---

## 3.54.4.2 Screen Layout

*Figure 54.4: Staff Detail Modal Screen*

- **Header Panel:** Dialog title ("Chi tiết nhân viên"), staff full name display in emerald highlight, and close button (`X`).
- **Group 1: Thông tin nhân viên (Personal Information):**
  - **Họ và tên:** Ô hiển thị văn bản tĩnh nền tối (`bg-[#0f172a]`), chữ trắng font-medium.
  - **Mã nhân viên:** Ô hiển thị mã công vụ font-mono màu xanh ngọc (`text-emerald-400 font-mono font-medium`).
  - **Email:** Ô hiển thị địa chỉ email đăng nhập.
  - **Số điện thoại:** Ô hiển thị số điện thoại liên lạc font-mono (hoặc `—` nếu chưa có).
  - **Giới tính:** Ô hiển thị giới tính (`Nam`, `Nữ`, hoặc `Chưa cập nhật`).
  - **Ngày sinh:** Ô hiển thị ngày tháng năm sinh (định dạng `DD/MM/YYYY` theo chuẩn vi-VN hoặc `Chưa cập nhật`).
  - **Quê quán:** Ô hiển thị tỉnh/thành phố quê quán (chiếm full 2 cột).
- **Group 2: Quyền truy cập & Tài khoản (Access & Account):**
  - **Ngày bắt đầu:** Thời điểm tạo tài khoản trên hệ thống (định dạng `DD/MM/YYYY`).
  - **Trạng thái tài khoản:** Huy hiệu tròn có chấm LED hiển thị `Đang làm việc` (chấm và chữ màu xanh ngọc) hoặc `Đã nghỉ` (chấm và chữ xám).
- **Footer Actions:** Nút **"Đóng"** (Close) và nút **"Chỉnh sửa thông tin"** (icon cây bút chì `Pencil`) màu xanh ngọc lục bảo để chuyển nhanh sang form cập nhật nhân viên.

---

## 3.54.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của nhân viên cần xem chi tiết (route parameter, UUID) |

### Validation Rules

- `id`: Bắt buộc hợp lệ và phải tồn tại trong cơ sở dữ liệu. Lỗi: 404 Not Found — *"Không tìm thấy nhân viên với mã định danh \"{id}\".*".
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `MANAGER` hoặc `SYSTEM_ADMIN`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Truy xuất thông tin chi tiết nhân viên thành công."* |
| `data.staff_id` | Khóa chính của nhân viên (UUID) |
| `data.staffCode` | Mã công vụ của nhân viên (ví dụ: `STF-2026-001`) |
| `data.fullName` | Họ và tên đầy đủ |
| `data.email` | Địa chỉ email đăng nhập |
| `data.phone` | Số điện thoại liên lạc |
| `data.gender` | Giới tính nhân viên (`MALE` / `FEMALE`) |
| `data.dob` | Ngày tháng năm sinh (`YYYY-MM-DD`) |
| `data.hometown` | Quê quán |
| `data.avatarUrl` | Đường dẫn ảnh đại diện |
| `data.status` | Trạng thái tài khoản (`ACTIVE` / `LOCKED`) |
| `data.createdAt` | Thời điểm tạo tài khoản |
