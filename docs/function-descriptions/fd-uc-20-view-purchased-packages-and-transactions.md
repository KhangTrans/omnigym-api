# 3.20 Function: View Purchased Packages & Transactions List (UC-20)

## 3.20.1 Function Description

- **Interface:** Mobile Web / Client Portal Interface (Customer Dedicated Page `/lich-su-giao-dich`, Customer Profile `/profile` Membership Tab, and Mobile Menu).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu tra cứu danh sách gói dịch vụ và các giao dịch tài chính từ Hội viên (`Customer`).
  - Tiếp nhận và xác thực JWT Access Token từ HTTP Authorization Header để trích xuất `userId` (mã định danh tài khoản khách hàng).
  - Tiếp nhận các tiêu chí tìm kiếm và lọc dữ liệu từ Query Parameters:
    - `type`: Lọc theo phân loại gói (`ALL`, `MEMBERSHIP`, `PT`).
    - `status`: Lọc theo trạng thái hợp đồng (`ALL`, `ACTIVE`, `EXPIRED`, `PENDING`, `CANCELLED`).
    - `search`: Từ khóa tìm kiếm theo tên gói tập, mã hóa đơn (`INV-...`) hoặc tên huấn luyện viên phụ trách.
  - Tự động thực thi nghiệp vụ đối soát thời hạn: cập nhật trạng thái các gói tập đang `ACTIVE` có ngày kết thúc nhỏ hơn thời điểm hiện tại (`end_date < now`) chuyển sang `EXPIRED`.
  - Truy vấn cơ sở dữ liệu bảng `customer_packages` kết hợp bảng `packages`, `trainers`, `payment_transactions` và `workout_sessions`:
    - Tính toán số buổi đã tập: `usedSessions = total_sessions - remaining_sessions` (đối với gói PT).
    - Tính toán tỷ lệ phần trăm hoàn thành buổi tập: `sessionProgressPercent`.
    - Tính toán số ngày hiệu lực còn lại: `daysRemaining`.
    - Thiết lập cờ cảnh báo gói sắp hết hạn: `isExpiringSoon` khi số ngày còn lại $\le 7$ ngày.
    - Trích xuất thông tin giao dịch thanh toán: mã hóa đơn (`invoice_code`), số tiền thanh toán, phương thức (`PAYOS`, `VNPAY`, `CASH`), thời gian giao dịch và trạng thái thanh toán (`PAID`, `PENDING`, `REFUNDED`).
  - Tổng hợp các chỉ số KPI thống kê tài chính & dịch vụ cá nhân:
    - `totalPurchased`: Tổng số giao dịch gói tập đã mua.
    - `activeCount`: Số lượng gói dịch vụ đang có hiệu lực sử dụng.
    - `hasActiveMembership`: Cờ xác nhận đã có thẻ hội viên đang hoạt động.
    - `hasActivePtPackage`: Cờ xác nhận có gói huấn luyện viên đang hoạt động.
    - `totalRemainingPtSessions`: Tổng số buổi tập PT 1:1 còn lại chưa sử dụng.
    - `totalSpent`: Tổng số tiền đã thanh toán cho các dịch vụ phòng tập.
  - Đóng gói dữ liệu thành payload chuẩn và trả về mã phản hồi HTTP `200 OK`.

---

## 3.20.2 Screen Layout

*Figure 3.20: Customer Purchased Packages & Transactions List Screen Layout*

Giao diện tra cứu danh sách gói dịch vụ và giao dịch tài chính cá nhân gồm các khối chức năng chính:
- **Thanh tiêu đề & Điều hướng (Header & Breadcrumbs):**
  - Đường dẫn: *Trang chủ > Hồ sơ hội viên > Lịch sử giao dịch & Gói đã mua*.
  - Tiêu đề: *"Lịch Sử Giao Dịch & Gói Dịch Vụ (UC-20)"*.
  - Chú thích: *"Tra cứu toàn diện các gói thẻ hội viên, gói huấn luyện viên 1:1 đã mua kèm số buổi còn lại, thời hạn hiệu lực, mã hóa đơn điện tử và trạng thái thanh toán."*
  - Nút *"Mua thêm gói tập"* dẫn tới Cửa hàng gói tập `/goi-tap`.
- **Hàng thẻ chỉ số tổng quan (KPI Summary Cards):**
  - *Gói đang kích hoạt:* Số gói tập đang ở trạng thái ACTIVE kèm thông báo thẻ gym.
  - *Buổi PT còn lại:* Tổng số buổi huấn luyện viên 1:1 chưa sử dụng kèm giáo án.
  - *Tổng chi tiêu:* Tổng số tiền (VND) khách hàng đã thanh toán thành công.
  - *Tổng giao dịch:* Toàn bộ số lượng hợp đồng/giao dịch từ trước đến nay.
- **Thanh công cụ & Bộ lọc (Toolbar & Filter Bar):**
  - Tiêu đề danh sách: *"Danh Sách Giao Dịch & Gói Đã Mua"* kèm badge tổng số lượng.
  - Nút *"Làm mới dữ liệu"* thời gian thực.
  - Ô tìm kiếm nhanh: Tìm kiếm theo mã hóa đơn, tên gói dịch vụ, tên HLV.
  - Dropdown lọc loại gói: *Tất cả loại gói, Thẻ Hội Viên, Gói PT 1:1*.
  - Dropdown lọc trạng thái: *Tất cả trạng thái, Đang hoạt động, Chờ thanh toán, Đã hết hạn, Đã hủy*.
- **Bảng danh sách Gói dịch vụ & Giao dịch (Unified Package & Transaction Table):**
  - Bảng dữ liệu hỗ trợ thanh cuộn ngang mượt mà trên mobile (`overflow-x-auto min-w-[900px]`), gồm 7 cột chuẩn:
  - *Cột 1 - Mã HĐ & Ngày GD:* Mã hóa đơn điện tử (`INV-...`) kèm nút sao chép nhanh và thời gian thanh toán/bắt đầu.
  - *Cột 2 - Gói Dịch Vụ:* Badge phân loại Thẻ Hội Viên (Xanh lá) hoặc Gói PT 1:1 (Tím), tên gói tập, họ tên và chuyên môn của HLV (đối với gói PT).
  - *Cột 3 - Số Buổi Còn Lại:* Đối với gói PT: Số buổi còn lại / Tổng số buổi, thanh progress bar trực quan, số buổi đã tập; Đối với thẻ hội viên: Hiển thị "Không giới hạn".
  - *Cột 4 - Hạn Sử Dụng:* Ngày bắt đầu $\rightarrow$ ngày kết thúc, đếm ngược số ngày còn lại, cảnh báo sắp hết hạn (nếu $\le 7$ ngày) hoặc trạng thái đã hết hạn.
  - *Cột 5 - Số Tiền:* Số tiền thanh toán thực tế (VND) và cổng thanh toán (`PayOS`).
  - *Cột 6 - Trạng Thái:* Badge trạng thái thanh toán và hợp đồng: *Đã thanh toán* (Xanh lá), *Chờ thanh toán* (Vàng hổ phách), *Đã hết hạn* (Xám), *Đã hủy* (Đỏ/Xám).
  - *Cột 7 - Thao Tác:*
    - Đơn PENDING: Nút *"Thanh toán"* (mở cổng PayOS).
    - Gói đã hết hạn / sắp hết hạn: Nút *"Gia hạn"* điều hướng sang `/goi-tap`.

---

## 3.20.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `Authorization` (Header, Required) | `String` | Bearer Token chứa JWT Access Token của khách hàng |
| `type` (Query, Optional) | `String` | Lọc phân loại gói: `ALL`, `MEMBERSHIP`, `PT` |
| `status` (Query, Optional) | `String` | Lọc trạng thái: `ALL`, `ACTIVE`, `EXPIRED`, `PENDING`, `CANCELLED` |
| `search` (Query, Optional) | `String` | Từ khóa tìm kiếm theo tên gói, mã hóa đơn hoặc HLV |

### Validation Rules

- **Xác thực quyền truy cập (Authentication):** Bắt buộc Bearer Token hợp lệ của vai trò Customer. Thiếu hoặc token hết hạn $\rightarrow$ trả về HTTP `401 Unauthorized` (EX-01).
- **Quyền sở hữu:** Khách hàng chỉ có quyền xem danh sách và hợp đồng thuộc chính tài khoản của mình.

### Output Data

#### Danh sách gói tập & giao dịch đã mua (`GET /api/payments/my-purchased-packages`)

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `summary.totalPurchased` | `Integer` | Tổng số giao dịch gói tập đã mua |
| `summary.activeCount` | `Integer` | Số gói tập đang kích hoạt hoạt động |
| `summary.hasActiveMembership` | `Boolean` | Cờ xác nhận đang có thẻ hội viên hoạt động |
| `summary.hasActivePtPackage` | `Boolean` | Cờ xác nhận đang có gói PT hoạt động |
| `summary.totalRemainingPtSessions` | `Integer` | Tổng số buổi PT còn lại |
| `summary.totalSpent` | `Number` | Tổng số tiền đã thanh toán (VND) |
| `packages[].id` | `UUID` | Mã định danh hợp đồng gói (`cpkg_id`) |
| `packages[].packageName` | `String` | Tên gói dịch vụ |
| `packages[].packageType` | `String` | Phân loại: `MEMBERSHIP` hoặc `PT` |
| `packages[].actualPrice` | `Number` | Đơn giá thanh toán thực tế (VND) |
| `packages[].startDate` | `String` | Ngày bắt đầu có hiệu lực (ISO 8601) |
| `packages[].endDate` | `String` | Ngày kết thúc hiệu lực (ISO 8601) |
| `packages[].totalSessions` | `Integer` | Tổng số buổi tập (gói PT) |
| `packages[].remainingSessions` | `Integer` | Số buổi tập còn lại (gói PT) |
| `packages[].usedSessions` | `Integer` | Số buổi tập đã hoàn thành |
| `packages[].sessionProgressPercent` | `Integer` | Phần trăm tiến độ hoàn thành các buổi tập |
| `packages[].status` | `String` | Trạng thái: `ACTIVE`, `PENDING`, `EXPIRED`, `CANCELLED` |
| `packages[].isExpired` | `Boolean` | Cờ xác nhận gói đã hết hạn |
| `packages[].daysRemaining` | `Integer` | Số ngày hiệu lực còn lại |
| `packages[].isExpiringSoon` | `Boolean` | Cờ cảnh báo sắp hết hạn ($\le 7$ ngày) |
| `packages[].trainer` | `Object` | Thông tin HLV phụ trách (ID, Họ tên, Chuyên môn, Ảnh) |
| `packages[].latestInvoice` | `Object` | Mã hóa đơn, Số tiền, Trạng thái, Cổng thanh toán, Thời gian GD |
