# 3.59.3 Function: View Manager List

## 3.59.3.1 Function Description

- **Interface:** Web Page (/admin/managers) — Manager Management Screen (Manager Table View)
- **Data Processing Overview:**
  - Receive pagination parameters (`page`, `limit`), search query (`search`), and status filter (`status`) from query string.
  - Validate query constraints ensuring safe bounds for pagination and valid status enums.
  - Retrieve manager records joined with account credentials and demographic details from PostgreSQL database.
  - Filter results based on search keywords (matching full name, email, phone, or manager code) and account status.
  - Map database entities into sanitized data transfer objects omitting sensitive password hashes.
  - Return HTTP 200 OK response containing manager array, pagination metadata, and operational summary counts.

---

## 3.59.3.2 Screen Layout

*Figure 59.3: Manager List Screen*

- **Page Header Panel:** Title ("Danh sách quản lý"), breadcrumbs (`Quản trị hệ thống > Danh sách quản lý`), and "+ Tạo tài khoản quản lý" (Create Manager) action button.
- **Main Card Surface (Khối card khép kín chuẩn DataTable):**
  - **Toolbar Header (Thanh công cụ):**
    - Ô Tìm kiếm: *"Tìm quản lý..."* kèm icon kính lúp `Search` trải rộng.
  - **Manager Data Table (Bảng dữ liệu):**
    - Cột **Quản lý:** Avatar tròn (2 chữ cái viết tắt), Họ và tên màu xanh ngọc (bấm vào mở modal xem chi tiết), kèm icon sắp xếp.
    - Cột **Email:** Địa chỉ email công tác chính thức của quản lý.
    - Cột **Phạm vi phụ trách:** Lĩnh vực điều hành (ví dụ: *"Vận hành chung, tài chính"*).
    - Cột **Ngày tạo:** Ngày bổ nhiệm / kích hoạt tài khoản trong hệ thống kèm icon sắp xếp (định dạng `DD/MM/YYYY`).
    - Cột **Trạng thái:** Huy hiệu dạng viên thuốc (`Đang hoạt động` viền xanh ngọc, `Chưa xác minh` viền vàng, `Đã khóa` viền xám).
    - Cột **Hành động (Thao tác):**
      - Nút **"Chi tiết"** (icon `Eye`) để mở modal xem chi tiết (`ManagerDetailModal`).
      - Nút **"Sửa"** (icon `Pencil`) để mở modal cập nhật hồ sơ (`UpdateManagerModal`).
  - **Pagination Footer (Chân trang phân trang trong Card):**
    - Bên trái: Text thông tin bản ghi: *"Hiển thị X / Y bản ghi"*.
    - Bên phải: Cụm điều khiển phân trang gồm nút **"Trước"**, nhãn **"Trang X / Y"**, và nút **"Sau"**.

---

## 3.59.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `page` | Số thứ tự trang hiện tại, mặc định: 1 (query parameter, optional) |
| `limit` | Số lượng bản ghi trên một trang, mặc định: 10, tối đa: 50 (query parameter, optional) |
| `search` | Từ khóa tìm kiếm theo tên, mã, email hoặc SĐT (query parameter, optional) |
| `status` | Bộ lọc trạng thái: `ALL`, `ACTIVE`, `LOCKED` (query parameter, optional) |
| `sortBy` | Trường dữ liệu sắp xếp: `createdAt`, `fullName`, `managerCode` (query parameter, optional) |
| `sortOrder` | Thứ tự sắp xếp: `asc` hoặc `desc`, mặc định: `desc` (query parameter, optional) |

### Validation Rules

- `page`: Phải là số nguyên dương >= 1. Tự động chuẩn hóa về 1 nếu không hợp lệ.
- `limit`: Phải là số nguyên dương trong khoảng từ 1 đến 50. Tự động chuẩn hóa nếu vượt quá giới hạn.
- `status`: Nếu được cung cấp, phải thuộc tập hợp `['ALL', 'ACTIVE', 'LOCKED']`. Lỗi: 400 Bad Request — *"Trạng thái tài khoản phải là ACTIVE hoặc LOCKED."*.
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `SYSTEM_ADMIN`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Truy xuất danh sách quản lý thành công."* |
| `data` | Mảng danh sách quản lý chứa `mgr_id`, `managerCode`, `fullName`, `email`, `phone`, `gender`, `dob`, `hometown`, `scope`, `status`, `createdAt` |
| `meta.total` | Tổng số lượng quản lý thỏa mãn điều kiện |
| `meta.page` | Số thứ tự trang hiện tại |
| `meta.limit` | Số lượng bản ghi mỗi trang |
| `meta.totalPages` | Tổng số trang khả dụng |
| `summaryStats` | Thống kê số lượng quản lý theo trạng thái: `total`, `active`, `locked` |
