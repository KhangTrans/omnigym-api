# 3.3 Function: View Package List (UC-03)

## 3.3.1 Function Description

- **Interface:** Web Portal Store Interface (`/cua-hang`)
- **Data Processing Overview:**
  - Nhận yêu cầu tra cứu danh mục gói thẻ hội viên phòng gym từ Khách vãng lai (Guest) hoặc Hội viên đã đăng nhập (Customer) khi truy cập phân hệ Cửa hàng (OmniGym Store).
  - Tiếp nhận các tham số lọc qua query parameters: `type = 'MEMBERSHIP'` và từ khóa tìm kiếm `search` theo tên gói thẻ.
  - Truy vấn cơ sở dữ liệu quan hệ PostgreSQL thông qua `PackagesService` và Prisma ORM:
    - Lọc các bản ghi trong bảng `packages` có `type = 'MEMBERSHIP'` và trạng thái mở bán hợp lệ (`is_active = true`).
    - Khớp điều kiện tìm kiếm không phân biệt hoa thường (`mode: 'insensitive'`) trên trường tên gói (`name`).
    - Sắp xếp danh mục theo mức giá tăng dần (`price: 'asc'`).
  - Hệ thống tính toán và tự động định dạng hiển thị:
    - Quy đổi số ngày sang thời hạn thân thiện (30 ngày thành "1 tháng", 90 ngày thành "3 tháng", 180 ngày thành "6 tháng", 365 ngày thành "12 tháng (1 năm)").
    - Hiển thị mức giá niêm yết chính thức kèm giá gốc gạch ngang đối với các gói có chiết khấu.
    - Tự động gắn nhãn chiết khấu ưu đãi (Discount Badge) theo từng kỳ hạn dài (tiết kiệm lên tới gần 40% so với giá tháng cơ bản).
  - Đóng gói dữ liệu thành mảng danh sách `PackageResponseDto[]` và trả về mã phản hồi HTTP `200 OK`.
  - Frontend render danh sách thẻ gói tập trực quan (Membership Pricing Cards) trong trang Cửa hàng hoàn toàn từ cơ sở dữ liệu thực, không sử dụng dữ liệu giả lập (mock data).
  - Xử lý các trạng thái ngoại lệ: nếu không tìm thấy gói tập nào thỏa mãn điều kiện thì hiển thị Empty State thông báo thân thiện; nếu lỗi kết nối mạng thì hiển thị thông báo lỗi và nút thử lại (EX-02).

---

## 3.3.2 Screen Layout

*Figure 3.3: OmniGym Store - Membership Packages Catalog View Screen*

Giao diện hiển thị danh mục gói tập theo phong cách GymCore Dark Theme tại màn hình Cửa hàng (`/cua-hang`):
- **Khối Hero Banner nổi bật:**
  - Tiêu đề chính: *"Nâng tầm vóc dáng cùng Đặc quyền hội viên cao cấp"*.
  - Đoạn giới thiệu đăng ký thẻ hội viên và các dịch vụ tập luyện bứt phá giới hạn.
  - Huy hiệu danh mục: *"OMNIGYM STORE"*.
- **Danh sách chuyên gia đào tạo (PT Carousel):**
  - Thanh cuộn ngang hiển thị các huấn luyện viên tiêu biểu kèm đánh giá sao, chuyên môn và liên kết xem hồ sơ chi tiết.
- **Thanh công cụ lọc phân loại (Filter Tabs):**
  - Các nút bấm chuyển đổi nhanh: *"Tất cả gói tập"*, *"Gói hội viên Gym"*, *"Gói luyện PT"*.
- **Lưới hiển thị các thẻ gói thẻ hội viên (Membership Cards Grid):**
  - Hiển thị các gói thẻ lấy trực tiếp từ Database thật (1 Tháng, 3 Tháng, 6 Tháng, 12 Tháng). Mỗi thẻ bao gồm:
    - Huy hiệu "Tiết kiệm X%" màu hổ phách nổi bật trên các gói 3, 6, 12 tháng.
    - Huy hiệu thời hạn (ví dụ: "1 tháng", "3 tháng", "6 tháng", "12 tháng").
    - Tên gói thẻ in đậm, nổi bật (ví dụ: "Gói Hội Viên Bán Niên (6 Tháng)").
    - Mức giá gốc gạch ngang và giá niêm yết chính thức định dạng chuẩn VNĐ tinh gọn, rõ ràng.
    - Danh sách các đặc quyền hội viên (Tập không giới hạn giờ, điểm danh FaceID/QR, đo InBody định kỳ, tủ đồ thông minh, phòng tắm nóng lạnh).
    - Nút bấm hành động chính: Nút *"Đăng ký mua ngay"* dẫn tới màn hình tiếp theo.
- **Trạng thái giao diện:**
  - Skeleton Loading: Khung mờ nhấp nháy khi đang tải dữ liệu.
  - Xử lý lỗi (Error Alert): Hiển thị thông báo khi máy chủ backend gặp sự cố.

---

## 3.3.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `type` (Query Param, Optional) | `Enum ('MEMBERSHIP', 'PT')` | Phân loại gói tập cần tra cứu (mặc định lấy `MEMBERSHIP`) |
| `search` (Query Param, Optional) | `String` | Từ khóa tìm kiếm theo tên gói thẻ |

### Validation Rules

- **Phân quyền truy cập (Authorization):** Chức năng công khai (Public Access), phục vụ cả Khách vãng lai (`Guest`) lẫn Hội viên (`Customer`), không bắt buộc phải có JWT Token trong header.
- **Tính toàn vẹn dữ liệu (Data Integrity):** Hệ thống chỉ lọc và hiển thị các gói tập có trạng thái `is_active = true`. Các gói đã ngừng phát hành hoặc bị tạm ẩn tuyệt đối không hiển thị ra ngoài cho khách xem.
- **Định dạng tìm kiếm:** Chuỗi tìm kiếm được cắt tỉa khoảng trắng thừa (`trim()`) và kiểm tra không phân biệt chữ hoa, chữ thường.
- **Xử lý ngoại lệ (Exception Handling):**
  - **EX-01 (No Packages Available):** Nếu không tìm thấy gói nào phù hợp trong DB, API trả về mảng rỗng `[]` (HTTP 200), giao diện tự động chuyển sang hiển thị màn hình Empty State.
  - **EX-02 (System Error / Network Error):** Khi có sự cố kết nối cơ sở dữ liệu hoặc máy chủ, hệ thống hiển thị thông báo lỗi rõ ràng và nút thử lại, không dùng dữ liệu ảo.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | `UUID (String)` | Mã định danh duy nhất của gói tập trong hệ thống |
| `name` | `String` | Tên niêm yết của gói thẻ hội viên |
| `type` | `Enum` | Loại hình dịch vụ (`MEMBERSHIP`) |
| `price` | `Number (Float)` | Mức giá niêm yết chính thức (đơn vị VNĐ) |
| `durationDays` | `Integer` | Thời hạn sử dụng tính theo ngày |
| `totalSessions` | `Integer` | Tổng số buổi tập (mặc định 0 với thẻ tập tự do) |
| `isActive` | `Boolean` | Cờ trạng thái đang mở bán (`true`) |
| `durationDisplay` | `String` | Chuỗi hiển thị thời hạn thân thiện (tháng/năm) |
