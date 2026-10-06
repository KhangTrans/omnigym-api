# 3.53.2 Function: View Membership Package Detail (UC-53.2)

## 3.53.2.1 Function Description

- **Interface:** Web Management Dashboard - Admin & Staff Membership Package Management (`/admin/memberships`)
- **Data Processing Overview:**
  - Người dùng có thẩm quyền (Staff, Manager, hoặc Admin) nhấp vào tên gói tập hoặc biểu tượng Xem chi tiết (con mắt) tại bất kỳ dòng nào trong bảng danh sách gói tập tại trang `/admin/memberships`.
  - Cửa sổ nổi hiển thị chi tiết gói (`MembershipPackageDetailModal`) mở ra ở trạng thái hiển thị hiệu ứng xoay (Loading Spinner).
  - Frontend gửi yêu cầu `GET /api/packages/membership/:id` kèm JWT Bearer Token lên Next.js proxy route handler (`/api/packages/membership/[id]/route.ts`), chuyển tiếp tới NestJS Backend API (`PackagesController.getMembershipPackageDetail`).
  - Phía Backend:
    - `PackagesController` nhận tham số `id` và ủy quyền cho `PackagesService.getMembershipPackageDetail(id)`.
    - `PackagesService` truy vấn cơ sở dữ liệu qua Prisma ORM: `prisma.package.findFirst` với điều kiện `id = :id` và `type = MEMBERSHIP`, đồng thời liên kết (`include`) với bảng `customer_packages` để đếm trạng thái hợp đồng hội viên.
    - **Xử lý ngoại lệ (EX-01: Package Record Not Found):** Nếu không tìm thấy bản ghi gói thẻ trong cơ sở dữ liệu, Service ném ra lỗi HTTP 404 `NotFoundException` với thông báo `"Không tìm thấy gói thẻ hội viên với mã định danh ID: :id"`. Exception Filter của NestJS đón bắt và trả về mã lỗi 404.
    - **Luồng thành công:** Nếu bản ghi tồn tại:
      - Đếm số lượng hợp đồng đã bán (`soldCount`) từ `customer_packages.length`.
      - Đếm số lượng hợp đồng đang có hiệu lực (`activeCount`) từ các hợp đồng có `status = 'ACTIVE'`.
      - Đóng gói dữ liệu đối tượng chi tiết và trả về mã phản hồi HTTP `200 OK`.
  - Phía Frontend:
    - Nhận phản hồi thành công và kết xuất chi tiết hồ sơ gói tập vào Modal: Tên gói, phân loại, giá niêm yết, thời hạn hiệu lực, số buổi tập, mô tả tổng quan, danh sách đặc quyền dịch vụ/tiện ích đi kèm (`benefits`), danh sách phân khu tập luyện được phép vào (`facilityPrivileges`), số liệu hợp đồng đã bán và đang hoạt động.
    - Nếu nhận phản hồi lỗi 404, Modal hiển thị khung cảnh báo màu đỏ thông báo lỗi không tìm thấy gói tập.

---

## 3.53.2.2 Screen Layout

*Figure 53.2: Admin Dashboard - View Membership Package Detail Modal*

Cửa sổ nổi hiển thị chi tiết gói tập (Modal Popup) đặt tại trung tâm màn hình, thiết kế Dark Theme hiện đại:

- **Khung tiêu đề Modal (Header Bar):**
  - Biểu tượng thẻ hội viên (CreditCard) viền ngọc lục bảo.
  - Tiêu đề chính: *"Chi tiết gói hội viên"*.
  - Đoạn phụ đề: *"Hồ sơ thông số kỹ thuật, đặc quyền tiện ích và phân khu sử dụng"*.
  - Nút đóng (X) ở góc phải.
- **Thẻ tổng quan thông số (Top Banner Overview):**
  - Huy hiệu phân loại: *"Gói hội viên"*.
  - Huy hiệu trạng thái kinh doanh: Badge xanh lá *"Đang bán"* hoặc xám *"Ngừng bán"*.
  - Tên gói tập (chữ đậm nổi bật).
  - Mã UUID định danh của gói.
  - Mức giá niêm yết (định dạng phân tách hàng nghìn + VNĐ, màu xanh ngọc lục bảo).
- **Mô tả tổng quan gói tập (Description Section):**
  - Đoạn văn bản mô tả mục tiêu và đối tượng của gói tập (nếu có cấu hình).
- **Cặp thẻ số liệu thống kê (Mini Stats Cards):**
  - Thẻ *Đã bán ra*: Tổng số lượng hợp đồng hội viên đã đăng ký gói này.
  - Thẻ *Đang hiệu lực*: Số lượng hội viên đang có thẻ hoạt động tại phòng tập.
- **Lưới đặc quyền dịch vụ & Tiện ích đi kèm (Benefits Grid):**
  - Danh sách tiện ích dịch vụ được đánh dấu tick xanh (lấy động từ trường `benefits` trong DB).
- **Lưới phân khu & Khu vực tập luyện được phép vào (Facility Privileges Grid):**
  - Danh sách các sàn tập, phân khu được phép sử dụng (lấy động từ trường `facilityPrivileges` trong DB).
- **Khung quy cách & Điều khoản sử dụng (Specification & Policy Attributes):**
  - Thời hạn hiệu lực: Quy đổi rõ ràng theo tháng và ngày (ví dụ: *12 tháng (1 năm)*, *3 tháng (90 ngày)*).
  - Số buổi / lượt vào phòng: *Không giới hạn lượt tập* hoặc số buổi cụ thể.
  - Loại dịch vụ: *Thẻ hội viên phòng tập tự do*.
  - Tình trạng kinh doanh: *Đang mở bán công khai* hoặc *Tạm dừng kinh doanh / Ẩn*.
- **Chân Modal (Footer):**
  - Nút *Đóng*: Đóng popup và quay lại bảng danh sách.

---

## 3.53.2.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` (Param, Bắt buộc) | `String (UUID)` | Mã định danh duy nhất của gói thẻ hội viên cần tra cứu |

### Validation Rules

- `id`: Bắt buộc truyền trên URL path, đúng định dạng UUID.
- Phiên đăng nhập hợp lệ của Staff, Manager hoặc Admin.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | `Number` | Mã trạng thái HTTP (`200`) |
| `message` | `String` | Thông điệp phản hồi kết quả |
| `data` | `Object` | Thông tin chi tiết gói thẻ hội viên |
| `data.id` | `String (UUID)` | Mã định danh gói thẻ |
| `data.name` | `String` | Tên gói thẻ hội viên |
| `data.type` | `String` | Phân loại gói (`MEMBERSHIP`) |
| `data.price` | `Decimal / String` | Mức giá niêm yết (VNĐ) |
| `data.durationDays` | `Number` | Thời hạn hiệu lực (ngày) |
| `data.totalSessions` | `Number` | Số buổi tập (0: không giới hạn) |
| `data.isActive` | `Boolean` | Cờ trạng thái kinh doanh |
| `data.description` | `String / null` | Mô tả tổng quan chi tiết của gói |
| `data.benefits` | `Array<String>` | Mảng danh sách các tiện ích & đặc quyền đi kèm |
| `data.facilityPrivileges` | `Array<String>` | Mảng danh sách các phân khu tập luyện được phép vào |
| `data.soldCount` | `Number` | Tổng số lượng hợp đồng đã bán ra |
| `data.activeCount` | `Number` | Số lượng hợp đồng đang có hiệu lực hoạt động |
