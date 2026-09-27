# 3.42.1 Function: Add Gym Information (UC-42.1)

## 3.42.1.1 Function Description
- **Primary Actor:** Administrator (Admin)
- **Interface:** Admin Management Dashboard (`/admin/gym-info/create` hoặc `/admin/gym-settings`)
- **Data Processing Overview:**
  - Tiếp nhận thông tin cấu hình ban đầu của phòng gym từ Quản trị viên (`POST /api/gym-info`), bao gồm: Tên phòng gym (`name`), khẩu hiệu (`slogan`), giới thiệu tổng quan (`description`), biểu trưng (`logoUrl`), ảnh bìa (`bannerUrl`), địa chỉ (`address`), bản đồ nhúng (`mapEmbedUrl`), hotline liên hệ (`hotline`), số điện thoại (`phone`), email liên hệ (`email`), mạng xã hội (`facebook`, `instagram`, `website`), tổng diện tích (`totalArea`), năm thành lập (`establishedYear`), sức chứa tối đa (`capacity`), khung giờ hoạt động theo ngày trong tuần (`operatingHours`), danh sách tiện ích (`amenities`), khu vực tập luyện (`workoutZones`), quy định nội quy phòng tập (`rules`).
  - Kiểm tra tính hợp lệ dữ liệu đầu vào (ValidationPipe): tên, địa chỉ, hotline, email là bắt buộc; email đúng chuẩn RFC; năm thành lập >= 1900; sức chứa >= 1.
  - Kiểm tra cấu hình phòng tập đơn nhất (Single-gym Scope): Kiểm tra xem hồ sơ thông tin phòng gym đã tồn tại trong cơ sở dữ liệu hay chưa.
    - Nếu đã tồn tại bản ghi trước đó, tự động chuyển hướng cập nhật thông tin tương ứng để tránh trùng lặp bản ghi.
    - Nếu chưa có, tạo bản ghi thông tin phòng gym mới trên bảng `GymInformation`.
  - Ghi nhận thông tin người thực hiện thiết lập (`updatedBy = userId`).
  - Trả về thông báo thành công cùng dữ liệu thông tin phòng tập vừa được khởi tạo cho Client.

---

## 3.42.1.2 Screen Layout

*Figure 42.1: Màn hình Thiết lập Thông tin Phòng Gym (Add Gym Information Screen)*

Giao diện dạng bảng biểu quản trị chia thành các nhóm cấu hình theo từng tab hoặc phân khu chức năng:

- **Phần 1 - Thông tin nhận diện thương hiệu:**
  - Tên phòng gym (`name`): ô nhập văn bản bắt buộc, hiển thị trên thanh tiêu đề và hóa đơn.
  - Khẩu hiệu (`slogan`): ô nhập thông điệp thương hiệu.
  - Mô tả giới thiệu (`description`): trình soạn thảo văn bản mô tả quy mô và sứ mệnh.
  - Logo phòng gym (`logoUrl`) & Ảnh bìa (`bannerUrl`): khung tải ảnh hoặc ô nhập đường dẫn ảnh CDN.
- **Phần 2 - Địa chỉ & Kênh liên hệ:**
  - Địa chỉ phòng gym (`address`): ô nhập địa chỉ thực tế bắt buộc.
  - Bản đồ Google Maps nhúng (`mapEmbedUrl`): ô nhập mã nhúng iframe hoặc URL tọa độ vị trí.
  - Hotline hỗ trợ (`hotline`) & Điện thoại bàn (`phone`): ô nhập số liên lạc bắt buộc.
  - Email liên hệ (`email`): ô nhập email chính thức bắt buộc.
  - Kênh mạng xã hội: ô nhập liên kết Website, Facebook, Instagram.
- **Phần 3 - Quy mô & Cơ sở vật chất:**
  - Tổng diện tích (`totalArea`): ví dụ "1500 m2".
  - Năm thành lập (`establishedYear`) & Sức chứa tối đa (`capacity`): ô nhập số nguyên dương.
  - Khung giờ mở cửa (`operatingHours`): lưới thiết lập giờ mở/đóng cửa từ Thứ 2 đến Chủ nhật.
  - Danh mục tiện ích đi kèm (`amenities`): danh sách chọn (Hồ bơi, Sauna, Tủ khóa thông minh, Bãi xe...).
  - Quy định phòng tập (`rules`): danh sách nhập nội quy tập luyện và an toàn.
- **Nút "Lưu Cấu Hình":** Nút bấm chính thực hiện lưu thông tin hệ thống.
- **Nút "Hủy":** Hủy thao tác nhập liệu và quay lại bảng điều khiển tổng quan.

---

## 3.42.1.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `name` | String | Có | Tên chính thức của trung tâm thể hình OmniGym. |
| `address` | String | Có | Địa chỉ thực tế của phòng tập. |
| `hotline` | String | Có | Số điện thoại đường dây nóng hỗ trợ khách hàng. |
| `email` | String | Có | Địa chỉ hòm thư điện tử chính thức của phòng tập. |
| `slogan` | String | Không | Khẩu hiệu đại diện thương hiệu. |
| `description` | String | Không | Bài viết giới thiệu quy mô và tiện ích của phòng tập. |
| `logoUrl` | String | Không | Đường dẫn hình ảnh biểu trưng đại diện. |
| `bannerUrl` | String | Không | Đường dẫn hình ảnh bìa kích thước lớn. |
| `mapEmbedUrl` | String | Không | Đường dẫn mã nhúng bản đồ vị trí phòng tập. |
| `phone` | String | Không | Số điện thoại phụ trợ. |
| `website` | String | Không | Địa chỉ trang web chính thức nếu có. |
| `facebook` | String | Không | Liên kết trang Facebook Fanpage. |
| `instagram` | String | Không | Liên kết tài khoản Instagram. |
| `totalArea` | String | Không | Tổng diện tích mặt sàn phòng tập (ví dụ: "1200 m2"). |
| `establishedYear` | Number | Không | Năm thành lập phòng gym (tối thiểu từ 1900). |
| `capacity` | Number | Không | Sức chứa tối đa số lượng hội viên cùng thời điểm. |
| `operatingHours` | Object | Không | Khung giờ mở cửa, đóng cửa các ngày trong tuần. |
| `amenities` | Array | Không | Danh sách các tiện ích miễn phí và đặc quyền đi kèm. |
| `workoutZones` | Array | Không | Danh sách các khu vực phân khu tập luyện (Cardio, Tạ...). |
| `rules` | Array | Không | Nội quy phòng gym dành cho hội viên. |

### Validation Rules
- **Trường bắt buộc:** `name`, `address`, `hotline`, `email` không được để trống.
- **Định dạng Email:** `email` phải đúng chuẩn định dạng hòm thư điện tử RFC.
- **Năm thành lập:** `establishedYear` nếu nhập phải là số nguyên >= 1900.
- **Sức chứa:** `capacity` nếu nhập phải là số nguyên >= 1.
- **Ràng buộc phòng tập đơn:** Hệ thống quản lý duy nhất 1 cơ sở phòng gym; nếu đã tồn tại bản ghi, hệ thống cập nhật trên bản ghi có sẵn thay vì tạo mới trùng lặp.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (201 Created). |
| `message` | String | Thông báo: "Thiết lập thông tin phòng gym thành công." |
| `data` | Object | Toàn bộ thông tin đối tượng cấu hình phòng gym vừa tạo trong CSDL. |
