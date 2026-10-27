# 3.59.3 Function: View Manager List

## 3.59.3.1 Function Description

- **Primary Actor:** Admin (SystemAdmin)
- **Interface:** 
  - Giao diện Quản trị OmniGym Management (`/admin/managers`): Trang quản lý danh sách đội ngũ Quản lý đang phụ trách điều hành tại phòng gym. Màn hình thể hiện theo phong cách card khép kín đồng nhất của OmniGym Management, hiển thị đầy đủ thông tin nhân sự điều hành, phạm vi phụ trách, ngày bổ nhiệm và trạng thái hoạt động.
- **Data Processing Overview:**
  - Tiếp nhận và giải mã Access Token (JWT Bearer Token) trong `Authorization` header của yêu cầu từ người dùng thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` và `@Roles(Role.SYSTEM_ADMIN)`: Kiểm tra vai trò của người yêu cầu (`BR-081`, `BR-083`: Chỉ duy nhất Quản trị viên hệ thống có quyền truy xuất danh sách nhân sự cấp quản lý). Nếu người dùng có vai trò khác (`MANAGER`, `STAFF`, `TRAINER`, `CUSTOMER`, `GUEST`), từ chối yêu cầu và trả về lỗi `403 Forbidden` (`EX-01`).
  - Tiếp nhận các tham số tìm kiếm, lọc và phân trang từ Query Parameters thông qua `ValidationPipe`:
    - `search`: Từ khóa tìm kiếm chuỗi con (không phân biệt hoa thường) theo họ tên (`fullName`), email, số điện thoại (`phone`) hoặc mã quản lý (`managerCode`).
    - `status`: Lọc theo trạng thái tài khoản quản lý (`ACTIVE`, `LOCKED`, hoặc `ALL`).
    - `page`: Số thứ tự trang hiện tại (mặc định là `1`, giá trị nguyên dương `>= 1`).
    - `limit`: Số lượng bản ghi trên một trang (mặc định là `10`, tối đa `50` để chống DoS và quá tải máy chủ).
  - Thực thi truy vấn cơ sở dữ liệu (Prisma Service) kết hợp giữa bảng `Manager` và bảng `Account` theo quan hệ kế thừa ISA (`Manager.mgr_id = Account.acc_id`):
    - Trích xuất các trường thông tin: `mgr_id`, `fullName`, `managerCode` từ bảng `Manager`.
    - Trích xuất các trường thông tin: `email`, `phone`, `avatarUrl`, `status`, `createdAt` từ bảng `Account`.
    - Gán thông tin phạm vi phụ trách công tác (`scope`).
  - Kiểm soát an toàn và che giấu dữ liệu nhạy cảm (`BR-083`, `BR-STF-04`): TUYỆT ĐỐI KHÔNG xuất trường `passwordHash` trong đối tượng phản hồi.
  - Tính toán các chỉ số thống kê tổng quan (Summary KPI Stats): Tổng số quản lý, số quản lý đang làm việc (`ACTIVE`), số quản lý đã bị khóa (`LOCKED`).
  - Trả về đối tượng JSON tiêu chuẩn bao gồm: `data` (mảng danh sách quản lý), `meta` (thông tin phân trang: `total`, `page`, `limit`, `totalPages`) và `summaryStats` (thống kê tổng quan).

---

## 3.59.3.2 Screen Layout

*Figure 59.3: Màn hình Danh Sách Quản Lý (Manager List Page)*

Giao diện được thiết kế theo phong cách tối giản, tinh tế của OmniGym Management (dựa trên chuẩn pixel-perfect-replica), đóng gói toàn bộ bảng điều khiển trong một khối thẻ thống nhất (`card-surface`):

- **Tiêu đề trang (Page Header):**
  - **Đường dẫn điều hướng (Breadcrumbs):** `Quản trị hệ thống > Danh sách quản lý`.
  - **Tiêu đề chính:** *"Danh sách quản lý"*.
  - **Nút "Tạo tài khoản quản lý" (Create Manager Button):** Nút màu xanh ngọc nổi bật góc phải (`+ Tạo tài khoản quản lý`), kích hoạt mở chức năng tạo tài khoản quản lý mới (`UC-59.1`).

- **Khối Thẻ Dữ Liệu Bảng (DataTable Card):**
  - **Thanh công cụ Toolbar trên đầu bảng:**
    - **Ô tìm kiếm:** *"Tìm quản lý..."* với biểu tượng kính lúp trải dài toàn bộ chiều ngang thanh toolbar.
  - **Bảng dữ liệu (Data Table):**
    - Cột **Quản lý:** Hiển thị Avatar tròn chữ viết tắt, Họ và tên in đậm màu ngọc lục bảo kèm icon sắp xếp.
    - Cột **Email:** Địa chỉ email công tác chính thức của quản lý.
    - Cột **Phạm vi phụ trách:** Lĩnh vực điều hành (ví dụ: *"Vận hành chung, tài chính"*, *"Nhân sự, huấn luyện viên"*...).
    - Cột **Ngày tạo:** Ngày bổ nhiệm / kích hoạt tài khoản trong hệ thống kèm icon sắp xếp.
    - Cột **Trạng thái:** Huy hiệu dạng viên thuốc (`Đang hoạt động` màu xanh lá, `Chưa xác minh` màu vàng, `Đã khóa` màu xám).
    - Cột **Thao tác:** Nút **Sửa** (icon bút chì `Pencil`) để mở modal cập nhật hồ sơ quản lý (`UC-59.2`).
  - **Chân trang phân trang (Pagination Footer):**
    - Bên trái: Hiển thị số lượng bản ghi hiện hành (ví dụ: *"Hiển thị 3 / 3 bản ghi"*).
    - Bên phải: Cụm điều khiển trang gồm nút *"Trước"*, nhãn *"Trang 1 / 1"*, và nút *"Sau"*.

---

## 3.59.3.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `page` | Integer | Optional, `>= 1`, Default: `1` | Số thứ tự trang cần truy xuất dữ liệu |
| `limit` | Integer | Optional, `1 <= limit <= 50`, Default: `10` | Số lượng bản ghi quản lý tối đa trên một trang |
| `search` | String | Optional, Max 100 ký tự | Từ khóa tìm kiếm chuỗi con theo `fullName`, `email`, `phone`, `managerCode` |
| `status` | String (Enum) | Optional, Enum: `ACTIVE`, `LOCKED`, `ALL` | Bộ lọc theo trạng thái tài khoản của quản lý |
| `sortBy` | String | Optional, Enum: `createdAt`, `fullName`, `managerCode` | Trường dữ liệu dùng để sắp xếp danh sách (mặc định: `createdAt`) |
| `sortOrder` | String | Optional, Enum: `asc`, `desc` (mặc định: `desc`) | Thứ tự sắp xếp tăng dần hoặc giảm dần |

---

### Validation Rules

- **Quy tắc phân quyền quản trị (BR-081, BR-083):** Chỉ tài khoản mang vai trò `SYSTEM_ADMIN` mới có quyền xem danh sách quản lý. Mọi vai trò khác bị từ chối với mã lỗi `403 Forbidden` (`EX-01`).
- **Quy tắc giới hạn phân trang an toàn:** Tham số `page` phải là số nguyên dương `>= 1`. Tham số `limit` từ `1` đến `50`. Mọi giá trị vượt quá giới hạn sẽ tự động chuẩn hóa về ngưỡng an toàn.
- **Quy tắc bảo mật thông tin (BR-083, BR-STF-04):** Trường mật khẩu băm `passwordHash` bắt buộc phải được loại bỏ khỏi đối tượng trả về trước khi phản hồi về Client.
- **Quy tắc mô hình Single Gym:** Toàn bộ nhân sự quản lý trực thuộc duy nhất cơ sở OmniGym độc lập, không có phân tách chi nhánh.

---

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Integer | Mã trạng thái HTTP phản hồi (chuẩn `200 OK`) |
| `message` | String | Thông báo kết quả truy xuất (ví dụ: *"Truy xuất danh sách quản lý thành công."*) |
| `data` | Array | Mảng chứa danh sách các đối tượng quản lý thỏa mãn điều kiện lọc |
| `data[].mgr_id` | UUID | Khóa chính của quản lý trong bảng `Manager` (đồng thời là `Account.acc_id`) |
| `data[].managerCode` | String | Mã định danh công vụ của quản lý (ví dụ: `MGR-2026-001`) |
| `data[].fullName` | String | Họ và tên đầy đủ của quản lý |
| `data[].email` | String | Địa chỉ email công vụ của quản lý |
| `data[].phone` | String / Null | Số điện thoại liên lạc của quản lý |
| `data[].avatarUrl` | String / Null | Đường dẫn hình ảnh đại diện |
| `data[].scope` | String | Phạm vi phụ trách công việc |
| `data[].status` | Enum | Trạng thái tài khoản (`ACTIVE`, `LOCKED`) |
| `data[].createdAt` | ISO DateTime | Ngày bổ nhiệm / khởi tạo tài khoản |
| `meta.total` | Integer | Tổng số lượng bản ghi quản lý thỏa mãn điều kiện lọc |
| `meta.page` | Integer | Trang hiện tại |
| `meta.limit` | Integer | Số lượng bản ghi trên một trang |
| `meta.totalPages` | Integer | Tổng số trang kết quả |
| `summaryStats.total` | Integer | Tổng số tài khoản quản lý |
| `summaryStats.active` | Integer | Số lượng quản lý đang hoạt động (`ACTIVE`) |
| `summaryStats.locked` | Integer | Số lượng quản lý đang bị khóa (`LOCKED`) |

---

## Business Rules

**Applicable Business Rules:** BR-082, BR-083

- **BR-082 (User Administration):** Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym.

- **BR-083 (Data Privacy (GDPR)):** Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa.
