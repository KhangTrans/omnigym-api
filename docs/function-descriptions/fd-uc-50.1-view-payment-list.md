# 3.50.1 Function: View Payment List

## 3.50.1.1 Function Description

- **Primary Actor:** Nhân viên lễ tân (`Staff`), Quản lý phòng tập (`Manager`), Quản trị viên hệ thống (`Admin` / `SYSTEM_ADMIN`).
- **Interface:** Giao diện Quản trị OmniGym Management Dashboard (`/admin/payments`). Màn hình danh sách thanh toán được thiết kế phục vụ công tác tra cứu đối soát doanh thu, kiểm tra dòng tiền ca trực lễ tân và lịch sử thanh toán mua gói tập của hội viên.
- **Data Processing Overview:**
  - Tiếp nhận và xác thực mã định danh truy cập JWT Bearer Token trong header `Authorization` thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` với các vai trò được phép (`STAFF`, `MANAGER`, `SYSTEM_ADMIN`, `ADMIN`). Nếu người dùng thuộc các vai trò không hợp lệ (`TRAINER`, `CUSTOMER`, `GUEST`), từ chối yêu cầu và phản hồi mã lỗi `403 Forbidden`.
  - Tiếp nhận các tham số lọc, tìm kiếm và phân trang từ Query Parameters thông qua `ValidationPipe`:
    - `page`: Số thứ tự trang hiện tại (mặc định là `1`, giá trị nguyên dương `>= 1`).
    - `limit`: Số lượng bản ghi trên một trang (mặc định là `10`, tối đa `100` bản ghi để tối ưu hiệu năng).
    - `search`: Từ khóa tìm kiếm không phân biệt hoa thường (`mode: 'insensitive'`) theo mã hóa đơn (`invoice_code`), mã tham chiếu (`transaction_ref`), họ tên khách hàng (`fullName`), mã hội viên (`customerCode`) hoặc tên gói dịch vụ (`name`).
    - `paymentMethod`: Lọc theo phương thức thanh toán (`ALL`, `CASH`, `PAYOS`, `VNPAY`).
    - `status`: Lọc theo trạng thái giao dịch (`ALL`, `PAID`, `PENDING`, `REFUNDED`).
    - `startDate` & `endDate`: Lọc theo khoảng ngày giao dịch (`payment_time`) phục vụ đối soát ca trực lễ tân.
  - Truy vấn dữ liệu thực tế từ cơ sở dữ liệu quan hệ PostgreSQL thông qua `PaymentService` và Prisma ORM:
    - Truy vấn bảng `payment_transactions` kết hợp `include` quan hệ đa cấp: `customer_packages -> customers (accounts)`, `customer_packages -> packages`.
    - Áp dụng các điều kiện lọc linh hoạt theo `where` clause.
    - Sắp xếp mặc định theo thời gian thanh toán mới nhất (`payment_time: 'desc'`).
  - Tính toán các chỉ số thống kê tổng hợp (PaymentSummaryStats) cho tập kết quả đang lọc:
    - Tổng số giao dịch (`totalTransactions`).
    - Tổng doanh thu thực thu các giao dịch đã thanh toán thành công (`totalRevenue` với `status = 'PAID'`).
    - Số lượng giao dịch thu tiền mặt (`cashCount`).
    - Số lượng giao dịch trực tuyến qua cổng PayOS và VNPay (`onlineCount`).
    - Số lượng giao dịch theo từng trạng thái (`paidCount`, `pendingCount`, `refundedCount`).
  - Đóng gói dữ liệu thành `PaymentListResponseDto` gồm danh sách giao dịch `data`, thông tin phân trang `pagination` và chỉ số tóm tắt `summary`, phản hồi mã HTTP `200 OK`.
  - Frontend render bảng dữ liệu trực quan bằng `DataTable` chuẩn Design System nền tối GymCore (`#070b13`, panels `#0c1424`), hoàn toàn không sử dụng mock data.
  - Xử lý các trạng thái giao diện: Loading Skeleton khi nạp dữ liệu, Empty State khi không tìm thấy kết quả và Error Alert khi gặp sự cố mạng/máy chủ.

---

## 3.50.1.2 Screen Layout

*Figure 50.1: Màn hình Danh Sách Giao Dịch Thanh Toán (Payment Transaction List Screen)*

Màn hình được thiết kế theo phong cách Dark Theme đồng bộ của OmniGym Management Dashboard:

- **Tiêu đề trang (Page Header):**
  - **Đường dẫn (Breadcrumbs):** `Tài chính & Vận hành > Danh sách thanh toán`.
  - **Tiêu đề chính:** *"Danh sách giao dịch thanh toán"*.
  - **Mô tả chức năng:** Theo dõi và đối soát toàn bộ các khoản thu tiền mua gói thẻ hội viên và gói PT của phòng gym theo ca trực và ngày giao dịch.
  - **Nút hành động:** Nút *"Làm mới danh sách"* kèm biểu tượng xoay để đồng bộ lại dữ liệu tức thì.

- **Thẻ thống kê tổng quan (Payment Summary Cards):**
  - **Card 1: Tổng số giao dịch:** Hiển thị tổng số giao dịch trong bộ lọc, chi tiết số giao dịch thành công và đang chờ (Icon Receipt màu xanh dương).
  - **Card 2: Doanh thu thực thu:** Tổng số tiền thu thực tế từ các đơn đã thanh toán thành công (định dạng chuẩn VNĐ, màu chữ ngọc lục bảo emerald sáng, icon DollarSign).
  - **Card 3: Giao dịch tiền mặt:** Số lượng giao dịch thu trực tiếp bằng tiền mặt tại quầy lễ tân (icon Banknote màu vàng hổ phách).

- **Thanh công cụ lọc nâng cao (Payment Filter Bar):**
  - **Hàng 1: Tìm kiếm & Dropdown bộ lọc:**
    - Ô tìm kiếm: Nhập mã hóa đơn, họ tên khách hàng hoặc mã hội viên kèm biểu tượng kính lúp.
    - Bộ lọc phương thức: Dropdown chọn phương thức thanh toán (`Tất cả phương thức`, `Tiền mặt tại quầy (CASH)`, `Cổng thanh toán PayOS`, `Cổng quét mã VNPay`).
    - Bộ lọc trạng thái: Dropdown chọn trạng thái (`Tất cả trạng thái`, `Đã thanh toán thành công`, `Chờ thanh toán`, `Đã hoàn tiền`).
  - **Hàng 2: Bộ chọn khoảng ngày & Thao tác:**
    - Bộ chọn ngày: Ô chọn *"Từ ngày"* (`startDate`) và *"Đến ngày"* (`endDate`).
    - Nút chọn nhanh: Nút *"Hôm nay"*, *"Tuần này"*, *"Tháng này"* (tự động áp dụng bộ lọc tức thời).
    - Nút *"Đặt lại bộ lọc"* (hiển thị khi có bộ lọc đang kích hoạt để đưa về trạng thái mặc định ban đầu).

- **Bảng dữ liệu giao dịch (Payment Transactions Table):**
  - **Cột Mã hóa đơn:** Hiển thị mã hóa đơn dạng monospace nổi bật (ví dụ: `INV-1718000`), kèm mã tham chiếu cổng thanh toán (`transaction_ref`) nếu có.
  - **Cột Khách hàng:** Họ tên đầy đủ khách hàng in đậm, kèm mã hội viên (`customerCode`) và số điện thoại liên hệ.
  - **Cột Gói dịch vụ:** Tên gói tập kèm huy hiệu phân loại gói (`Thẻ hội viên` màu xanh hoặc `Huấn luyện viên (PT)` màu tím).
  - **Cột Số tiền thu:** Giá trị tiền thanh toán định dạng chuẩn VNĐ (ví dụ: `1.500.000 ₫`) màu xanh ngọc lục bảo.
  - **Cột Phương thức:** Huy hiệu trực quan nhận diện phương thức (`Tiền mặt` màu hổ phách, `PayOS` màu lục lam, `VNPay` màu xanh dương).
  - **Cột Thời gian thu:** Ngày và giờ thực hiện thanh toán định dạng `DD/MM/YYYY HH:mm`.
  - **Cột Trạng thái:** Huy hiệu trạng thái giao dịch (`Đã thanh toán` màu xanh ngọc, `Chờ thanh toán` màu vàng hổ phách nhấp nháy, `Đã hoàn tiền` màu đỏ hồng).

- **Thanh điều hướng phân trang (Pagination Footer):**
  - Hiển thị vị trí bản ghi hiện tại trên tổng số giao dịch (ví dụ: *"Hiển thị 1 - 10 trên tổng số 45 giao dịch"*).
  - Điều hướng trang: Hiển thị trang hiện tại trên tổng số trang, kèm nút *"Trước"* và *"Sau"*.

- **Trạng thái giao diện phản hồi (UI States):**
  - **Loading State:** Khung xương mờ (Skeleton rows) nhấp nháy trong lúc tải dữ liệu.
  - **Empty State:** Thông báo thân thiện *"Không có giao dịch thanh toán nào phù hợp với bộ lọc"*.
  - **Error Alert:** Hộp cảnh báo lỗi màu đỏ kèm nút *"Thử lại"* nếu máy chủ gặp sự cố hoặc mất kết nối.

---

## 3.50.1.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `page` | Integer | Optional, `>= 1`, Mặc định: `1` | Số thứ tự trang cần truy xuất dữ liệu |
| `limit` | Integer | Optional, `1 <= limit <= 100`, Mặc định: `10` | Số lượng giao dịch tối đa hiển thị trên một trang |
| `search` | String | Optional | Chuỗi từ khóa tìm kiếm theo mã hóa đơn, họ tên hoặc mã khách hàng |
| `paymentMethod` | Enum | Optional, Giá trị: `ALL`, `CASH`, `PAYOS`, `VNPAY` | Bộ lọc theo phương thức thanh toán |
| `status` | Enum | Optional, Giá trị: `ALL`, `PAID`, `PENDING`, `REFUNDED` | Bộ lọc theo trạng thái kết quả giao dịch |
| `startDate` | DateString | Optional, Định dạng `YYYY-MM-DD` | Ngày bắt đầu khoảng thời gian giao dịch phục vụ đối soát ca |
| `endDate` | DateString | Optional, Định dạng `YYYY-MM-DD` | Ngày kết thúc khoảng thời gian giao dịch phục vụ đối soát ca |

### Validation Rules

- **Phân quyền truy cập (Authorization):** Bắt buộc phải có JWT Token hợp lệ trong header `Authorization`. Chỉ các tài khoản có vai trò `STAFF`, `MANAGER`, `SYSTEM_ADMIN` hoặc `ADMIN` mới được phép truy xuất. Các vai trò khác bị từ chối với mã lỗi `403 Forbidden`.
- **Ràng buộc phân trang:** Tham số `page` phải là số nguyên dương `>= 1`, `limit` phải là số nguyên từ `1` đến `100`.
- **Định dạng khoảng ngày:** Tham số `startDate` và `endDate` phải là chuỗi ngày hợp lệ theo chuẩn ISO8601 hoặc `YYYY-MM-DD`. Khi truy vấn, hệ thống tự động chuẩn hóa `startDate` về `00:00:00.000` và `endDate` về `23:59:59.999` theo giờ địa phương.
- **Vệ sinh giao diện (UI Sanitization):** Tuyệt đối không hiển thị các mã kỹ thuật như `UC-50.1`, `BR-xxx`, `EX-xxx` lên màn hình người dùng cuối. Mọi thông báo và nhãn phải sử dụng ngôn ngữ tiếng Việt tự nhiên, thân thiện.
- **Nói không với Mock Data:** Toàn bộ dữ liệu hiển thị trên bảng phải được truy vấn 100% từ cơ sở dữ liệu thật qua API backend.

### Output Data

| Data Name | Type | Format/Example | Description |
| :--- | :--- | :--- | :--- |
| `data` | Array | `PaymentTransactionItemDto[]` | Danh sách các bản ghi giao dịch thanh toán |
| `data[].pay_id` | UUID (String) | `"f87a8b68-4567-4e56-89ab-0123456789cd"` | Khóa chính định danh giao dịch trong cơ sở dữ liệu |
| `data[].invoice_code` | String | `"INV-1718000"` | Mã hóa đơn thanh toán duy nhất |
| `data[].amount` | Number | `1500000` | Số tiền thu của giao dịch (đơn vị VNĐ) |
| `data[].payment_method` | Enum | `"PAYOS"` / `"CASH"` / `"VNPAY"` | Phương thức thanh toán được sử dụng |
| `data[].status` | Enum | `"PAID"` / `"PENDING"` / `"REFUNDED"` | Trạng thái hiện tại của giao dịch thanh toán |
| `data[].transaction_ref` | String | `"PAYOS123456"` | Mã tham chiếu đối soát từ cổng thanh toán hoặc ngân hàng |
| `data[].payment_time` | DateTime | `"2026-05-20T10:30:00.000Z"` | Thời gian phát sinh hoặc hoàn tất giao dịch |
| `data[].customerName` | String | `"Nguyễn Văn A"` | Họ và tên của khách hàng thanh toán |
| `data[].customerCode` | String | `"CUS-0001"` | Mã định danh khách hàng / hội viên |
| `data[].customerPhone` | String | `"0901234567"` | Số điện thoại liên hệ của khách hàng |
| `data[].packageName` | String | `"Gói Hội Viên Kim Cương 12 Tháng"` | Tên gói thẻ hoặc gói PT được thanh toán |
| `data[].packageType` | Enum | `"MEMBERSHIP"` / `"PT"` | Phân loại gói dịch vụ |
| `pagination.total` | Integer | `45` | Tổng số bản ghi thỏa mãn điều kiện lọc |
| `pagination.page` | Integer | `1` | Số thứ tự trang hiện tại |
| `pagination.limit` | Integer | `10` | Số bản ghi trên mỗi trang |
| `pagination.totalPages` | Integer | `5` | Tổng số trang tương ứng |
| `summary.totalTransactions` | Integer | `45` | Tổng số giao dịch trong phạm vi lọc |
| `summary.totalRevenue` | Number | `45000000` | Tổng doanh thu thực thu từ các giao dịch đã thanh toán (`PAID`) |
| `summary.cashCount` | Integer | `15` | Số lượng giao dịch thu tiền mặt tại quầy |
| `summary.onlineCount` | Integer | `30` | Số lượng giao dịch thanh toán trực tuyến qua cổng |
| `summary.paidCount` | Integer | `40` | Số lượng giao dịch đã thanh toán thành công |
| `summary.pendingCount` | Integer | `4` | Số lượng giao dịch đang chờ thanh toán |
| `summary.refundedCount` | Integer | `1` | Số lượng giao dịch đã hoàn tiền |
