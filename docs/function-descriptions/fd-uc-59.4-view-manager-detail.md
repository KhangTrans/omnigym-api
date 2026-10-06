# 3.59.4 Function: View Manager Detail

## 3.59.4.1 Function Description

- **Interface:** Web Page (/admin/managers) — Manager Management Screen (ManagerDetailModal dialog)
- **Data Processing Overview:**
  - Receive manager identifier parameter (`id`) from route URL.
  - Validate UUID format and check existence of the manager entity in the database.
  - Retrieve detailed manager profile, demographic attributes, and linked account data from PostgreSQL.
  - Map demographic attributes (gender, date of birth formatted as DD/MM/YYYY, province hometown) and operational scope.
  - Redact sensitive security fields (password hashes) from the response data object.
  - Return HTTP 200 OK response containing the complete manager profile.

---

## 3.59.4.2 Screen Layout

*Figure 59.4: Manager Detail Modal Screen*

- **Header Panel:** Dialog title ("Chi tiết quản lý"), manager full name display in emerald highlight, and close button (`X`).
- **Group 1: Thông tin quản lý (Personal Information):**
  - **Họ và tên:** Ô hiển thị văn bản tĩnh nền tối (`bg-[#0f172a]`), chữ trắng font-medium.
  - **Mã quản lý:** Ô hiển thị mã công vụ font-mono màu xanh ngọc (`text-emerald-400 font-mono font-medium`).
  - **Email:** Ô hiển thị địa chỉ email công vụ của quản lý.
  - **Số điện thoại:** Ô hiển thị số điện thoại liên lạc font-mono (hoặc `—` nếu chưa có).
  - **Giới tính:** Ô hiển thị giới tính (`Nam`, `Nữ`, hoặc `Chưa cập nhật`).
  - **Ngày sinh:** Ô hiển thị ngày tháng năm sinh (định dạng `DD/MM/YYYY` hoặc `Chưa cập nhật`).
  - **Quê quán:** Ô hiển thị tỉnh/thành phố quê quán (chiếm full 2 cột).
- **Group 2: Quyền truy cập & Vận hành (Access & Operational Scope):**
  - **Phạm vi phụ trách:** Hiển thị phạm vi điều hành (`Vận hành chung, nhân sự và tài chính`).
  - **Ngày tạo:** Thời điểm khởi tạo tài khoản trên hệ thống (định dạng `DD/MM/YYYY`).
  - **Trạng thái tài khoản:** Huy hiệu dạng viên thuốc tròn có chấm LED hiển thị `Đang làm việc` (chấm xanh ngọc), `Chưa xác minh` (chấm vàng hổ phách), hoặc `Đã nghỉ` (chấm xám).
- **Footer Actions:** Nút **"Đóng"** (Close) và nút **"Chỉnh sửa thông tin"** (icon cây bút chì `Pencil`) màu xanh ngọc lục bảo để chuyển nhanh sang form cập nhật quản lý (`UpdateManagerModal`).

---

## 3.59.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của quản lý cần xem chi tiết (route parameter, UUID) |

### Validation Rules

- `id`: Bắt buộc hợp lệ và phải tồn tại trong cơ sở dữ liệu. Lỗi: 404 Not Found — *"Không tìm thấy tài khoản quản lý với mã định danh \"{id}\".*".
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `SYSTEM_ADMIN` hoặc `ADMIN`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Truy xuất thông tin chi tiết quản lý thành công."* |
| `data.mgr_id` | Khóa chính của quản lý (UUID) |
| `data.managerCode` | Mã công vụ của quản lý (ví dụ: `MGR-2026-001`) |
| `data.fullName` | Họ và tên đầy đủ |
| `data.email` | Địa chỉ email đăng nhập |
| `data.phone` | Số điện thoại liên lạc |
| `data.gender` | Giới tính quản lý (`MALE` / `FEMALE`) |
| `data.dob` | Ngày tháng năm sinh (`YYYY-MM-DD`) |
| `data.hometown` | Quê quán |
| `data.avatarUrl` | Đường dẫn ảnh đại diện |
| `data.scope` | Phạm vi phụ trách ("Vận hành chung, nhân sự và tài chính") |
| `data.status` | Trạng thái tài khoản (`ACTIVE` / `LOCKED`) |
| `data.createdAt` | Thời điểm tạo tài khoản |
