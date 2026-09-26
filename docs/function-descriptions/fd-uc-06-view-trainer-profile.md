# 3.6 Function: View Trainer Profile (UC-06)

## 3.6.1 Function Description

- **Interface:** Web Portal Trainer Profile Interface (`/huan-luyen-vien/[id]`)
- **Data Processing Overview:**
  - Nhận yêu cầu xem thông tin chi tiết hồ sơ của một Huấn luyện viên cá nhân (PT) cụ thể từ Khách vãng lai (`Guest`) hoặc Hội viên đã đăng nhập (`Customer`) khi người dùng nhấp vào bất kỳ vị trí nào trên thẻ HLV tại trang danh mục (`/huan-luyen-vien`) hoặc truy cập trực tiếp qua đường dẫn `/huan-luyen-vien/[id]`.
  - Tiếp nhận tham số đường dẫn (Route Param): `id` (mã định danh UUID duy nhất của Huấn luyện viên trong cơ sở dữ liệu).
  - Frontend gọi API thông qua Next.js BFF proxy `GET /api/trainers/[id]`, chuyển tiếp yêu cầu đến NestJS Backend endpoint công khai `GET /api/trainers/:id`.
  - Backend thực thi nghiệp vụ thông qua `TrainersService` và Prisma ORM:
    - Truy vấn cơ sở dữ liệu quan hệ PostgreSQL trong bảng `trainers` kết hợp với bảng `accounts` theo khóa chính `id = trn_id`.
    - Kiểm tra điều kiện hợp lệ: Huấn luyện viên phải tồn tại trong cơ sở dữ liệu, tài khoản đang hoạt động (`accounts.status = 'ACTIVE'`) và trạng thái phê duyệt hợp lệ (`approval_status = 'APPROVED'`).
    - Nếu không tìm thấy HLV hoặc HLV đã bị khóa/ngừng hoạt động, ném ngoại lệ `NotFoundException` (Mã phản hồi HTTP 404 - chuẩn ngoại lệ **EX-01**).
    - Áp dụng nghiêm ngặt quy tắc nghiệp vụ **BR-011**:
      - Thống kê tổng số buổi dạy thực tế đã hoàn thành (`completedSessions`) từ bảng `workout_sessions` với trạng thái `COMPLETED`.
      - Đếm số lượng học viên đang theo học thực tế từ các hợp đồng gói tập PT đang có hiệu lực (`customer_packages.status = 'ACTIVE'`).
      - Chỉ truy xuất các chứng chỉ nghề nghiệp quốc tế đã được Ban Quản Lý phê duyệt (`trainer_certificates.status = 'APPROVED'`).
      - Truy xuất danh sách đánh giá và nhận xét gần đây từ học viên thật từ bảng `trainer_reviews` kết hợp bảng `customers`.
    - Áp dụng quy tắc **BR-012**: Che giấu bảo mật số điện thoại cá nhân (định dạng `090****456`) và ẩn hoàn toàn địa chỉ nhà riêng để bảo vệ quyền riêng tư cho HLV.
    - Truy vấn danh mục các gói tập huấn luyện PT mở bán (`packages` có `type = 'PT'` và `isActive = true`).
  - Đóng gói dữ liệu thành `TrainerProfileResponseDto` và trả về mã phản hồi HTTP `200 OK`.
  - Frontend nhận dữ liệu thật 100% từ Database, render giao diện trang hồ sơ chi tiết cao cấp theo phong cách GymCore Dark Theme:
    - Thanh điều hướng Breadcrumb phân cấp và nút quay lại danh mục Huấn luyện viên.
    - Khung Profile Header nổi bật với ảnh chân dung lớn, nhãn Active Trainer, huy hiệu chứng thực bằng cấp (**BR-009**), thâm niên kinh nghiệm, họ tên và chuyên môn thế mạnh.
    - Dải 4 ô thông số nhanh: Điểm đánh giá sao trung bình, Tổng lượt đánh giá từ học viên, Tổng số buổi dạy hoàn thành thực tế và Số năm kinh nghiệm.
    - Khối Tiểu sử & Triết lý rèn luyện thể chất chi tiết.
    - Khối Danh sách Chứng chỉ chuyên môn quốc tế đã kiểm duyệt (NASM, ACE, CSCS, STOTT Pilates...) kèm tên tổ chức cấp bằng.
    - Khối Các gói tập PT 1:1 mở bán kèm giá niêm yết, thời hạn, số buổi và nút chọn gói.
    - Khối Đánh giá & Nhận xét chân thực từ học viên kèm phản hồi từ chính Huấn luyện viên.
    - Khung hành động dính bên phải (Sticky Action Panel) kèm nút *"Đặt lịch tập kèm 1:1"* (`/luyen-tap?trainerId=[id]`) và nút *"Nhắn tin tư vấn trực tiếp"* (`/tin-nhan?coach=[id]`).
  - Tự động cuộn mượt mà lên đỉnh trang khi chuyển đến (`scrollToTop`), loại bỏ hoàn toàn hiện tượng cuộn nền cũ.
  - Xử lý các trạng thái ngoại lệ: HLV không tồn tại hiển thị màn hình Not Found thân thiện (EX-01); Lỗi mạng máy chủ hiển thị cảnh báo và nút thử lại (EX-02).

---

## 3.6.2 Screen Layout

*Figure 3.6: OmniGym Web - Trainer Comprehensive Profile Screen*

Giao diện hiển thị chi tiết hồ sơ Huấn luyện viên theo phong cách GymCore Dark Theme tại màn hình `/huan-luyen-vien/[id]`:

- **Thanh điều hướng Breadcrumb & Nút quay lại (Top Bar):**
  - Đường dẫn phân cấp: *Trang chủ > Huấn luyện viên > [Họ và tên HLV]*.
  - Nút *Quay lại danh sách Huấn luyện viên* (Back Button): Điều hướng nhanh về trang danh mục `/huan-luyen-vien`.
- **Khung thông tin tổng quan hồ sơ (Hero Profile Header Card):**
  - Khung ảnh chân dung chất lượng cao bo tròn góc mềm mại với viền ngọc lục bảo nổi bật và nhãn trạng thái *Active Trainer*.
  - Huy hiệu xác thực: *"Đã kiểm duyệt bằng cấp (BR-009)"* kèm huy hiệu thâm niên *X năm kinh nghiệm*.
  - Họ tên đầy đủ Huấn luyện viên (Title) in đậm cỡ lớn (ví dụ: *Master PT Lê Minh Tú*).
  - Dòng chuyên môn thế mạnh in hoa màu xanh ngọc (ví dụ: *HYPERTROPHY TĂNG CƠ & SỨC MẠNH*).
  - Dải 4 ô thông số thành tích:
    - *Đánh giá:* Điểm sao trung bình / 5.0 (ví dụ: ★ 5.0 / 5.0).
    - *Học viên đánh giá:* Tổng số lượt nhận xét từ hội viên.
    - *Buổi dạy hoàn thành:* Tổng số buổi dạy 1:1 thực tế tại OmniGym.
    - *Kinh nghiệm:* Thâm niên năm làm nghề huấn luyện viên thể hình.
- **Khối Tiểu sử & Triết lý huấn luyện (Bio & Philosophy):**
  - Đoạn văn bản giới thiệu quá trình đào tạo học thuật, bằng cấp đại học chuyên ngành và triết lý rèn luyện thể chất, cơ sinh học vận động (biomechanics).
- **Khối Chứng chỉ chuyên môn quốc tế (Verified Credentials):**
  - Danh sách từng chứng chỉ nghề nghiệp quốc tế uy tín kèm biểu tượng tích xanh: Tên chứng chỉ, tổ chức cấp bằng (NASM, ACE, CSCS, STOTT Pilates...), huy hiệu trạng thái *APPROVED*.
- **Khối Gói huấn luyện PT 1:1 đang nhận dạy (Available PT Packages):**
  - Lưới các thẻ gói tập huấn luyện cá nhân: Số buổi, thời hạn ngày, tên gói, giá niêm yết chuẩn VNĐ và nút bấm *"Chọn gói"*.
- **Khối Đánh giá & Nhận xét từ học viên (Client Reviews):**
  - Điểm sao trung bình nổi bật ở góc trên.
  - Từng thẻ nhận xét gồm: Avatar chữ cái học viên, tên học viên, ngày đăng, dải 5 sao vàng, nội dung cảm nhận chi tiết sau quá trình tập luyện và khối phản hồi cảm ơn từ chính Huấn luyện viên.
- **Khung đặt lịch & Tư vấn dính bên phải (Sticky Action Panel):**
  - Nằm ở cột bên phải, cuộn dính theo màn hình:
    - Tiêu đề: *Đồng hành cùng Huấn luyện viên [Tên HLV]*.
    - Nút hành động chính 1: *"Đặt lịch tập kèm 1:1"* dẫn tới giao diện đặt lịch tập.
    - Nút hành động chính 2: *"Nhắn tin tư vấn trực tiếp"* dẫn tới kênh trò chuyện với HLV (`/tin-nhan?coach=[id]`).
    - Dải 3 cam kết chất lượng: Kèm riêng 1:1 chỉnh chuẩn kỹ thuật, thiết kế thực đơn dinh dưỡng cá nhân hóa, đo chỉ số InBody định kỳ.
    - Khối hỗ trợ nhanh: Số hotline lễ tân phòng gym tư vấn tại quầy.
- **Trạng thái giao diện ngoại lệ:**
  - Skeleton Loading: Khung mờ hiệu ứng tải trang mượt mà.
  - Thông báo không tìm thấy (EX-01): Hiển thị cảnh báo HLV không tồn tại hoặc đã ngừng hoạt động kèm liên kết quay lại danh mục.
  - Thông báo lỗi mạng (EX-02): Cảnh báo sự cố máy chủ kèm nút thử lại.

---

## 3.6.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` (Route Param, Mandatory) | `UUID (String)` | Mã định danh duy nhất của Huấn luyện viên cần xem hồ sơ trong cơ sở dữ liệu |

### Validation Rules

- **Phân quyền truy cập (Authorization):** Công khai (Public Access), phục vụ cả Khách vãng lai (`Guest`) lẫn Hội viên (`Customer`), không yêu cầu JWT Token.
- **Ràng buộc mã định danh:** Tham số `id` phải có định dạng chuỗi UUID hợp lệ đại diện cho bản ghi Huấn luyện viên trong bảng `trainers`.
- **Trạng thái hoạt động (Profile Status Validation):** Huấn luyện viên bắt buộc phải có tài khoản đang hoạt động (`accounts.status = 'ACTIVE'`) và hồ sơ được duyệt (`trainers.approval_status = 'APPROVED'`). Nếu bản ghi bị khóa hoặc không tồn tại, kích hoạt ngoại lệ **EX-01**.
- **Bảo mật thông tin cá nhân (BR-012):** Số điện thoại cá nhân bắt buộc phải được che giấu (`maskPhone`), địa chỉ riêng tư và số CCCD không bao giờ được cung cấp ra ngoài.
- **Quy tắc hiển thị (UI Sanitization):** Tuyệt đối không hiển thị mã kỹ thuật nghiệp vụ (`UC-06`, `BR-011`, `EX-01`, UUID thô...) lên màn hình người dùng cuối.
- **Xử lý ngoại lệ (Exception Handling):**
  - **EX-01 (Trainer Not Found / Inactive):** Trả về HTTP 404 Not Found kèm thông báo lỗi. Giao diện hiển thị màn hình Empty State thân thiện kèm nút quay lại danh mục Huấn luyện viên.
  - **EX-02 (Database Connection / Server Error):** Trả về HTTP 500 khi mất kết nối cơ sở dữ liệu. Giao diện hiển thị cảnh báo lỗi và nút bấm "Thử lại".

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | `UUID (String)` | Mã định danh duy nhất của Huấn luyện viên |
| `fullName` | `String` | Họ và tên đầy đủ của Huấn luyện viên |
| `email` | `String` | Địa chỉ email liên hệ công việc |
| `phone` | `String` | Số điện thoại đã được che giấu bảo mật (vd: `090****456`) |
| `avatarUrl` | `String (Optional)` | Đường dẫn URL ảnh chân dung đại diện |
| `specialization` | `String` | Chuyên môn thế mạnh huấn luyện (vd: Tăng Cơ, Giảm Mỡ, Pilates...) |
| `experienceYears` | `Integer` | Thâm niên số năm kinh nghiệm huấn luyện thực chiến |
| `bio` | `String (Optional)` | Đoạn giới thiệu chi tiết tiểu sử và triết lý huấn luyện |
| `approvalStatus` | `String` | Trạng thái phê duyệt hồ sơ (`APPROVED`) |
| `ratingAvg` | `Number (Float)` | Điểm đánh giá sao trung bình (thang điểm 5.0) |
| `reviewCount` | `Integer` | Tổng số lượt nhận xét từ hội viên |
| `completedSessions` | `Integer` | Tổng số buổi dạy 1:1 thực tế đã hoàn thành tại phòng gym |
| `activeClients` | `Integer` | Số lượng học viên đang theo học hiện tại |
| `joinedDate` | `Date / String` | Ngày gia nhập đội ngũ phòng gym |
| `certificates` | `Object[]` | Danh sách các chứng chỉ chuyên môn quốc tế đã kiểm duyệt (gồm `id`, `name`, `issuer`, `status`) |
| `packages` | `Object[]` | Danh mục các gói tập huấn luyện PT kèm 1:1 mở bán (gồm `id`, `name`, `price`, `durationDays`, `totalSessions`) |
| `reviews` | `Object[]` | Danh sách đánh giá gần đây từ học viên thật (gồm `id`, `customerName`, `rating`, `comment`, `replyComment`, `createdAt`) |
