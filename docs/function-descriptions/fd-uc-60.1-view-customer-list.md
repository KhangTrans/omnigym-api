# 3.60.1 Function: View Customer List

## 3.60.1.1 Function Description

- **Primary Actor:** Admin (SystemAdmin), Quản lý cơ sở (Manager), Nhân viên (Staff)
- **Interface:** 
  - Giao diện Quản trị OmniGym Management (`/admin/customers`): Màn hình danh sách khách hàng được thiết kế theo phong cách bảng điều khiển chuẩn hóa thống nhất với Quản lý nhân viên (Staff), hiển thị đầy đủ thông tin hội viên, gói tập đăng ký, ngày tham gia và trạng thái hoạt động.
- **Data Processing Overview:**
  - Tiếp nhận và xác thực mã định danh truy cập JWT Bearer Token trong header `Authorization` thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` với các vai trò được phép (`SYSTEM_ADMIN`, `ADMIN`, `MANAGER`, `STAFF`). Nếu người dùng thuộc các vai trò không hợp lệ (`TRAINER`, `CUSTOMER`, `GUEST`), từ chối yêu cầu và phản hồi mã lỗi `403 Forbidden` (`EX-01`).
  - Tiếp nhận các tham số lọc, tìm kiếm và phân trang từ Query Parameters thông qua `ValidationPipe`:
    - `search`: Từ khóa tìm kiếm không phân biệt hoa thường theo mã khách hàng (`customerCode`), họ tên (`fullName`), email hoặc số điện thoại (`phone`).
    - `status`: Lọc theo trạng thái tài khoản (`ACTIVE`, `LOCKED`, hoặc `ALL`).
    - `page`: Số trang hiện tại (mặc định là `1`, giá trị nguyên dương `>= 1`).
    - `limit`: Số lượng bản ghi trên một trang (mặc định là `10`, tối đa `50` bản ghi để tối ưu hiệu năng).
    - `sortBy` & `sortOrder`: Hỗ trợ sắp xếp linh hoạt theo thời gian tạo tài khoản (`createdAt`) hoặc họ tên (`fullName`).
  - Truy vấn dữ liệu từ cơ sở dữ liệu quan hệ PostgreSQL thông qua Prisma Client, kết hợp bảng `Customer` với bảng `Account` theo quan hệ kế thừa ISA (`Customer.cus_id = Account.acc_id`), đồng thời nạp kèm thông tin lịch sử điểm danh (`checkInLogs`) và gói tập gần nhất (`customer_packages` liên kết `Package`):
    - Trích xuất: `cus_id`, `customerCode`, `fullName`, `gender`, `dob`, `address`, `health_notes`.
    - Trích xuất từ Account: `email`, `phone`, `avatarUrl`, `status`, `createdAt`.
    - Tính toán thông tin gói tập hiện tại (`currentPackage`) và tổng số lượt check-in (`checkInCount`).
  - Che giấu hoàn toàn các dữ liệu bảo mật nhạy cảm (`BR-083`, `BR-084`): Không bao giờ trả về trường `passwordHash`.
  - Tính toán các chỉ số thống kê tổng quan (CustomerSummaryStats): Tổng số hội viên, số hội viên đang hoạt động (`ACTIVE`) và số tài khoản đã bị khóa (`LOCKED`).
  - Trả về đối tượng JSON tiêu chuẩn bao gồm: `statusCode`, `message`, `data`, `meta` (phân trang) và `summaryStats`.

---

## 3.60.1.2 Screen Layout

*Figure 60.1: Màn hình Danh Sách Khách Hàng (Customer List Page)*

Giao diện được xây dựng tương đồng hoàn toàn với màn hình Quản lý nhân viên (Staff):

- **Tiêu đề trang (Page Header):**
  - **Đường dẫn (Breadcrumbs):** `Quản trị hệ thống > Quản lý Khách hàng (Customer)`.
  - **Tiêu đề chính:** *"Danh sách khách hàng (UC-60.1)"*.
  - **Mô tả chức năng:** Tra cứu, quản lý hồ sơ hội viên và kiểm soát trạng thái hoạt động của khách hàng.

- **Thẻ thống kê tổng quan (KPI Summary Cards):**
  - Card 1: **Tổng số khách hàng** (Icon Users màu xanh dương).
  - Card 2: **Đang hoạt động** (Icon UserCheck màu ngọc lục bảo).
  - Card 3: **Đã bị khóa** (Icon UserX màu hồng đỏ).

- **Khối Thẻ Bảng Dữ Liệu (DataTable Card):**
  - **Thanh công cụ Toolbar:**
    - Ô tìm kiếm: *"Tìm theo mã khách hàng, họ tên, email, số điện thoại..."* kèm biểu tượng kính lúp.
    - Bộ lọc trạng thái: Dropdown lựa chọn (`Trạng thái: Tất cả`, `Đang hoạt động`, `Đã khóa`).
  - **Bảng dữ liệu (Data Table):**
    - Cột **Khách hàng:** Avatar chữ viết tắt hoặc ảnh đại diện, Họ tên in đậm, mã hội viên (ví dụ `CUS-2026-001`), email và số điện thoại.
    - Cột **Giới tính & Ngày sinh:** Thẻ hiển thị Nam/Nữ và ngày sinh định dạng `DD/MM/YYYY`.
    - Cột **Địa chỉ:** Địa chỉ cư trú hoặc nơi ở của khách hàng.
    - Cột **Ngày tham gia:** Thời điểm đăng ký tài khoản.
    - Cột **Trạng thái:** Huy hiệu dạng viên thuốc (`Đang hoạt động` viền xanh ngọc, `Đã khóa` viền đỏ).
  - **Chân trang phân trang (Pagination Footer):**
    - Bên trái: Hiển thị khoảng bản ghi hiện tại trên tổng số khách hàng.
    - Bên phải: Nút điều hướng trang (`Trước`, `Trang X / Y`, `Sau`).

---

## 3.60.1.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `page` | Integer | Optional, `>= 1`, Default: `1` | Số thứ tự trang cần truy xuất dữ liệu |
| `limit` | Integer | Optional, `1 <= limit <= 50`, Default: `10` | Số lượng khách hàng hiển thị tối đa trên một trang |
| `search` | String | Optional, Max: 100 ký tự | Chuỗi từ khóa tìm kiếm theo tên, mã, email hoặc SĐT |
| `status` | String | Optional, Giá trị: `ALL`, `ACTIVE`, `LOCKED` | Bộ lọc theo trạng thái tài khoản hoạt động |
| `sortBy` | String | Optional, Giá trị: `createdAt`, `fullName`, `customerCode` | Tiêu chí trường sắp xếp |
| `sortOrder` | String | Optional, Giá trị: `asc`, `desc`, Default: `desc` | Chiều sắp xếp dữ liệu |

### Output Data

| Data Name | Type | Format/Example | Description |
| :--- | :--- | :--- | :--- |
| `statusCode` | Integer | `200` | Mã trạng thái phản hồi HTTP |
| `message` | String | `"Truy xuất danh sách khách hàng thành công."` | Thông điệp thông báo kết quả |
| `data` | Array | `CustomerListItemDto[]` | Danh sách thông tin hồ sơ khách hàng |
| `meta` | Object | `{ total: 20, page: 1, limit: 10, totalPages: 2 }` | Dữ liệu điều khiển phân trang |
| `summaryStats`| Object | `{ total: 20, active: 18, locked: 2 }` | Thống kê số lượng theo trạng thái |

---

## 3.60.1.4 Processing Logic & Security

1. **Authentication & Authorization:**
   - Yêu cầu xác thực JWT qua `JwtAuthGuard`.
   - Kiểm tra vai trò của người yêu cầu (`ADMIN`, `SYSTEM_ADMIN`, `MANAGER`, `STAFF`) qua `RolesGuard`.
2. **Data Filtering & Search:**
   - Xử lý tìm kiếm không phân biệt hoa thường (`mode: 'insensitive'`) trên các trường họ tên, mã hội viên, email và số điện thoại.
   - Lọc theo enum `account_status_enum` nếu tham số `status` hợp lệ và khác `ALL`.
3. **Information Hiding:**
   - Áp dụng triệt để nguyên tắc che giấu dữ liệu bí mật: Trường `passwordHash` bị loại bỏ hoàn toàn trong câu truy vấn Prisma `select`.

---

## Business Rules

**Applicable Business Rules:** BR-083, BR-084

- **BR-083 (Data Privacy (GDPR)):** Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa.
- **BR-084 (Membership Pricing):** Việc điều chỉnh giá gói tập gym chỉ áp dụng cho các giao dịch mua mới; các gói hội viên đang chạy giữ nguyên theo giá hợp đồng cũ.
