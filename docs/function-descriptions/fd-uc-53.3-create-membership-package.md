# 3.53.3 Function: Create Membership Package (UC-53.3)

## 3.53.3.1 Function Description

- **Interface:** Web Management Dashboard - Admin Membership Package Management (`/admin/memberships`)
- **Data Processing Overview:**
  - Quản trị viên (Admin) nhấp vào nút **"+ Tạo gói hội viên"** trên trang quản lý `/admin/memberships`.
  - Hệ thống mở cửa sổ nổi tạo mới (`CreateMembershipPackageModal`) và đồng thời gửi yêu cầu `GET /api/gym-info` để đồng bộ danh sách tiện ích (`amenities` có `enabled = true`) và phân khu tập luyện (`workoutZones`) khả dụng của phòng gym.
  - Admin điền thông tin cấu hình gói tập gồm: Tên gói, giá niêm yết (VNĐ), thời hạn sử dụng (ngày hoặc chọn mẫu nhanh 1, 3, 6, 12 tháng), mô tả tổng quan, tick chọn các tiện ích/phân khu áp dụng và trạng thái phát hành bán (`isActive`). Sau đó nhấn nút **"Lưu gói hội viên"**.
  - Frontend kiểm tra hợp lệ sơ bộ tại Client (Tên không rỗng, Giá > 0, Thời hạn >= 1). Nếu không hợp lệ, chặn gửi và báo lỗi (**EX-02**).
  - Client gửi yêu cầu `POST /api/packages/membership` kèm JWT Bearer Token lên Next.js proxy route handler (`/api/packages/membership`), chuyển tiếp tới NestJS Backend API.
  - Backend xử lý nghiệp vụ thông qua `PackagesService` và Prisma ORM:
    - `JwtAuthGuard` và `RolesGuard` xác thực tính hợp lệ của Token và phân quyền chỉ cho phép vai trò `SYSTEM_ADMIN`.
    - Kiểm tra trùng lặp tên gói tập trong cơ sở dữ liệu (không phân biệt chữ hoa, chữ thường): Nếu đã tồn tại tên gói này, ném lỗi HTTP 400 `BadRequestException` (**EX-01: Duplicate Package Name**).
    - Tạo bản ghi mới vào bảng `packages` trong PostgreSQL với `type = MEMBERSHIP`, `totalSessions = 0` (mặc định không giới hạn số buổi tập), lưu trữ `benefits` và `facilityPrivileges` dạng JSONB.
    - Ghi nhật ký quản trị (**BR-072: Audit Trail**) lưu vết mã định danh Admin tạo gói.
    - Tuân thủ **BR-024, BR-073, BR-084**: Gói mới sẵn sàng mở bán cho các lượt mua hợp đồng hội viên mới mà không ảnh hưởng đến bất kỳ dữ liệu hợp đồng nào trước đó.
  - Trả về mã phản hồi HTTP `201 Created` kèm dữ liệu bản ghi gói tập vừa tạo.
  - Frontend nhận phản hồi, hiển thị thông báo thành công (Toast notification), đóng modal và cập nhật gói mới vào bảng danh sách.

---

## 3.53.3.2 Screen Layout

*Figure 53.3: Admin Dashboard - Create Membership Package Modal*

Giao diện cửa sổ nổi tạo mới gói hội viên (Modal Popup) đặt tại trung tâm màn hình, thiết kế GymCore Dark Theme:

- **Khung tiêu đề Modal (Header Bar):**
  - Biểu tượng thẻ hội viên viền xanh ngọc lục bảo.
  - Tiêu đề chính: *"Tạo gói hội viên mới"*.
  - Đoạn phụ đề hướng dẫn: *"Cấu hình thông tin thẻ tập, giá niêm yết, đặc quyền và phân khu sử dụng"*.
  - Nút đóng (X) ở góc phải.
- **Biểu mẫu thông số gói tập (Form Fields):**
  - **Tên gói hội viên (Input Text, Bắt buộc):** Ô nhập tên gói tập mới (từ 2 đến 100 ký tự).
  - **Giá niêm yết (Input Currency Text, Bắt buộc):** Ô nhập giá tự động định dạng phân tách hàng nghìn kèm chữ hiển thị số tiền VNĐ màu xanh ngọc lục bảo.
  - **Thời hạn hiệu lực (Number Input & Preset Buttons, Bắt buộc):**
    - Ô nhập số ngày hiệu lực (tối thiểu 1 ngày).
    - Hàng nút chọn nhanh: *1 tháng (30 ngày), 3 tháng (90 ngày), 6 tháng (180 ngày), 12 tháng (365 ngày)*.
  - **Mô tả tổng quan gói tập (Textarea, Tùy chọn):** Đoạn mô tả mục tiêu và đối tượng học viên của gói.
  - **Đặc quyền dịch vụ & Tiện ích đi kèm (Benefits Checkbox Grid):**
    - Lưới danh sách tiện ích lấy động từ thông tin phòng gym (`gym_information.amenities` có `enabled = true`).
  - **Phân khu & Khu vực tập luyện được phép vào (Facility Privileges Checkbox Grid):**
    - Lưới danh sách phân khu sàn tập lấy động từ thông tin phòng gym (`gym_information.workoutZones`).
  - **Trạng thái mở bán (Toggle State Buttons):**
    - 2 nút trạng thái: *"Đang bán"* (màu xanh lá) và *"Ngừng bán"* (màu xám).
- **Hàng nút hành động dưới chân Modal (Footer Action Buttons):**
  - Nút *Hủy*: Đóng modal và xóa form.
  - Nút *Lưu gói hội viên* (Primary Action): Gửi yêu cầu tạo gói, có hiệu ứng xoay Spinner khi đang tạo.

---

## 3.53.3.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `name` (Body, Bắt buộc) | `String` | Tên gói thẻ hội viên (2 đến 100 ký tự, duy nhất trong hệ thống) |
| `price` (Body, Bắt buộc) | `Number / Decimal` | Mức giá niêm yết của gói thẻ (VND, phải lớn hơn 0) |
| `durationDays` (Body, Bắt buộc) | `Integer` | Thời hạn hiệu lực sử dụng của gói tính theo ngày (tối thiểu 1 ngày) |
| `totalSessions` (Body, Tùy chọn) | `Integer` | Số lượt/buổi vào phòng tập tối đa (mặc định 0 = không giới hạn) |
| `isActive` (Body, Tùy chọn) | `Boolean` | Cờ trạng thái kinh doanh mở bán (mặc định `true`) |
| `description` (Body, Tùy chọn) | `String` | Đoạn văn bản mô tả chi tiết về gói thẻ hội viên |
| `benefits` (Body, Tùy chọn) | `String[] (JSON)` | Danh sách các đặc quyền/tiện ích đi kèm của gói |
| `facilityPrivileges` (Body, Tùy chọn) | `String[] (JSON)` | Danh sách các phân khu sàn tập hội viên được phép sử dụng |

### Validation Rules

- **Phân quyền truy cập (RBAC):** Bắt buộc tài khoản người dùng đăng nhập phải có vai trò Quản trị viên hệ thống `SYSTEM_ADMIN`.
- **Ràng buộc tên duy nhất (EX-01):** Tên gói sau khi cắt khoảng trắng (`trim()`) không được trùng với tên của bất kỳ gói tập nào đang có trong bảng `packages` (không phân biệt hoa thường). Nếu trùng ném lỗi HTTP 400.
- **Ràng buộc dữ liệu số (EX-02):**
  - Giá gói (`price`) bắt buộc phải là số thực lớn hơn 0 (`> 0`).
  - Thời hạn sử dụng (`durationDays`) bắt buộc phải là số nguyên dương tối thiểu 1 ngày (`>= 1`).
  - Số buổi tập (`totalSessions`) nếu truyền vào không được là số âm (`>= 0`).
- **Phân loại gói:** Tự động gán cứng `type = MEMBERSHIP` (`package_type_enum.MEMBERSHIP`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | `Integer` | Mã phản hồi HTTP (201 khi tạo mới thành công) |
| `message` | `String` | Thông báo kết quả: `"Tạo gói thẻ hội viên thành công"` |
| `data` | `Object (Package)` | Bản ghi gói thẻ hội viên vừa được lưu vào cơ sở dữ liệu |
