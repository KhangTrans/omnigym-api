# 3.54.4 Function: View Staff Detail

## 3.54.4.1 Function Description

- **Primary Actor:** Manager, Admin (SystemAdmin)
- **Interface:** 
  - Giao diện Quản trị OmniGym Management (`/admin/staff`): Nút biểu tượng con mắt (`Eye`) tại mỗi dòng bản ghi trong danh sách nhân viên mở cửa sổ xem chi tiết (`StaffDetailModal`) được thiết kế đồng bộ theo phong cách của pixel-perfect-replica, hiển thị hồ sơ cá nhân và phân quyền vận hành của nhân viên quầy.
- **Data Processing Overview:**
  - Tiếp nhận và giải mã Access Token (JWT Bearer Token) trong `Authorization` header của yêu cầu từ người dùng thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` và `@Roles(Role.MANAGER, Role.SYSTEM_ADMIN)`: Kiểm tra vai trò của người yêu cầu (`BR-074`: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống; `BR-STF-01`). Nếu không hợp lệ, trả về lỗi `403 Forbidden` (`EX-01`).
  - Kiểm tra sự tồn tại của nhân sự (`BR-STF-05`, `EX-01`): Tìm kiếm nhân viên theo mã định danh `id` (UUID) trong bảng `staff` kèm thông tin tài khoản cha trong bảng `accounts`. Nếu không tìm thấy, trả về lỗi `404 Not Found`.
  - Che giấu dữ liệu nhạy cảm (`BR-STF-04`): Tuyệt đối không xuất trường `passwordHash`.
  - Trả về mã trạng thái HTTP `200 OK` kèm thông tin hồ sơ nhân viên (`StaffDetailResponseDto`).

---

## 3.54.4.2 Screen Layout

*Figure 54.4: Cửa sổ Xem Chi Tiết Nhân Viên (Staff Detail Modal)*

Cửa sổ xem chi tiết được thiết kế đồng bộ 100% theo phong cách cấu trúc phẳng của modal Cập nhật nhân viên (`pixel-perfect-replica` style, nền tối `#0b1329`, viền `#1e293b`, ô hiển thị dữ liệu `#0f172a`):

- **Tiêu đề cửa sổ (Modal Header):**
  - Tiêu đề chính: *"Chi tiết nhân viên"*.
  - Tiêu đề phụ (màu xanh ngọc lục bảo): Họ và tên của nhân viên (ví dụ: *"Lâm Quốc Việt"*).
  - Nút đóng nhanh (`X`) ở góc phải trên cùng.

- **Phần "Thông tin nhân viên":**
  - **Họ và tên:** Ô hiển thị tên nhân viên.
  - **Mã nhân viên:** Ô hiển thị mã công vụ chữ xanh ngọc font-mono (`staffCode`).
  - **Email:** Ô hiển thị email đăng nhập.
  - **Số điện thoại:** Ô hiển thị số điện thoại di động liên lạc (hoặc "—" nếu chưa cập nhật).

- **Phần "Quyền truy cập & Tài khoản":**
  - **Ngày bắt đầu:** Ô hiển thị ngày khởi tạo hồ sơ / ngày vào làm (định dạng DD/MM/YYYY).
  - **Trạng thái tài khoản:** Ô hiển thị trạng thái làm việc với dấu chấm tròn màu tương ứng (`Đang làm việc` màu xanh lá hoặc `Đã nghỉ` màu xám).

- **Chân trang (Modal Footer):**
  - Nút *"Đóng"* (nền xám tối `#0f172a`, viền `#1e293b`).
  - Nút *"Chỉnh sửa thông tin"* (`Pencil`), màu xanh ngọc lục bảo `emerald-500`, kích hoạt chuyển thẳng sang modal cập nhật thông tin nhân viên (`StaffFormModal`).

---

## 3.54.4.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` (Param) | String (UUID) | Mandatory, Existing Staff ID | Khóa chính của nhân viên cần xem chi tiết (`staff.id` / `accounts.id`) |

---

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Integer | Mã trạng thái HTTP phản hồi (chuẩn `200 OK`) |
| `message` | String | Thông báo kết quả: *"Truy xuất thông tin chi tiết nhân viên thành công."* |
| `data.staff_id` | UUID | Khóa chính của nhân viên (`staff.id` / `accounts.id`) |
| `data.staffCode` | String | Mã công vụ của nhân viên (ví dụ: `STF-2026-001`) |
| `data.fullName` | String | Họ và tên đầy đủ của nhân sự |
| `data.email` | String | Địa chỉ email đăng nhập |
| `data.phone` | String / Null | Số điện thoại liên lạc |
| `data.avatarUrl` | String / Null | Đường dẫn ảnh đại diện |
| `data.status` | Enum | Trạng thái tài khoản (`ACTIVE` hoặc `LOCKED`) |
| `data.createdAt` | ISO DateTime | Ngày tạo tài khoản |
| `data.currentShift` | String | Ca trực làm việc tiêu chuẩn |
| `data.checkInCount` | Integer | Số lượt điểm danh đã ghi nhận |

---

## Business Rules

**Applicable Business Rules:** BR-080, BR-082, BR-083

- **BR-080 (Manager Assignment):** Admin phân quyền cho Quản lý phòng gym; mỗi người dùng chỉ được truy cập và thực hiện các chức năng phù hợp với quyền hạn được cấp.

- **BR-082 (User Administration):** Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym.

- **BR-083 (Data Privacy (GDPR)):** Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa.
