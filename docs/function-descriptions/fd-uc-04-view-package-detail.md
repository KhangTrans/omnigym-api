# 3.4 Function: View Package Detail (UC-04)

## 3.4.1 Function Description

- **Interface:** Web Portal Package Detail Interface (`/cua-hang/[id]`)
- **Data Processing Overview:**
  - Nhận yêu cầu xem thông tin chi tiết một gói thẻ hội viên cụ thể từ Khách vãng lai (Guest) hoặc Hội viên đã đăng nhập (Customer) khi chọn một thẻ gói trên trang Cửa hàng (`/cua-hang`) hoặc truy cập trực tiếp qua đường dẫn `/cua-hang/[id]`.
  - Tiếp nhận tham số đường dẫn (Route Param): `id` (chuỗi định danh UUID của gói thẻ trong cơ sở dữ liệu).
  - Frontend gọi API thông qua Next.js BFF proxy `GET /api/packages/[id]`, chuyển tiếp yêu cầu đến NestJS Backend endpoint `GET /api/packages/:id`.
  - Backend thực thi nghiệp vụ thông qua `PackagesService` và Prisma ORM:
    - Truy vấn cơ sở dữ liệu quan hệ PostgreSQL trong bảng `packages` theo khóa chính `id = pkg_id`.
    - Kiểm tra điều kiện hợp lệ: Gói tập phải tồn tại trong cơ sở dữ liệu và đang ở trạng thái kích hoạt mở bán (`is_active = true`).
    - Nếu gói không tồn tại hoặc đã ngừng phát hành (`is_active = false`), ném ngoại lệ `NotFoundException` (Mã phản hồi HTTP 404 - ngoại lệ **EX-01**).
    - Tính toán chiết khấu kinh tế theo kỳ hạn: So sánh mức giá niêm yết với đơn giá tháng cơ sở (350.000 VNĐ / 30 ngày) để xác định tỷ lệ phần trăm tiết kiệm (`discountPercent`) và số tiền tiết kiệm (`savedAmount`).
    - Tổng hợp danh mục đặc quyền hội viên chi tiết (`benefits`), cơ sở vật chất phòng gym được sử dụng (`facilityPrivileges`) và chính sách điều khoản (`termsAndPolicies`: kích hoạt, bảo lưu ngày tập, chuyển nhượng thẻ, quy định check-in).
  - Đóng gói dữ liệu thành `PackageDetailResponseDto` và trả về mã phản hồi HTTP `200 OK`.
  - Frontend tiếp nhận dữ liệu thật 100% từ Database, render giao diện chi tiết cao cấp theo phong cách GymCore Dark Theme:
    - Thanh điều hướng Breadcrumb và nút quay lại Cửa hàng.
    - Tiêu đề gói, huy hiệu kỳ hạn, huy hiệu tiết kiệm, giá gốc gạch ngang và giá niêm yết chính thức VNĐ.
    - Lưới thẻ đặc quyền hội viên, danh sách khu vực tập luyện và chính sách điều khoản minh bạch.
    - Khung tóm tắt thanh toán dính bên phải (Sticky Sidebar) kèm nút hành động "Đăng ký mua gói ngay" / "Đăng nhập để đăng ký mua" (tự động phát hiện trạng thái phiên đăng nhập).
  - Xử lý các tình huống ngoại lệ: Gói không tồn tại hiển thị màn hình Not Found thân thiện (EX-01); Lỗi máy chủ mạng hiển thị cảnh báo và nút thử lại (EX-02).

---

## 3.4.2 Screen Layout

*Figure 3.4: OmniGym Store - Package Detail View Screen*

Giao diện hiển thị chi tiết gói thẻ hội viên theo phong cách GymCore Dark Theme tại màn hình `/cua-hang/[id]`:

- **Thanh điều hướng Breadcrumb & Nút quay lại (Top Bar):**
  - Đường dẫn phân cấp: *Trang chủ > Cửa hàng > [Tên gói thẻ hội viên]*.
  - Nút *Quay lại Cửa hàng* (Back Button): Điều hướng nhanh về danh mục Cửa hàng `/cua-hang`.
- **Khung thông tin tổng quan gói tập (Header Hero Card):**
  - Huy hiệu phân loại: *"Thẻ Hội Viên Chính Thức"* kèm huy hiệu thời hạn (ví dụ: *"12 tháng (1 năm)"* hoặc *"180 ngày"*).
  - Huy hiệu chiết khấu nổi bật: *"Tiết kiệm X%"* màu hổ phách dành cho các gói kỳ hạn 3, 6, 12 tháng.
  - Tên gói thẻ hội viên (Title) in đậm cỡ lớn (ví dụ: *Gói Hội Viên Toàn Diện (12 Tháng)*).
  - Đoạn văn bản giới thiệu giá trị và mục tiêu tập luyện của gói.
  - Dải thông số nhanh 4 ô: Thời hạn sử dụng, Số buổi tập (Không giới hạn), Khung giờ mở cửa (05:30 - 22:00 hàng ngày), Phương thức điểm danh (FaceID AI & QR Code).
- **Khối Đặc quyền hội viên (Exclusive Privileges & Benefits):**
  - Lưới 2 cột hiển thị các quyền lợi hội viên độc quyền kèm biểu tượng tích xanh ngọc lục bảo: Tập luyện không giới hạn giờ, nhận diện FaceID AI & QR, tủ đồ cá nhân Smart Locker, phòng tắm nóng lạnh, đo chỉ số InBody định kỳ, buổi kèm 1-1 cùng HLV cá nhân (cho gói dài hạn), quyền bảo lưu thẻ.
- **Khối Tiện ích & Cơ sở vật chất (Facility Privileges):**
  - Danh sách có đánh số thứ tự các khu vực tập luyện chuẩn quốc tế tại phòng gym OmniGym: Khu tạ tự do (Free Weights), Khu máy khối kháng lực chuyên sâu (Matrix / Life Fitness), Khu Cardio tim mạch, Khu Functional & Stretching, Khu thay đồ và tắm nóng lạnh.
- **Khối Điều khoản & Chính sách (Terms & Policies):**
  - Các thẻ chính sách minh bạch: Quy định kích hoạt gói thẻ (tự động khi check-in hoặc sau 7 ngày), Chính sách bảo lưu ngày tập theo kỳ hạn, Chính sách chuyển nhượng thẻ chính chủ, Quy định nội quy phòng tập và Chính sách thanh toán an toàn.
- **Khung tóm tắt đơn hàng & Đặt mua (Sticky Order Panel):**
  - Nằm ở cột bên phải, cuộn dính theo màn hình:
    - Tiêu đề: *Bảng giá niêm yết chính thức*.
    - Giá gốc cơ sở gạch ngang (nếu có chiết khấu).
    - Dòng thông báo số tiền tiết kiệm chiết khấu (màu vàng hổ phách).
    - Tổng thanh toán chính thức định dạng chuẩn VNĐ.
    - Nút bấm hành động chính (Primary CTA Button):
      - Trường hợp Hội viên đã đăng nhập: *"Đăng ký mua gói ngay"* (mở modal xác nhận đăng ký / kích hoạt).
      - Trường hợp Khách vãng lai: *"Đăng nhập để đăng ký mua"* (chuyển hướng sang `/login?redirect=/cua-hang/[id]`).
    - Nhãn hiển thị thông tin tài khoản đang thao tác hoặc gợi ý đăng ký tài khoản nhanh.
    - Khối cam kết minh bạch 3 tiêu chí: Kích hoạt tự động khi điểm danh, bảo lưu linh hoạt theo quy chế, thanh toán bảo mật trực tuyến qua PayOS & VNPay.
    - Khối hỗ trợ nhanh: Số hotline lễ tân phòng gym tư vấn trực tiếp.
- **Modal xác nhận đăng ký (Confirmation Dialog):**
  - Hiển thị khi hội viên bấm nút đăng ký mua: Tóm tắt thông tin gói, họ tên hội viên, số tiền thanh toán, hướng dẫn thanh toán trực tuyến hoặc quét mã QR tại quầy lễ tân.
- **Trạng thái giao diện ngoại lệ (Loading & Error States):**
  - Skeleton Loading: Khung mờ hiệu ứng tải trang mượt mà.
  - Thông báo không tìm thấy (EX-01): Hiển thị cảnh báo gói đã ngừng bán kèm nút quay lại danh mục Cửa hàng.
  - Thông báo lỗi mạng (EX-02): Cảnh báo sự cố máy chủ kèm nút thử lại.

---

## 3.4.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` (Route Param, Mandatory) | `UUID (String)` | Mã định danh duy nhất của gói thẻ hội viên cần tra cứu trong cơ sở dữ liệu |

### Validation Rules

- **Phân quyền truy cập (Authorization):** Chức năng công khai (Public Access) phục vụ cả Khách vãng lai (`Guest`) lẫn Hội viên (`Customer`), không bắt buộc có Access Token khi xem thông tin.
- **Ràng buộc mã định danh gói:** Tham số `id` phải có định dạng chuỗi UUID hợp lệ đại diện cho bản ghi gói tập trong bảng `packages`.
- **Trạng thái mở bán (Availability Validation):** Bản ghi gói tập bắt buộc phải có cờ `is_active = true`. Nếu bản ghi bị vô hiệu hóa (`is_active = false`) hoặc không tồn tại trong DB, hệ thống từ chối truy xuất và kích hoạt luồng ngoại lệ **EX-01**.
- **Quy tắc hiển thị (UI Sanitization):** Tuyệt đối không hiển thị mã kỹ thuật nghiệp vụ (`UC-04`, `BR-024`, `EX-01`, `UUID` thô...) lên màn hình người dùng cuối; toàn bộ thông tin hiển thị bằng ngôn ngữ tự nhiên, thân thiện, rõ ràng.
- **Xử lý ngoại lệ (Exception Handling):**
  - **EX-01 (Package Not Found / Inactive):** Trả về HTTP 404 Not Found kèm thông báo lỗi `"Gói tập với mã định danh '{id}' không tồn tại hoặc đã ngừng phát hành."`. Giao diện tự động chuyển sang màn hình thông báo thân thiện và cung cấp liên kết quay lại danh mục Cửa hàng.
  - **EX-02 (Database Connection / Server Error):** Trả về HTTP 500 khi mất kết nối cơ sở dữ liệu. Giao diện hiển thị cảnh báo lỗi và nút bấm "Thử lại".

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | `UUID (String)` | Mã định danh duy nhất của gói tập trong hệ thống |
| `name` | `String` | Tên niêm yết chính thức của gói thẻ hội viên |
| `type` | `Enum ('MEMBERSHIP', 'PT')` | Loại hình dịch vụ gói (Gói thẻ hội viên `MEMBERSHIP`) |
| `price` | `Number (Float)` | Mức giá niêm yết chính thức (đơn vị VNĐ) |
| `durationDays` | `Integer` | Thời hạn sử dụng tính theo ngày (ví dụ: 30, 90, 180, 365) |
| `totalSessions` | `Integer` | Tổng số buổi tập (mặc định 0 với gói tập tự do không giới hạn buổi) |
| `isActive` | `Boolean` | Trạng thái mở bán phát hành gói (`true`) |
| `durationDisplay` | `String` | Chuỗi hiển thị thời hạn thân thiện (ví dụ: "1 tháng", "3 tháng", "6 tháng", "12 tháng (1 năm)") |
| `description` | `String` | Đoạn văn bản giới thiệu tổng quan giá trị và mục tiêu tập luyện của gói |
| `benefits` | `String[]` | Danh sách mảng các đặc quyền và quyền lợi hội viên chi tiết |
| `facilityPrivileges` | `String[]` | Danh mục mảng các khu vực tiện ích cơ sở vật chất phòng gym được sử dụng |
| `termsAndPolicies` | `Object[]` | Danh sách các điều khoản, chính sách kích hoạt, bảo lưu và quy định phòng tập (gồm `title` và `content`) |
| `originalPrice` | `Number (Optional)` | Mức giá gốc tháng cơ sở tính theo kỳ hạn (dùng để gạch ngang khi có chiết khấu) |
| `discountPercent` | `Number (Optional)` | Tỷ lệ phần trăm tiết kiệm chiết khấu so với đơn giá tháng cơ sở (ví dụ: 19%, 28%, 38%) |
| `savedAmount` | `Number (Optional)` | Số tiền tiết kiệm cụ thể tính theo VNĐ |
