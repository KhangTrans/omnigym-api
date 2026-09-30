# 3.53.1 Function: View Membership Package List (UC-53.1)

## 3.53.1.1 Function Description

- **Interface:** Web Management Dashboard - Admin & Staff Membership Package Management (`/admin/memberships`)
- **Data Processing Overview:**
  - Người dùng có thẩm quyền (Staff, Manager, hoặc Admin) truy cập vào phân hệ Quản lý gói thẻ hội viên tại đường dẫn `/admin/memberships`.
  - Giao diện Client Component (`AdminMembershipsPage`) tự động gửi yêu cầu `GET /api/packages/membership` kèm các tham số truy vấn (từ khóa tìm kiếm `search`, lọc theo trạng thái mở bán `isActive`, phân trang `page`, `limit`) thông qua Next.js Route Handler Proxy chuyển tiếp tới Backend NestJS API (`PackagesController.getMembershipPackages`).
  - Phía Backend:
    - Tiếp nhận Query DTO (`MembershipPackageQueryDto`), xử lý chuẩn hóa giá trị `page`, `limit`, `skip`.
    - Tạo bộ lọc điều kiện `where`: cố định loại gói là `MEMBERSHIP`, tìm kiếm không phân biệt hoa thường theo tên gói (`mode: 'insensitive'`), và lọc cờ trạng thái `isActive`.
    - Gọi truy vấn đồng thời qua Prisma ORM:
      - `prisma.package.findMany`: lấy danh sách các bản ghi gói thẻ, kèm quan hệ `customer_packages` (đếm số lượng hợp đồng đã bán và số lượng hợp đồng đang hiệu lực `ACTIVE`).
      - `prisma.package.count`: đếm tổng số bản ghi thỏa mãn điều kiện phục vụ phân trang.
    - Tính toán thống kê cho từng gói: `soldCount` (tổng hợp đồng đã bán) và `activeCount` (tổng hợp đồng đang hoạt động).
    - Trả về mã phản hồi HTTP `200 OK` kèm mảng danh sách gói tập và metadata phân trang (`totalItems`, `totalPages`, `currentPage`, `limit`).
  - Phía Frontend:
    - Nhận dữ liệu và cập nhật danh sách hiển thị lên bảng dữ liệu (Data Table) gồm các cột: Tên gói, Phân loại, Giá niêm yết (VNĐ), Thời hạn sử dụng, Số buổi tập, Số lượng đã bán, Số lượng đang hiệu lực, Trạng thái (Đang bán / Ngừng bán), và Cột thao tác.
    - Nếu danh sách rỗng (`totalItems = 0` hoặc kết quả tìm kiếm không khớp), hiển thị trạng thái rỗng (**EX-01: Empty State**).
    - Hỗ trợ xem chi tiết gói (nhấp vào tên gói hoặc nút Xem chi tiết) và chỉnh sửa gói (nếu là Admin).

---

## 3.53.1.2 Screen Layout

*Figure 53.1: Admin Dashboard - Membership Package List Table*

Màn hình quản lý danh sách gói hội viên được thiết kế theo phong cách Dark Mode hiện đại:

- **Thanh điều hướng phân cấp (Breadcrumbs):**
  - Đường dẫn: *Quản trị hệ thống › Danh sách gói hội viên*.
- **Tiêu đề trang & Nút hành động chính (Header Bar):**
  - Tiêu đề: *"Danh sách gói hội viên"*.
  - Nút *"+ Tạo gói hội viên"* (Primary Button): Mở popup tạo mới gói thẻ (hiển thị cho Admin).
- **Thanh công cụ tìm kiếm và bộ lọc (Search & Filter Bar):**
  - **Ô tìm kiếm (Search Input):** Nhập từ khóa tên gói tập (hỗ trợ debounce 350ms).
  - **Dropdown trạng thái (Status Filter):** Lựa chọn *Trạng thái: Tất cả*, *Đang bán*, hoặc *Ngừng bán*.
- **Bảng dữ liệu gói thẻ hội viên (Data Table):**
  - **Tên gói:** Tên gói hiển thị màu xanh ngọc lục bảo nổi bật, hỗ trợ nhấp để mở nhanh modal chi tiết.
  - **Loại:** Tag hiển thị loại gói (*Gói hội viên*).
  - **Giá:** Giá niêm yết định dạng số phân tách hàng nghìn (ví dụ: *600.000 VNĐ*).
  - **Thời hạn:** Thời hạn quy đổi trực quan theo tháng/ngày (ví dụ: *1 tháng*, *3 tháng*, *6 tháng*, *12 tháng*).
  - **Số buổi:** Hiển thị *Không giới hạn* hoặc số buổi cụ thể nếu có.
  - **Đã bán:** Số lượng thẻ/hợp đồng hội viên đã phát hành.
  - **Đang hiệu lực:** Số lượng hội viên đang có thẻ hoạt động.
  - **Trạng thái:** Badge màu xanh lá (*Đang bán*) hoặc xám (*Ngừng bán*).
  - **Thao tác (Action Buttons):**
    - Nút *Xem chi tiết* (Icon con mắt): Mở modal xem thông số kỹ thuật chi tiết của gói (UC-53.2).
    - Nút *Chỉnh sửa* (Icon cây bút): Mở modal chỉnh sửa gói (UC-53.4).
- **Thanh phân trang chân bảng (Pagination Footer):**
  - Hiển thị tổng số bản ghi: *Hiển thị X / Y bản ghi*.
  - Nút điều hướng trang: *Trang trước*, chỉ số trang hiện tại (*Trang X / Y*), và *Trang sau*.

---

## 3.53.1.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `search` (Query, Tùy chọn) | `String` | Từ khóa tìm kiếm theo tên gói thẻ hội viên |
| `isActive` (Query, Tùy chọn) | `String / Boolean` | Lọc theo trạng thái kinh doanh (`true`: Đang bán, `false`: Ngừng bán) |
| `page` (Query, Tùy chọn) | `Number` | Số thứ tự trang hiện tại (Mặc định: `1`, tối thiểu `1`) |
| `limit` (Query, Tùy chọn) | `Number` | Số lượng bản ghi trên một trang (Mặc định: `10`, tối đa `100`) |
| `sortBy` (Query, Tùy chọn) | `String` | Trường dữ liệu cần sắp xếp (Mặc định: `price`) |
| `sortOrder` (Query, Tùy chọn) | `String` | Thứ tự sắp xếp (`asc`: Tăng dần, `desc`: Giảm dần, mặc định: `asc`) |

### Validation Rules

- `search`: Chuỗi ký tự tùy chọn, được loại bỏ khoảng trắng thừa hai đầu (`trim`).
- `isActive`: Giá trị hợp lệ thuộc tập `['true', 'false', '']`.
- `page`: Phải là số nguyên dương $\ge 1$.
- `limit`: Phải là số nguyên dương từ $1$ đến $100$.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | `Number` | Mã trạng thái phản hồi HTTP (`200`) |
| `message` | `String` | Thông điệp thông báo kết quả truy xuất |
| `data` | `Array<MembershipPackage>` | Mảng danh sách các gói thẻ hội viên phù hợp |
| `data[].id` | `String (UUID)` | Mã định danh duy nhất của gói thẻ |
| `data[].name` | `String` | Tên gói thẻ hội viên |
| `data[].type` | `String` | Phân loại gói (`MEMBERSHIP`) |
| `data[].price` | `Decimal / String` | Mức giá niêm yết (VNĐ) |
| `data[].durationDays` | `Number` | Thời hạn hiệu lực tính theo ngày |
| `data[].totalSessions` | `Number` | Số buổi tập (0: không giới hạn) |
| `data[].isActive` | `Boolean` | Cờ trạng thái kinh doanh |
| `data[].soldCount` | `Number` | Tổng số lượng hợp đồng đã bán ra |
| `data[].activeCount` | `Number` | Số lượng hợp đồng đang có hiệu lực hoạt động |
| `pagination` | `Object` | Thông tin phân trang |
| `pagination.totalItems` | `Number` | Tổng số lượng bản ghi gói thỏa mãn điều kiện |
| `pagination.totalPages` | `Number` | Tổng số trang |
| `pagination.currentPage` | `Number` | Trang hiện tại đang truy vấn |
| `pagination.limit` | `Number` | Giới hạn số bản ghi mỗi trang |
