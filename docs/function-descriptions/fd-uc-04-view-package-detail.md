# 3.4 Function: View Package Detail (UC-04)

## 3.4.1 Function Description

- **Interface:** Web Portal Package Detail Interface (`/goi-tap/[id]`)
- **Data Processing Overview:**
  - Nhận yêu cầu tra cứu thông tin chi tiết đầy đủ của một gói thẻ hội viên cụ thể từ Khách vãng lai (`Guest`) hoặc Hội viên (`Customer`) khi bấm vào liên kết *"Chi tiết"* hoặc *"Đăng ký"* từ danh mục gói tập (`/goi-tap`).
  - Tiếp nhận mã định danh duy nhất của gói thẻ qua đường dẫn tham số `id` (`UUID`).
  - Truy vấn cơ sở dữ liệu quan hệ PostgreSQL thông qua `PackagesService` và Prisma ORM:
    - Tìm kiếm bản ghi tương ứng trong bảng `packages` theo khóa chính `id`.
    - Kiểm tra điều kiện mở bán hợp lệ (`is_active = true`).
  - Cơ chế đồng bộ dữ liệu thực tế do Quản trị viên/Quản lý cấu hình (Admin Controlled):
    - Đọc 100% dữ liệu thực từ các trường: `name`, `price`, `duration_days`, `description`, `benefits`, `facility_privileges`.
    - Tuyệt đối không sử dụng dữ liệu cứng giả lập (hardcoded fallback data):
      - Nếu gói không cấu hình quyền lợi (`benefits` rỗng) ➔ Ẩn khối Đặc Quyền Hội Viên.
      - Nếu gói không cấu hình phân khu cơ sở vật chất (`facility_privileges` rỗng) ➔ Ẩn khối Không Gian & Phân Khu.
      - Nếu không có mô tả tổng quan ➔ Ẩn đoạn mô tả.
    - Hiển thị mức giá niêm yết chính thức minh bạch, không tự động sinh giá gốc tính nhẩm.
  - Bổ sung thông tin chính sách kích hoạt, điều khoản bảo lưu/chuyển nhượng và phương thức thanh toán minh bạch (PayOS, VNPay).
  - Đóng gói dữ liệu thành `PackageDetailResponseDto` và phản hồi mã HTTP `200 OK`.
  - Xử lý các trạng thái ngoại lệ:
    - **EX-01 (Package Not Found / Inactive):** Nếu mã định danh không tồn tại hoặc gói đã ngừng mở bán (`isActive = false`), API trả về HTTP `404 Not Found`, giao diện hiển thị Empty State thông báo thân thiện và nút quay lại danh mục.
    - **EX-02 (System Error):** Khi lỗi mạng hoặc lỗi cơ sở dữ liệu, API trả về HTTP `500`, giao diện hiển thị cảnh báo lỗi và nút *"Thử lại"*.

---

## 3.4.2 Screen Layout

*Figure 3.4: OmniGym Portal - Package Detail View Screen*

Giao diện chi tiết gói tập thiết kế theo phong cách GymCore Dark Theme tại màn hình `/goi-tap/[id]`:
- **Thanh điều hướng Breadcrumb:**
  - `Trang chủ` > `Gói tập` > `[Tên gói thẻ hội viên]` kèm nút quay lại danh mục.
- **Cột trái (Nội dung chi tiết):**
  - **Khối Header:** Tên gói tập in đậm kích thước lớn, huy hiệu thời hạn (ví dụ: `1 tháng`, `3 tháng`), đoạn mô tả thực tế từ Admin.
  - **Thanh thông số nhanh:** 4 thẻ tóm tắt (Thời hạn, Số buổi: Không giới hạn, Giờ mở cửa: 05:30 - 22:00, Điểm danh: FaceID & QR).
  - **Khối Đặc Quyền Hội Viên:** Lưới 2 cột hiển thị các quyền lợi mà Admin đã cấu hình trong Database kèm icon tích xanh. Tự động ẩn nếu gói không có đặc quyền.
  - **Khối Không Gian & Phân Khu Được Phép Vào:** Danh sách đánh số thứ tự các khu vực phòng gym áp dụng cho gói thẻ (Cardio, Free Weights, Yoga...). Tự động ẩn nếu Admin không thiết lập.
  - **Khối Chính Sách & Quy Định:** Điều khoản kích hoạt thẻ, quy chế bảo lưu và phương thức check-in.
- **Cột phải (Sticky Panel Đặt Mua & Thanh Toán):**
  - Hiển thị bảng giá niêm yết chính thức: Tổng thanh toán chuẩn theo Database.
  - Nút bấm hành động chính: *"Đăng ký mua gói ngay"*.
  - Hộp thoại Modal xác nhận đặt mua và kết nối cổng thanh toán trực tuyến.
  - Số điện thoại hỗ trợ tư vấn trực tiếp từ lễ tân phòng gym: `1900 8888`.

---

## 3.4.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` (Path Param, Mandatory) | `UUID (String)` | Mã định danh duy nhất của gói thẻ hội viên cần tra cứu |

### Validation Rules

- **Phân quyền truy cập (Authorization):** Chức năng công khai (Public Access), phục vụ cả Khách vãng lai (`Guest`) lẫn Hội viên (`Customer`).
- **Định dạng UUID:** Tham số `id` trên đường dẫn phải là chuỗi UUID hợp lệ.
- **Tính khả dụng:** Gói thẻ bắt buộc phải có `is_active = true`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | `UUID (String)` | Mã định danh duy nhất của gói tập |
| `name` | `String` | Tên niêm yết chính thức của gói thẻ |
| `type` | `Enum ('MEMBERSHIP', 'PT')` | Loại hình gói dịch vụ |
| `price` | `Number (Float)` | Mức giá niêm yết chính thức (đơn vị VNĐ) |
| `durationDays` | `Integer` | Thời hạn sử dụng tính theo ngày |
| `totalSessions` | `Integer` | Tổng số buổi tập (mặc định 0 với gói tập tự do) |
| `isActive` | `Boolean` | Cờ trạng thái đang mở bán (`true`) |
| `durationDisplay` | `String` | Chuỗi hiển thị thời hạn thân thiện (tháng/năm) |
| `description` | `String (Optional)` | Mô tả tổng quan thực tế từ Admin |
| `benefits` | `Array<String> (Optional)` | Danh sách quyền lợi thực tế do Admin cấu hình |
| `facilityPrivileges` | `Array<String> (Optional)` | Danh sách phân khu tập luyện thực tế do Admin cấu hình |
| `termsAndPolicies` | `Array<Object>` | Danh mục các điều khoản và quy định kích hoạt/bảo lưu |
