# 3.5 Function: View Trainers List (UC-05)

## 3.5.1 Function Description

- **Interface:** Web Portal Trainer Directory Interface (`/huan-luyen-vien`)
- **Data Processing Overview:**
  - Nhận yêu cầu tra cứu danh mục đội ngũ Huấn luyện viên cá nhân (PT) của phòng gym từ Khách vãng lai (`Guest`) hoặc Hội viên đã đăng nhập (`Customer`) khi truy cập phân hệ Huấn luyện viên hoặc thanh điều hướng.
  - Tiếp nhận các tiêu chí tìm kiếm và sắp xếp tùy chọn thông qua query parameters:
    - Từ khóa tìm kiếm `search`: Khớp không phân biệt hoa thường với tên Huấn luyện viên hoặc chuyên môn huấn luyện.
    - Chuyên môn `specialization`: Lọc theo các bộ môn thế mạnh (Tăng cơ & Sức mạnh, Giảm mỡ & Siết nét, Pilates, Yoga, Kickboxing, Powerlifting...).
    - Tiêu chí sắp xếp `sortBy`: Xếp hạng theo đánh giá sao (`rating`), số năm kinh nghiệm (`experience_years`) hoặc họ tên (`name`).
    - Thứ tự sắp xếp `sortOrder`: `desc` (giảm dần) hoặc `asc` (tăng dần).
  - Backend thực thi truy vấn cơ sở dữ liệu quan hệ PostgreSQL thông qua `TrainersService` và Prisma ORM:
    - Áp dụng nghiêm ngặt quy tắc nghiệp vụ **BR-009**: Chỉ lọc các Huấn luyện viên có tài khoản đang hoạt động (`accounts.status = 'ACTIVE'`), trạng thái hồ sơ được duyệt (`approval_status = 'APPROVED'`) và bắt buộc sở hữu ít nhất một chứng chỉ/bằng cấp thể hình đã được Ban quản lý phê duyệt (`trainer_certificates.status = 'APPROVED'`).
    - Áp dụng quy tắc **BR-010**: Sắp xếp linh hoạt theo rating sao trung bình hoặc số năm kinh nghiệm thực chiến.
    - Áp dụng quy tắc **BR-012**: Loại trừ hoàn toàn số điện thoại cá nhân, địa chỉ nhà riêng và mã căn cước công dân khỏi dữ liệu trả về cho khách.
    - Đếm tổng số lượt đánh giá hợp lệ từ bảng `trainer_reviews`.
  - Đóng gói dữ liệu thành mảng `PublicTrainerResponseDto[]` và trả về mã phản hồi HTTP `200 OK`.
  - Frontend render danh sách thẻ Huấn luyện viên trực quan (Trainer Cards Grid) hoàn toàn từ cơ sở dữ liệu thật 100%:
    - Ảnh đại diện chất lượng cao kèm hiệu ứng zoom nhẹ khi rê chuột.
    - Huy hiệu điểm đánh giá sao trung bình và số lượt đánh giá từ học viên.
    - Huy hiệu *"Đã duyệt bằng cấp"* chuẩn chứng thực quốc tế.
    - Số năm kinh nghiệm, họ tên và chuyên môn thế mạnh in đậm nổi bật.
    - Danh sách các chứng chỉ chuyên môn đã kiểm duyệt (NASM, ACE, CSCS, ISSA, Yoga Alliance...).
    - Nút *"Xem hồ sơ"* kích hoạt Drawer trượt từ bên phải hiển thị chi tiết tiểu sử, triết lý rèn luyện và danh sách chứng chỉ đầy đủ.
    - Các nút tương tác nhanh: *"Nhắn tin tư vấn"* (`/tin-nhan?coach=[id]`) và *"Đặt lịch tập ngay"* (`/luyen-tap?trainerId=[id]`).
  - Xử lý các tình huống ngoại lệ: Không tìm thấy kết quả hiển thị Empty State kèm nút đặt lại bộ lọc (EX-01); Lỗi kết nối mạng hiển thị cảnh báo và nút thử lại (EX-02).

---

## 3.5.2 Screen Layout

*Figure 3.5: OmniGym Web - Public Trainers Directory View Screen*

Giao diện danh mục Huấn luyện viên theo phong cách GymCore Dark Theme tại màn hình `/huan-luyen-vien`:

- **Khối Tiêu đề & Giới thiệu (Header Banner):**
  - Huy hiệu nhỏ: *"Đội Ngũ Huấn Luyện Viên Cá Nhân Chuyên Nghiệp"*.
  - Tiêu đề chính: *"Chuyên Gia Đồng Hành Cùng Mục Tiêu Hình Thể"*.
  - Đoạn giới thiệu cam kết 100% PT đạt chuẩn bằng cấp quốc tế, đồng hành cá nhân hóa cùng hội viên.
- **Thanh tìm kiếm & Bộ lọc tương tác (Search & Filter Bar):**
  - Ô nhập tìm kiếm: Ô text kèm biểu tượng kính lúp tìm kiếm theo tên hoặc từ khóa chuyên môn.
  - Dải nút bấm lọc chuyên môn (Specialization Pills): *Tất cả chuyên môn, Tăng Cơ & Sức Mạnh, Giảm Mỡ & Siết Nét, Pilates & Vóc Dáng Nữ, Yoga & Phục Hồi, Kickboxing & HIIT, Powerlifting*.
  - Nút chuyển đổi tiêu chí sắp xếp: *Đánh giá sao cao nhất*, *Kinh nghiệm nhiều nhất*.
- **Lưới thẻ Huấn luyện viên (Trainer Cards Grid):**
  - Hiển thị danh sách thẻ PT 3 cột responsive. Mỗi thẻ bao gồm:
    - Ảnh chân dung huấn luyện viên chuyên nghiệp (kèm gradient overlay bảo vệ tương phản).
    - Huy hiệu sao đánh giá: Nền tối bo tròn hiển thị điểm sao trung bình và tổng lượt đánh giá (ví dụ: `★ 5.0 (120)`).
    - Huy hiệu xác thực: *"Đã duyệt bằng cấp"* màu xanh ngọc lục bảo kèm biểu tượng chứng thực.
    - Nhãn thời gian: *X năm kinh nghiệm*.
    - Họ tên Huấn luyện viên in đậm, đổi màu khi hover.
    - Dòng chuyên môn thế mạnh in hoa màu xanh ngọc.
    - Đoạn tiểu sử/phong cách huấn luyện tóm tắt (3 dòng gọn gàng).
    - Danh sách chứng chỉ nổi bật đã kiểm duyệt kèm chấm tròn xanh.
    - Dải nút hành động: Nút *"Xem hồ sơ"* (mở drawer), Nút icon *"Nhắn tin"* và Nút icon *"Đặt lịch tập"*.
- **Drawer trượt xem nhanh hồ sơ (Quick View Drawer):**
  - Bảng trượt mượt mà từ bên phải khi người dùng bấm "Xem hồ sơ":
    - Header: Avatar, tên, chuyên môn, nút đóng (✕).
    - 3 thẻ chỉ số thống kê: Điểm đánh giá sao, Số năm kinh nghiệm, Số lượt học viên đánh giá.
    - Khối văn bản: Giới thiệu chi tiết triết lý rèn luyện thể chất.
    - Khối chứng chỉ: Liệt kê đầy đủ tên từng chứng chỉ và tổ chức quốc tế cấp bằng.
    - Footer hành động: Nút *"Nhắn tin tư vấn"* và Nút *"Đặt lịch tập ngay"*.
- **Trạng thái giao diện ngoại lệ:**
  - Skeleton Loading: 6 thẻ khung xám nhấp nháy khi đang tải dữ liệu.
  - Empty State (EX-01): Biểu tượng nhóm người, thông báo không tìm thấy kết quả và nút *"Đặt lại bộ lọc"*.
  - Error State (EX-02): Hộp thông báo lỗi mạng màu đỏ kèm nút *"Thử lại"*.

---

## 3.5.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `search` (Query Param, Optional) | `String` | Từ khóa tìm kiếm theo họ tên hoặc chuyên môn của Huấn luyện viên |
| `specialization` (Query Param, Optional) | `String` | Lọc theo phân loại chuyên môn thể hình |
| `sortBy` (Query Param, Optional) | `Enum ('rating', 'experience_years', 'name')` | Tiêu chí sắp xếp danh sách (Mặc định: `'rating'`) |
| `sortOrder` (Query Param, Optional) | `Enum ('asc', 'desc')` | Thứ tự sắp xếp tăng dần hoặc giảm dần (Mặc định: `'desc'`) |

### Validation Rules

- **Phân quyền truy cập (Authorization):** Công khai (Public Access), phục vụ cả Khách vãng lai (`Guest`) lẫn Hội viên (`Customer`), không yêu cầu JWT Token.
- **Ràng buộc kiểm duyệt hồ sơ (BR-009):** Hệ thống bắt buộc lọc các bản ghi thỏa mãn đồng thời:
  - `accounts.status = 'ACTIVE'`: Tài khoản HLV không bị khóa hay tạm ngưng.
  - `trainers.approval_status = 'APPROVED'`: Hồ sơ HLV đã được duyệt vận hành.
  - `trainer_certificates.status = 'APPROVED'`: HLV sở hữu ít nhất một chứng chỉ nghề nghiệp hợp lệ đã được Quản lý phòng gym kiểm tra.
- **Bảo mật dữ liệu cá nhân (BR-012):** Tuyệt đối không trả về số điện thoại cá nhân, địa chỉ nơi ở hoặc số định danh CCCD của Huấn luyện viên trên danh mục công khai.
- **Quy tắc hiển thị (UI Sanitization):** Không hiển thị các mã nội bộ kỹ thuật (`BR-009`, `UC-05`, `EX-01`...) lên màn hình người dùng cuối.
- **Xử lý ngoại lệ (Exception Handling):**
  - **EX-01 (No Trainers Found):** Khi không có HLV nào thỏa mãn điều kiện lọc, API trả về mảng rỗng `[]` (HTTP 200), giao diện tự động hiển thị màn hình Empty State thân thiện và nút đặt lại bộ lọc.
  - **EX-02 (System / Database Connection Error):** Khi mất kết nối cơ sở dữ liệu, API trả về HTTP 500, giao diện hiển thị cảnh báo lỗi và nút bấm "Thử lại".

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | `UUID (String)` | Mã định danh duy nhất của Huấn luyện viên |
| `fullName` | `String` | Họ và tên đầy đủ của Huấn luyện viên |
| `avatarUrl` | `String (Optional)` | Đường dẫn URL ảnh chân dung đại diện |
| `specialization` | `String` | Chuyên môn thế mạnh huấn luyện (vd: Tăng Cơ, Giảm Mỡ, Pilates...) |
| `experienceYears` | `Integer` | Thâm niên số năm kinh nghiệm huấn luyện thực chiến |
| `ratingAvg` | `Number (Float)` | Điểm đánh giá sao trung bình (thang điểm 5.0) |
| `totalReviews` | `Integer` | Tổng số lượt nhận xét và chấm điểm từ hội viên |
| `bio` | `String (Optional)` | Đoạn giới thiệu tóm tắt phong cách và triết lý huấn luyện |
| `verifiedCertificates` | `Object[]` | Danh sách các chứng chỉ chuyên môn đã kiểm duyệt (gồm `name` và `issuingOrg`) |
