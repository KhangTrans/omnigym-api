# 3.53.4 Function: Update Membership Package (UC-53.4)

## 3.53.4.1 Function Description

- **Interface:** Web Management Dashboard - Admin Membership Package Management (`/admin/memberships`)
- **Data Processing Overview:**
  - Quản trị viên (Admin) chọn một gói thẻ hội viên cụ thể trên bảng danh mục `/admin/memberships` và nhấp vào biểu tượng chỉnh sửa (nút Edit) tại cột Thao tác.
  - Hệ thống mở modal chỉnh sửa (`EditMembershipPackageModal`) và đồng thời kích hoạt 2 luồng tải dữ liệu song song:
    - Gửi yêu cầu `GET /api/packages/membership/:id` lấy dữ liệu chi tiết hiện thời của gói tập (tên gói, giá, số ngày hiệu lực, mô tả, danh sách tiện ích `benefits`, phân khu `facilityPrivileges`, trạng thái mở bán `isActive`).
    - Gửi yêu cầu `GET /api/gym-info` lấy danh sách các tiện ích thực tế của phòng gym (`amenities` có `enabled = true`) và các phân khu tập luyện (`workoutZones`).
  - Giao diện điền sẵn thông số hiện tại của gói vào biểu mẫu cập nhật. Admin thay đổi các thông số cần điều chỉnh (tên gói, giá niêm yết, thời hạn sử dụng, mô tả, chọn lại tiện ích/khu vực hoặc đổi trạng thái kinh doanh) và nhấn nút **"Lưu thay đổi"**.
  - Frontend tiến hành kiểm tra nhanh ở Client (Tên không rỗng, Giá > 0, Thời hạn >= 1 ngày) rồi gửi yêu cầu `PUT /api/packages/membership/:id` kèm JWT Bearer Token lên Next.js proxy route handler (`/api/packages/membership/[id]`), chuyển tiếp sang NestJS Backend API.
  - Backend thực thi nghiệp vụ thông qua `PackagesService` và Prisma ORM:
    - Xác thực quyền hạn người dùng thông qua `JwtAuthGuard` và `RolesGuard` (chỉ cho phép quyền `SYSTEM_ADMIN`).
    - Kiểm tra sự tồn tại của gói tập trong bảng `packages` theo khóa chính UUID và phân loại `type = MEMBERSHIP`. Nếu không tìm thấy, trả về lỗi HTTP 404 `NotFoundException` (**EX-02: Package Not Found**).
    - Nếu có thay đổi tên gói, kiểm tra trùng lặp với các gói tập khác trong cơ sở dữ liệu (không phân biệt chữ hoa, chữ thường). Nếu bị trùng lặp với gói khác, ném lỗi HTTP 400 `BadRequestException` (**EX-01: Duplicate Package Name**).
    - Kiểm tra tính hợp lệ của giá và thời hạn ngày (`price > 0`, `durationDays >= 1`).
    - Thực hiện cập nhật bản ghi vào cơ sở dữ liệu PostgreSQL qua Prisma `this.prisma.package.update`.
    - Ghi nhật ký quản trị (**BR-072: Audit Trail**) lưu vết mã định danh Admin thực hiện thao tác.
    - Đảm bảo tính toàn vẹn dữ liệu (**BR-084 & BR-073**): Thay đổi chỉ có hiệu lực với các giao dịch mua mới trong tương lai; mọi hợp đồng đang có hiệu lực (`customer_packages`) của học viên giữ nguyên giá trị ban đầu.
  - Trả về mã phản hồi HTTP `200 OK` kèm dữ liệu gói sau cập nhật.
  - Frontend hiển thị thông báo thành công (Toast notification), đóng modal và tự động làm mới danh sách gói trên bảng quản trị.

---

## 3.53.4.2 Screen Layout

*Figure 53.4: Admin Dashboard - Update Membership Package Modal*

Giao diện cửa sổ nổi (Modal Popup) chỉnh sửa gói hội viên đặt ở vị trí trung tâm màn hình, thiết kế đồng nhất theo phong cách GymCore Dark Theme:

- **Khung tiêu đề Modal (Header Bar):**
  - Biểu tượng thẻ hội viên viền vàng hổ phách nổi bật.
  - Tiêu đề chính: *"Chỉnh sửa gói hội viên"*.
  - Đoạn phụ đề hướng dẫn: *"Cập nhật thông số giá niêm yết, thời hạn, đặc quyền và trạng thái mở bán"*.
  - Nút đóng nhanh (nút X) ở góc phải.
- **Biểu mẫu thông số gói tập (Form Fields):**
  - **Tên gói hội viên (Input Text, Bắt buộc):** Ô nhập tên gói, hiển thị tên hiện tại và cho phép sửa đổi (từ 2 đến 100 ký tự).
  - **Giá niêm yết (Input Currency Text, Bắt buộc):** Ô nhập giá gói tự động định dạng dấu chấm phân cách hàng nghìn, kèm nhãn hiển thị số tiền chữ VNĐ màu xanh ngọc lục bảo.
  - **Thời hạn hiệu lực (Number Input & Preset Buttons, Bắt buộc):**
    - Ô nhập số ngày hiệu lực (tối thiểu 1 ngày).
    - Hàng nút chọn nhanh kỳ hạn chuẩn: *1 tháng (30 ngày), 3 tháng (90 ngày), 6 tháng (180 ngày), 12 tháng (365 ngày)*.
  - **Mô tả tổng quan gói tập (Textarea, Tùy chọn):** Khung nhập văn bản đa dòng tóm tắt định hướng và đối tượng của gói.
  - **Đặc quyền dịch vụ & Tiện ích đi kèm (Benefits Checkbox Grid):**
    - Lưới danh sách tiện ích lấy động từ cấu hình phòng gym (`gym_information.amenities` có `enabled = true`).
    - Tự động tích chọn sẵn các tiện ích mà gói này đang sở hữu.
    - Hiển thị hiệu ứng tải đang đồng bộ nếu API thông tin phòng đang phản hồi.
  - **Phân khu & Khu vực tập luyện được phép vào (Facility Privileges Checkbox Grid):**
    - Lưới danh sách các phân khu sàn tập lấy động từ thông tin phòng gym (`gym_information.workoutZones`).
    - Tự động tích chọn sẵn các phân khu đang được phân quyền cho gói này.
  - **Trạng thái mở bán (Toggle State Buttons):**
    - 2 nút bấm chuyển đổi trạng thái: *"Đang bán"* (nền xanh lá ngọc lục bảo) và *"Ngừng bán"* (nền xám đậm).
- **Hàng nút hành động dưới chân Modal (Footer Action Buttons):**
  - Nút *Hủy*: Đóng modal và hủy bỏ mọi thay đổi chưa lưu.
  - Nút *Lưu thay đổi* (Primary Action): Gửi yêu cầu cập nhật, tích hợp hiệu ứng biểu tượng Spinner khi đang xử lý lưu dữ liệu.

---

## 3.53.4.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` (Route Param, Bắt buộc) | `UUID (String)` | Mã định danh duy nhất của gói thẻ hội viên cần cập nhật trong bảng `packages` |
| `name` (Body, Tùy chọn) | `String` | Tên gói thẻ hội viên mới (2 đến 100 ký tự, không trùng lặp) |
| `price` (Body, Tùy chọn) | `Number / Decimal` | Mức giá niêm yết mới của gói thẻ hội viên (VND, phải lớn hơn 0) |
| `durationDays` (Body, Tùy chọn) | `Integer` | Số ngày hiệu lực sử dụng của gói (tối thiểu 1 ngày) |
| `totalSessions` (Body, Tùy chọn) | `Integer` | Số lượt/buổi vào phòng tập tối đa (0 = không giới hạn) |
| `isActive` (Body, Tùy chọn) | `Boolean` | Cờ trạng thái kinh doanh (`true`: đang mở bán, `false`: ngừng kinh doanh) |
| `description` (Body, Tùy chọn) | `String` | Đoạn văn bản mô tả tổng quan về gói tập |
| `benefits` (Body, Tùy chọn) | `String[] (JSON)` | Mảng danh sách các đặc quyền/tiện ích đi kèm của gói |
| `facilityPrivileges` (Body, Tùy chọn) | `String[] (JSON)` | Mảng danh sách các phân khu sàn tập hội viên được phép sử dụng |

### Validation Rules

- **Phân quyền truy cập (Role-Based Access Control):** Chỉ tài khoản Quản trị viên hệ thống có vai trò `SYSTEM_ADMIN` mới được quyền thực hiện yêu cầu cập nhật.
- **Ràng buộc tồn tại bản ghi (Record Existence):** Mã `id` phải tương ứng với một gói tập loại `MEMBERSHIP` có thật trong cơ sở dữ liệu. Nếu không tìm thấy, hệ thống trả về HTTP 404 (**EX-02**).
- **Quy tắc tính duy nhất của tên gói (Uniqueness):** Nếu quản trị viên thay đổi tên gói, tên mới sau khi cắt bỏ khoảng trắng đầu/cuối (`trim()`) không được trùng với tên của bất kỳ gói tập nào khác trong cơ sở dữ liệu (so sánh không phân biệt chữ hoa, chữ thường). Nếu vi phạm, trả về HTTP 400 (**EX-01**).
- **Ràng buộc giá trị số (Positive Numbers):** Mức giá (`price`) nếu cung cấp bắt buộc phải là số thực lớn hơn 0 (`> 0`). Thời hạn sử dụng (`durationDays`) bắt buộc phải là số nguyên dương tối thiểu 1 ngày (`>= 1`).
- **Bảo toàn hợp đồng lịch sử (BR-084 & BR-073):** Thao tác cập nhật chỉ tác động đến bản ghi danh mục trong bảng `packages`. Tuyệt đối không thay đổi thông số hoặc làm biến động các bản ghi hợp đồng khách hàng đã mua trước đó trong bảng `customer_packages`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | `Integer` | Mã trạng thái HTTP phản hồi kết quả (200 khi thành công) |
| `message` | `String` | Thông báo kết quả: `"Cập nhật gói thẻ hội viên thành công"` |
| `data` | `Object (Package)` | Toàn bộ thông tin bản ghi gói thẻ hội viên sau khi cập nhật thành công |
