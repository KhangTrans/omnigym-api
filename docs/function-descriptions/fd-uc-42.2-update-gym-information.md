# 3.42.2 Function: Update Gym Information (UC-42.2)

## 3.42.2.1 Function Description
- **Primary Actor:** Administrator (Admin)
- **Interface:** Admin Management Dashboard (`/admin/gym-info/edit` hoặc `/admin/gym-settings`)
- **Data Processing Overview:**
  - Tiếp nhận các trường thông tin cần cập nhật từ Quản trị viên (`PUT /api/gym-info`), cho phép sửa đổi linh hoạt bất kỳ thuộc tính nào của phòng gym: Tên, địa chỉ, hotline, giờ hoạt động, tiện ích, nội quy, mạng xã hội, ảnh đại diện...
  - Kiểm tra tính hợp lệ dữ liệu đầu vào (ValidationPipe): kiểm tra định dạng email, số nguyên hợp lệ của năm thành lập và sức chứa nếu có cập nhật.
  - Xử lý lưu trữ cơ sở dữ liệu:
    - Tìm kiếm bản ghi thông tin phòng tập hiện hữu trên bảng `GymInformation`.
    - Nếu chưa tồn tại bản ghi nào, hệ thống tự động khởi tạo mới bản ghi với dữ liệu gửi lên.
    - Nếu đã tồn tại, thực hiện cập nhật các trường thông tin mới, đồng thời ghi nhận mã người cập nhật (`updatedBy = userId`) và thời điểm cập nhật mới nhất (`updatedAt = NOW()`).
  - Phản hồi kết quả cập nhật thành công và dữ liệu mới nhất về cho phía Client.

---

## 3.42.2.2 Screen Layout

*Figure 42.2: Màn hình Chỉnh Sửa Cấu Hình Phòng Gym (Update Gym Information Screen)*

Giao diện chỉnh sửa tích hợp dữ liệu cũ được điền sẵn (pre-filled form) để Quản trị viên dễ dàng theo dõi và điều chỉnh:

- **Thanh trạng thái đầu trang:** Hiển thị thời gian cập nhật lần cuối (`updatedAt`) và mã người cập nhật gần nhất.
- **Biểu mẫu chỉnh sửa đa nhóm (Multi-section Form):**
  - **Nhóm 1 - Nhận diện & Truyền thông:** Tên phòng gym, slogan, mô tả giới thiệu, ô xem trước logo và ảnh bìa kèm nút thay đổi hình ảnh.
  - **Nhóm 2 - Liên hệ & Vị trí:** Ô sửa địa chỉ, hotline, số điện thoại bàn, email liên hệ, liên kết mạng xã hội và khung kiểm tra bản đồ Google Maps.
  - **Nhóm 3 - Quy mô & Vận hành:** Khung giờ hoạt động các ngày, sức chứa tối đa, diện tích.
  - **Nhóm 4 - Tiện ích & Quy chuẩn:** Danh sách tags tiện ích (cho phép thêm/xóa tag), danh mục quy định nội quy phòng tập.
- **Nút "Lưu Thay Đổi":** Nút bấm chính xác nhận lưu các sửa đổi vào hệ thống.
- **Nút "Đặt Lại":** Khôi phục lại các giá trị gốc ban đầu trước khi sửa đổi.
- **Hộp thoại thông báo:** Hiển thị thông báo thành công hoặc cảnh báo lỗi nếu dữ liệu đầu vào không hợp lệ.

---

## 3.42.2.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `name` | String | Không | Tên phòng gym cập nhật. |
| `address` | String | Không | Địa chỉ thực tế mới của phòng gym. |
| `hotline` | String | Không | Số đường dây nóng liên hệ mới. |
| `email` | String | Không | Địa chỉ email quản trị liên hệ mới. |
| `slogan` | String | Không | Khẩu hiệu đại diện thương hiệu. |
| `description` | String | Không | Nội dung giới thiệu phòng gym cập nhật. |
| `logoUrl` | String | Không | Đường dẫn ảnh logo mới. |
| `bannerUrl` | String | Không | Đường dẫn ảnh banner mới. |
| `mapEmbedUrl` | String | Không | Đường dẫn mã nhúng bản đồ mới. |
| `phone` | String | Không | Số điện thoại bàn mới. |
| `website` | String | Không | Địa chỉ website mới. |
| `facebook` | String | Không | Liên kết trang Facebook mới. |
| `instagram` | String | Không | Liên kết trang Instagram mới. |
| `totalArea` | String | Không | Diện tích sàn tập cập nhật. |
| `establishedYear` | Number | Không | Năm thành lập điều chỉnh (>= 1900). |
| `capacity` | Number | Không | Sức chứa tối đa cập nhật (>= 1). |
| `operatingHours` | Object | Không | Khung giờ hoạt động cập nhật. |
| `amenities` | Array | Không | Danh sách tiện ích cập nhật. |
| `workoutZones` | Array | Không | Danh sách phân khu tập luyện cập nhật. |
| `rules` | Array | Không | Danh sách nội quy quy định cập nhật. |

### Validation Rules
- **Định dạng Email:** Nếu `email` được cung cấp, chuỗi phải đúng định dạng hòm thư điện tử RFC.
- **Năm thành lập:** `establishedYear` nếu nhập phải là số nguyên >= 1900.
- **Sức chứa:** `capacity` nếu nhập phải là số nguyên >= 1.
- **Giá trị chuỗi:** Các trường chuỗi không được chứa khoảng trắng thừa ở hai đầu.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (200 OK). |
| `message` | String | Thông báo: "Cập nhật thông tin phòng gym thành công." |
| `data` | Object | Đối tượng hồ sơ phòng gym sau khi đã lưu trữ thay đổi trong CSDL. |
