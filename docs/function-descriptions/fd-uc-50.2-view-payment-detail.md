# 3.50.2 Function: View Payment Detail

## 3.50.2.1 Function Description

- **Primary Actor:** Nhân viên lễ tân (`Staff`), Quản lý phòng tập (`Manager`), Quản trị viên hệ thống (`Admin` / `SYSTEM_ADMIN`).
- **Interface:** Giao diện Quản trị OmniGym Management Dashboard (`/admin/payments`) tích hợp Cửa sổ chi tiết hóa đơn thanh toán (`PaymentDetailModal`). Hỗ trợ nhân viên tra cứu chi tiết đầy đủ của một hóa đơn giao dịch thanh toán khi nhấn vào mã hóa đơn (`invoice_code`) hoặc nút "Xem chi tiết" từ danh sách giao dịch.
- **Data Processing Overview:**
  - Tiếp nhận mã định danh giao dịch thanh toán (`id` có thể là `pay_id` UUID hoặc mã hóa đơn `invoice_code`) từ đường dẫn `GET /payments/transactions/:id`.
  - Tiếp nhận và xác thực mã định danh truy cập JWT Bearer Token trong header `Authorization` thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` với các vai trò được phép (`STAFF`, `MANAGER`, `SYSTEM_ADMIN`, `ADMIN`). Nếu người dùng thuộc các vai trò không hợp lệ (`TRAINER`, `CUSTOMER`, `GUEST`), từ chối yêu cầu và phản hồi mã lỗi `403 Forbidden`.
  - Truy vấn dữ liệu chi tiết giao dịch từ cơ sở dữ liệu quan hệ PostgreSQL thông qua `PaymentService` và Prisma ORM:
    - Tìm kiếm bản ghi trong bảng `payment_transactions` khớp với `pay_id` (nếu là UUID) hoặc `invoice_code`.
    - Kết hợp `include` các quan hệ liên kết:
      - `customer_packages` -> `packages` (lấy thông tin gói tập: tên, loại hình, thời hạn, giá niêm yết, tổng số buổi).
      - `customer_packages` -> `customers` (include `accounts` để lấy họ tên, mã hội viên, số điện thoại, email khách hàng).
      - `customer_packages` -> `trainers` (include `accounts` để lấy họ tên, số điện thoại huấn luyện viên cá nhân nếu là gói PT kèm 1-1).
  - Kiểm tra kết quả truy vấn:
    - Nếu không tìm thấy bản ghi giao dịch thanh toán nào, ném ngoại lệ `NotFoundException` với thông điệp: *"Không tìm thấy thông tin hóa đơn thanh toán yêu cầu."* (HTTP 404).
  - Đóng gói và chuẩn hóa dữ liệu theo cấu trúc `PaymentDetailResponseDto`:
    - Thông tin hóa đơn & tài chính: `payId`, `invoiceCode`, `amount`, `paymentMethod`, `status`, `transactionRef`, `paymentTime`, `refundReason`.
    - Thông tin khách hàng: `customerId`, `fullName`, `customerCode`, `phone`, `email`.
    - Thông tin gói dịch vụ: `packageId`, `packageName`, `packageType`, `durationDays`, `totalSessions`, `startDate`, `endDate`, `actualPrice`.
    - Thông tin huấn luyện viên phụ trách (nếu có): `trainerId`, `trainerName`, `trainerPhone`.
  - Trả về mã phản hồi HTTP `200 OK` kèm dữ liệu chi tiết hóa đơn dạng JSON.
  - Phía Client (`PaymentDetailModal`):
    - Quản lý trạng thái hiển thị loading spinner/skeleton mượt mà trong lúc gọi API.
    - Định dạng số tiền thanh toán theo chuẩn VNĐ (`1.500.000 ₫`).
    - Định dạng ngày giờ ghi nhận thanh toán theo chuẩn Việt Nam (`DD/MM/YYYY HH:mm`).
    - Hỗ trợ đóng modal linh hoạt bằng nút bấm "Đóng", nút biểu tượng "X", nhấn phím ESC hoặc nhấn ra vùng backdrop bên ngoài.

---

## 3.50.2.2 Screen Layout

*Figure 50.2: Cửa Sổ Xem Chi Tiết Hóa Đơn Giao Dịch Thanh Toán (Payment Transaction Detail Modal)*

Cửa sổ Modal được thiết kế theo phong cách Dark Theme GymCore hiện đại của OmniGym Management Dashboard:

- **Phần đầu hóa đơn (Modal Header):**
  - **Biểu tượng & Tiêu đề:** Icon hóa đơn (`Receipt`) màu xanh ngọc kèm tiêu đề *"Chi tiết hóa đơn giao dịch"*.
  - **Mã hóa đơn:** Mã hóa đơn hiển thị nổi bật với phông chữ monospace (ví dụ: `INV-1718000`) trên nền huy hiệu xanh ngọc đậm.
  - **Thời điểm ghi nhận:** Dòng thông tin phụ hiển thị ngày giờ thực hiện giao dịch (định dạng `DD/MM/YYYY HH:mm`) kèm icon đồng hồ.
  - **Nút đóng (Close Button):** Nút biểu tượng chữ "X" ở góc trên bên phải để đóng modal nhanh chóng.

- **Khối 1: Tài chính & Thanh toán (Financial & Transaction Card):**
  - **Tổng số tiền thanh toán:** Số tiền thực thu hiển thị nổi bật với kích thước lớn, màu xanh lục bảo emerald sáng (ví dụ: `1.500.000 ₫`).
  - **Huy hiệu trạng thái:** Badge bo góc thể hiện rõ trạng thái thanh toán (`Đã thanh toán` màu xanh ngọc, `Chờ thanh toán` màu vàng hổ phách nhấp nháy, `Đã hoàn tiền` màu đỏ hồng).
  - **Phương thức thanh toán:** Hiển thị tên và icon nhận diện phương thức (`Tiền mặt tại quầy`, `Cổng thanh toán PayOS`, hoặc `Cổng quét mã VNPay`).
  - **Mã giao dịch tham chiếu:** Mã tham chiếu nhận từ cổng thanh toán đối tác (`transactionRef`) dạng monospace (hoặc ghi chú *"Không có (Giao dịch tại quầy)"*).
  - **Lý do hoàn tiền (nếu có):** Khối cảnh báo màu đỏ hiển thị lý do hoàn trả tiền nếu giao dịch ở trạng thái `REFUNDED`.

- **Khối 2: Thông tin khách hàng (Customer Profile Card):**
  - **Tiêu đề nhóm:** Icon người dùng kèm nhãn *"Thông tin khách hàng"*.
  - **Họ và tên:** Tên đầy đủ của khách hàng mua gói tập (ví dụ: *Nguyễn Văn A*).
  - **Mã khách hàng / hội viên:** Mã định danh hội viên dạng monospace (ví dụ: `CUS-0001`).
  - **Số điện thoại liên hệ:** Số điện thoại đăng ký tài khoản của khách hàng kèm icon điện thoại.
  - **Email liên hệ:** Địa chỉ email của khách hàng kèm icon hòm thư.

- **Khối 3: Dịch vụ & Gói tập đã mua (Purchased Package & Contract Details):**
  - **Tiêu đề nhóm:** Icon tạ tay kèm nhãn *"Dịch vụ & Gói tập đã mua"*.
  - **Tên gói dịch vụ:** Tên chính thức của gói tập, kèm huy hiệu phân loại gói (`Thẻ hội viên phòng tập` màu xanh dương hoặc `Huấn luyện viên cá nhân (PT 1-1)` màu tím).
  - **Thời hạn gói:** Số ngày có hiệu lực của gói tập (ví dụ: *365 ngày*).
  - **Số buổi tập kèm (Gói PT):** Tổng số buổi tập có huấn luyện viên hướng dẫn (chỉ hiển thị với gói PT).
  - **Ngày bắt đầu & Ngày kết thúc:** Khoảng thời hạn hiệu lực của hợp đồng gói tập định dạng `DD/MM/YYYY`.
  - **Giá áp dụng thực tế:** Số tiền thực tế ghi nhận trên hợp đồng của khách hàng.

- **Khối 4: Huấn luyện viên phụ trách (Assigned Trainer Card - nếu là gói PT):**
  - **Tiêu đề nhóm:** Icon huy hiệu kèm nhãn *"Huấn luyện viên phụ trách"*.
  - **Họ và tên HLV:** Tên đầy đủ của huấn luyện viên kèm cặp hội viên.
  - **Số điện thoại HLV:** Số điện thoại liên hệ của huấn luyện viên để phục vụ trao đổi lịch tập.

- **Phần chân hóa đơn (Modal Footer):**
  - **Nút Đóng:** Nút bấm viền xám *"Đóng"* ở góc dưới bên phải để tắt modal và giải phóng bộ nhớ.

---

## 3.50.2.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` | String | Bắt buộc, UUID hoặc mã hóa đơn | Mã định danh duy nhất của giao dịch thanh toán (`pay_id`) hoặc mã hóa đơn (`invoice_code`, ví dụ: `INV-1718000`) |

### Validation Rules

- **Phân quyền truy cập (Authorization):** Bắt buộc phải có JWT Token hợp lệ trong header `Authorization`. Chỉ các tài khoản có vai trò `STAFF`, `MANAGER`, `SYSTEM_ADMIN` hoặc `ADMIN` mới được phép truy xuất. Các vai trò khác bị từ chối với mã lỗi `403 Forbidden`.
- **Kiểm tra tính tồn tại của giao dịch:** Nếu `id` truyền vào không tìm thấy bản ghi tương ứng trong bảng `payment_transactions`, hệ thống trả về mã lỗi `404 Not Found` kèm thông điệp: *"Không tìm thấy thông tin hóa đơn thanh toán yêu cầu."*.
- **Vệ sinh giao diện (UI Sanitization):** Tuyệt đối không hiển thị các mã kỹ thuật như `UC-50.2`, `BR-xxx`, `EX-xxx` lên màn hình người dùng. Mọi thông báo, tiêu đề và nhãn hiển thị đều sử dụng ngôn ngữ tiếng Việt tự nhiên, thân thiện.
- **Nói không với Mock Data:** Toàn bộ dữ liệu hiển thị trên Modal chi tiết phải được truy vấn 100% từ cơ sở dữ liệu thật thông qua API Backend.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `payId` | UUID String | Mã định danh khóa chính của giao dịch thanh toán |
| `invoiceCode` | String | Mã hóa đơn giao dịch thanh toán (ví dụ: `INV-1718000`) |
| `amount` | Number | Số tiền thanh toán (VNĐ) |
| `paymentMethod` | String | Phương thức thanh toán (`CASH`, `PAYOS`, `VNPAY`) |
| `status` | String | Trạng thái giao dịch (`PAID`, `PENDING`, `REFUNDED`) |
| `transactionRef` | String / Null | Mã tham chiếu giao dịch cổng thanh toán hoặc ngân hàng |
| `paymentTime` | DateTime String | Thời gian ghi nhận thanh toán giao dịch |
| `refundReason` | String / Null | Lý do hoàn tiền (nếu giao dịch ở trạng thái hoàn tiền) |
| `customerId` | UUID String | Mã định danh của khách hàng |
| `fullName` | String | Họ và tên khách hàng |
| `customerCode` | String | Mã hội viên / mã khách hàng |
| `phone` | String / Null | Số điện thoại liên hệ của khách hàng |
| `email` | String / Null | Địa chỉ email của khách hàng |
| `packageId` | UUID String | Mã định danh gói dịch vụ đã mua |
| `packageName` | String | Tên gói dịch vụ đã mua |
| `packageType` | String | Phân loại gói (`MEMBERSHIP` hoặc `PT`) |
| `durationDays` | Number | Thời hạn sử dụng gói dịch vụ (ngày) |
| `totalSessions` | Number | Tổng số buổi tập (với gói huấn luyện viên PT) |
| `startDate` | Date String | Ngày bắt đầu kích hoạt gói tập |
| `endDate` | Date String | Ngày hết hạn gói tập |
| `actualPrice` | Number | Giá thực tế ghi nhận trên hợp đồng mua gói |
| `trainerId` | UUID String / Null | Mã định danh huấn luyện viên phụ trách (nếu là gói PT) |
| `trainerName` | String / Null | Họ tên huấn luyện viên phụ trách |
| `trainerPhone` | String / Null | Số điện thoại huấn luyện viên phụ trách |
