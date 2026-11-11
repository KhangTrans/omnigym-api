# 3.58.1 Function: View Refund Request List (Manager)

## 3.58.1.1 Function Description

- **Interface:** Manager Web Portal - Financial & Refund Management Dashboard (`/manager/refunds`)
- **Data Processing Overview:**
  - Quản lý truy cập trang Quản lý đơn hoàn tiền.
  - Client gửi yêu cầu HTTP `GET /api/payments/refund-requests` kèm theo tham số phân trang (`page`, `limit`), bộ lọc trạng thái (`status`: `PENDING`, `APPROVED`, `REJECTED`, `PROCESSED`, `ALL`) và từ khóa tìm kiếm (`search`).
  - Backend NestJS xác thực token JWT, kiểm tra phân quyền người dùng thuộc vai trò `MANAGER` hoặc `ADMIN`.
  - Backend truy vấn bảng `refund_requests`, kết hợp (JOIN/Include) thông tin hội viên (`Customer`) và gói tập tương ứng (`customer_packages`).
  - Backend thực hiện đếm tổng số bản ghi phân trang và thống kê số lượng đơn theo từng trạng thái để làm dữ liệu cho KPI Cards.
  - Giao diện hiển thị các thẻ thống kê tổng quan và bảng danh sách đơn hoàn tiền kèm nút xem chi tiết hoặc xét duyệt.

## 3.58.1.2 Screen Layout

_Figure 58.1: Manager Refund Request Management Dashboard_

Bố cục giao diện trang quản lý gồm 3 khu vực chính:

- **Summary KPI Metric Cards (Hàng thẻ thống kê trên cùng):**
  - Thẻ 1: *Total Requests* - Tổng số đơn nộp từ trước đến nay.
  - Thẻ 2: *Pending Review* - Số đơn đang chờ duyệt (màu vàng cảnh báo, có badge đếm số lượng cần xử lý gấp).
  - Thẻ 3: *Manager Approved* - Số đơn Quản lý đã duyệt sơ bộ, đang chờ Admin giải ngân.
  - Thẻ 4: *Disbursed / Processed* - Số đơn đã hoàn tiền thành công vào tài khoản khách hàng.
  - Thẻ 5: *Rejected* - Số đơn đã bị từ chối kèm lý do.
- **Filter & Search Toolbar (Thanh công cụ lọc và tìm kiếm):**
  - Ô tìm kiếm (*Search Input*): Nhập mã hoàn tiền định dạng `RF-`, tên khách hàng hoặc số điện thoại.
  - Tab hoặc Dropdown chọn trạng thái (*Status Filter Tabs*): All, Pending, Approved, Processed, Rejected.
  - Nút làm mới dữ liệu (*Refresh Button*).
- **Refund Requests Data Table (Bảng dữ liệu trung tâm):**
  - Cột 1: *Refund Code* (Mã đơn định dạng `RF-YYMMDD-XXXX`).
  - Cột 2: *Customer* (Họ và tên, SĐT, Email).
  - Cột 3: *Package* (Tên gói tập và loại Membership/PT).
  - Cột 4: *Original Amount* (Giá gói ban đầu, định dạng VND).
  - Cột 5: *Admin Fee (15%)* (Số tiền trừ 15% phí hành chính, định dạng VND).
  - Cột 6: *Refund Amount* (Số tiền thực tế hoàn về tài khoản, định dạng VND).
  - Cột 7: *Submitted Date* (Ngày nộp đơn).
  - Cột 8: *Status Badge* (Huy hiệu trạng thái có màu sắc phân biệt).
  - Cột 9: *Actions* (Nút "Review" cho đơn Pending; nút "View Detail" cho các đơn khác).
- **Pagination Footer:** Thanh phân trang gồm chọn số bản ghi/trang (10, 20, 50), hiển thị tổng số kết quả và các nút trang trước/sau.

## 3.58.1.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `status` | Enum (Optional) | Lọc theo trạng thái đơn: `PENDING`, `APPROVED`, `REJECTED`, `PROCESSED` hoặc bỏ trống để lấy tất cả |
| `search` | String (Optional) | Từ khóa tìm kiếm theo mã đơn hoàn tiền, tên khách hàng hoặc SĐT |
| `page` | Integer (Optional) | Số thứ tự trang hiện tại (mặc định = 1) |
| `limit` | Integer (Optional) | Số bản ghi hiển thị trên mỗi trang (mặc định = 10, tối đa 50) |

### Validation Rules

- Xác thực phân quyền: Bắt buộc người dùng có phiên JWT hợp lệ với vai trò `MANAGER` hoặc `ADMIN`.
- Tham số `page` phải là số nguyên dương $\ge 1$.
- Tham số `limit` phải là số nguyên trong khoảng từ 1 đến 50.
- Tham số `status` phải thuộc các giá trị enum hợp lệ của `RefundStatus`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `items` | Array | Danh sách các bản ghi đơn hoàn tiền thỏa mãn điều kiện lọc |
| `items[].id` | UUID | Khóa chính của đơn hoàn tiền |
| `items[].refundCode` | String | Mã đơn hoàn tiền (`RF-YYMMDD-XXXX`) |
| `items[].customerName` | String | Họ và tên khách hàng đề nghị hoàn tiền |
| `items[].customerPhone` | String | Số điện thoại liên hệ của khách hàng |
| `items[].packageName` | String | Tên gói dịch vụ đã mua |
| `items[].packageType` | String | Phân loại gói (`MEMBERSHIP` hoặc `PT`) |
| `items[].originalAmount` | Number | Giá mua ban đầu (VND) |
| `items[].adminFeeAmount` | Number | Phí hành chính 15% khấu trừ (VND) |
| `items[].refundAmount` | Number | Tiền hoàn thực tế (VND) |
| `items[].status` | Enum | Trạng thái hiện tại của đơn |
| `items[].createdAt` | DateTime | Ngày nộp đơn |
| `total` | Integer | Tổng số bản ghi thỏa mãn điều kiện tìm kiếm/lọc |
| `page` | Integer | Trang hiện tại |
| `limit` | Integer | Số bản ghi mỗi trang |
| `stats` | Object | Thống kê số lượng đơn theo từng trạng thái (`total`, `pending`, `approved`, `processed`, `rejected`) |
