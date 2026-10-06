# 3.54.3 Function: View Staff List

## 3.54.3.1 Function Description

- **Interface:** Web Page (/admin/staff) — Staff Management Screen (Staff Table View)
- **Data Processing Overview:**
  - Receive pagination parameters (`page`, `limit`), search query (`search`), and status filter (`status`) from query string.
  - Validate query constraints ensuring safe bounds for pagination and valid status enums.
  - Retrieve staff records joined with account credentials and demographic details from PostgreSQL database.
  - Filter results based on search keywords (matching full name, email, phone, or staff code) and account status.
  - Map database entities into sanitized data transfer objects omitting sensitive password hashes.
  - Return HTTP 200 OK response containing staff array, pagination metadata, and operational summary counts.

---

## 3.54.3.2 Screen Layout

*Figure 54.3: Staff List Screen*

- **Page Header Panel:**
  - Breadcrumbs: `Quản trị hệ thống > Danh sách nhân viên`.
  - Title: *"Danh sách nhân viên"*.
  - Descriptive subtitle: *"Tài khoản làm việc tại quầy, kỹ thuật, tạp vụ và kinh doanh của GymCore."*.
  - Nút hành động: **"+ Tạo nhân viên"** (`Plus` icon, màu xanh ngọc lục bảo).
- **Main Card Surface (Khối card khép kín chuẩn DataTable):**
  - **Toolbar Header (Thanh công cụ):**
    - Ô Tìm kiếm: *"Tìm theo tên, email, số điện thoại..."* kèm icon kính lúp `Search`.
    - Dropdown lọc trạng thái: Hộp chọn với các giá trị `Trạng thái: Tất cả`, `Đang làm việc`, `Đã nghỉ`.
  - **Staff Data Table (Bảng dữ liệu):**
    - Cột **Nhân viên:** Avatar tròn hiển thị 2 chữ cái viết tắt in hoa, Họ và tên in đậm màu xanh ngọc (bấm vào mở modal xem chi tiết), và email hiển thị bên dưới.
    - Cột **Điện thoại:** Số điện thoại liên lạc dạng font-mono (hoặc `—` nếu chưa có).
    - Cột **Ngày tạo:** Thời điểm tài khoản được khởi tạo trên hệ thống (định dạng `DD/MM/YYYY`).
    - Cột **Trạng thái:** Huy hiệu dạng viên thuốc tròn có chấm đèn LED hiển thị trạng thái `Đang làm việc` (viền ngọc lục bảo) hoặc `Đã nghỉ` (viền xám).
    - Cột **Thao tác:** 3 nút hành động xếp thẳng hàng gồm:
      - Nút **"Chi tiết"** (icon `Eye`) để mở modal xem chi tiết (`StaffDetailModal`).
      - Nút **"Sửa"** (icon `Pencil`) để mở modal cập nhật thông tin (`StaffFormModal`).
      - Nút **"Vô hiệu hoá"** (icon `Lock`) / **"Kích hoạt"** (icon `Unlock`) để mở hộp thoại xác nhận đổi trạng thái tài khoản (`StaffStatusModal`).
  - **Pagination Footer (Chân trang phân trang trong Card):**
    - Bên trái: Text thông tin bản ghi: *"Hiển thị X / Y bản ghi"*.
    - Bên phải: Điều hướng trang gồm nút **"Trước"**, nhãn **"Trang X / Y"**, và nút **"Sau"**.

---

## 3.54.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `page` | Số thứ tự trang hiện tại, mặc định: 1 (query parameter) |
| `limit` | Số lượng bản ghi trên một trang, mặc định: 10, tối đa: 50 (query parameter) |
| `search` | Từ khóa tìm kiếm theo tên, mã, email hoặc SĐT (query parameter, optional) |
| `status` | Bộ lọc trạng thái: `ALL`, `ACTIVE`, `LOCKED` (query parameter, optional) |

### Validation Rules

- `page`: Phải là số nguyên dương >= 1. Tự động chuẩn hóa về 1 nếu không hợp lệ.
- `limit`: Phải là số nguyên dương trong khoảng từ 1 đến 50. Tự động chuẩn hóa nếu vượt quá giới hạn.
- `status`: Nếu được cung cấp, phải thuộc tập hợp `['ALL', 'ACTIVE', 'LOCKED']`. Lỗi: 400 Bad Request — *"Trạng thái tài khoản phải là ACTIVE hoặc LOCKED."*.
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `MANAGER` hoặc `SYSTEM_ADMIN`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Truy xuất danh sách nhân viên thành công."* |
| `data` | Mảng danh sách nhân viên chứa `staff_id`, `staffCode`, `fullName`, `email`, `phone`, `gender`, `dob`, `hometown`, `status`, `createdAt` |
| `meta.total` | Tổng số lượng nhân viên thỏa mãn điều kiện |
| `meta.page` | Số thứ tự trang hiện tại |
| `meta.limit` | Số lượng bản ghi mỗi trang |
| `meta.totalPages` | Tổng số trang khả dụng |
| `summaryStats` | Thống kê số lượng nhân viên theo trạng thái: `total`, `active`, `locked` |
