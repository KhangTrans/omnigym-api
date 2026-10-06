# 3.60.1 Function: View Customer List

## 3.60.1.1 Function Description

- **Interface:** Web Page (/admin/customers) — Customer Management Screen (Customer Table View)
- **Data Processing Overview:**
  - Receive pagination parameters (`page`, `limit`), search query (`search`), and status filter (`status`) from query string.
  - Validate query constraints ensuring safe bounds for pagination and valid status enums.
  - Retrieve customer records joined with account credentials and demographic details from PostgreSQL database.
  - Filter results based on search keywords (matching full name, email, phone, or customer code) and account status.
  - Map database entities into sanitized data transfer objects omitting sensitive password hashes.
  - Return HTTP 200 OK response containing customer array, pagination metadata, and operational summary counts.

---

## 3.60.1.2 Screen Layout

*Figure 60.1: Customer List Screen*

- **Page Header Panel:** Title ("Danh sách khách hàng"), descriptive subtitle ("Tra cứu, quản lý hồ sơ hội viên và kiểm soát trạng thái hoạt động của khách hàng"), and breadcrumbs (`Quản trị hệ thống > Quản lý Khách hàng (Customer)`).
- **KPI Summary Cards:**
  - Card 1: **Tổng số khách hàng** (`summaryStats.total`, icon `Users` màu xanh dương).
  - Card 2: **Đang hoạt động** (`summaryStats.active`, icon `UserCheck` màu ngọc lục bảo).
  - Card 3: **Đã bị khóa** (`summaryStats.locked`, icon `UserX` màu hồng đỏ).
- **Main DataTable Card (Khối card bảng dữ liệu):**
  - **Toolbar Header (Thanh công cụ):**
    - Ô Tìm kiếm: *"Tìm theo mã khách hàng, họ tên, email, số điện thoại..."* kèm icon kính lúp `Search`.
    - Dropdown lọc trạng thái: Lựa chọn `Trạng thái: Tất cả`, `Đang hoạt động`, `Đã khóa`.
  - **Customer Data Table (Bảng dữ liệu):**
    - Cột **Khách hàng:** Avatar tròn (ảnh đại diện hoặc 2 chữ cái viết tắt), Họ tên đầy đủ in đậm màu trắng, Mã khách hàng font-mono (`CUS-YYYY-XXX`), email và số điện thoại.
    - Cột **Giới tính & Ngày sinh:** Huy hiệu giới tính (Nam viền xanh dương, Nữ viền hồng tím) và Ngày sinh định dạng `DD/MM/YYYY` (hoặc "Chưa cập nhật").
    - Cột **Địa chỉ:** Địa chỉ cư trú hoặc nơi ở của khách hàng.
    - Cột **Ngày tham gia:** Thời điểm đăng ký tài khoản trong hệ thống (`DD/MM/YYYY`).
    - Cột **Trạng thái:** Huy hiệu dạng viên thuốc tròn có chấm LED (`Đang hoạt động` viền xanh ngọc, `Đã khóa` viền hồng đỏ). Khi tài khoản bị khóa và có lý do lưu trong DB, xuất hiện nút bấm nhỏ **"Xem lý do"** (icon `AlertCircle`) để mở modal xem chi tiết (`ViewLockReasonModal`).
    - Cột **Thao tác:** Nút bấm icon ổ khóa (`Lock` / `Unlock`) tương ứng trạng thái để kích hoạt hộp thoại xác nhận Khóa hoặc Mở khóa tài khoản (`CustomerStatusModal`).
  - **Pagination Footer Panel (Chân trang phân trang):**
    - Bên trái: Text thông tin bản ghi: *"Hiển thị X - Y trên tổng số Z khách hàng"*.
    - Bên phải: Điều hướng phân trang gồm nút Trang trước, các số trang, và nút Trang sau.

---

## 3.60.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `page` | Số thứ tự trang hiện tại, mặc định: 1 (query parameter, optional) |
| `limit` | Số lượng bản ghi trên một trang, mặc định: 10, tối đa: 50 (query parameter, optional) |
| `search` | Từ khóa tìm kiếm theo tên, mã, email hoặc SĐT (query parameter, optional) |
| `status` | Bộ lọc trạng thái: `ALL`, `ACTIVE`, `LOCKED` (query parameter, optional) |
| `sortBy` | Trường dữ liệu sắp xếp: `createdAt`, `fullName`, `customerCode` (query parameter, optional) |
| `sortOrder` | Thứ tự sắp xếp: `asc` hoặc `desc`, mặc định: `desc` (query parameter, optional) |

### Validation Rules

- `page`: Phải là số nguyên dương >= 1. Tự động chuẩn hóa về 1 nếu không hợp lệ.
- `limit`: Phải là số nguyên dương trong khoảng từ 1 đến 50. Tự động chuẩn hóa nếu vượt quá giới hạn.
- `status`: Nếu được cung cấp, phải thuộc tập hợp `['ALL', 'ACTIVE', 'LOCKED']`. Lỗi: 400 Bad Request — *"Trạng thái tài khoản phải là ACTIVE hoặc LOCKED."*.
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `SYSTEM_ADMIN`, `ADMIN`, `MANAGER`, hoặc `STAFF`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Truy xuất danh sách khách hàng thành công."* |
| `data` | Mảng danh sách khách hàng chứa `cus_id`, `customerCode`, `fullName`, `email`, `phone`, `gender`, `dob`, `address`, `status`, `createdAt` |
| `meta.total` | Tổng số lượng khách hàng thỏa mãn điều kiện |
| `meta.page` | Số thứ tự trang hiện tại |
| `meta.limit` | Số lượng bản ghi mỗi trang |
| `meta.totalPages` | Tổng số trang khả dụng |
| `summaryStats` | Thống kê số lượng khách hàng theo trạng thái: `total`, `active`, `locked` |
