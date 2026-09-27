# 3.56.3 Function: Create Gym Facility (UC-56.3)

## 3.56.3.1 Function Description
- **Primary Actor:** Manager
- **Interface:** Manager Management Dashboard (`/manager/facilities/create`)
- **Data Processing Overview:**
  - Tiếp nhận thông tin khai báo thiết bị mới từ Quản lý (`POST /api/facilities`), bao gồm: Tên thiết bị (`name`), phân loại (`category`), số sê-ri (`serialNumber`), nhà sản xuất (`manufacturer`), ngày mua/nhập kho (`purchaseDate`), hạn bảo hành (`warrantyExpiration`), chu kỳ bảo trì định kỳ tính theo ngày (`maintenanceInterval`), ngày bảo trì gần nhất (`lastMaintenanceDate`), ngày bảo trì dự kiến tiếp theo (`nextMaintenanceDate`), ghi chú kỹ thuật (`maintenanceNotes`), vị trí bố trí (`location`), mô tả chi tiết (`description`), ảnh đại diện thiết bị (`imageUrl`), trạng thái ban đầu (`status`).
  - Kiểm tra tính hợp lệ dữ liệu đầu vào (ValidationPipe): tên thiết bị bắt buộc (2-100 ký tự), phân loại danh mục bắt buộc, chu kỳ bảo trì là số nguyên >= 1.
  - Kiểm tra quy tắc nghiệp vụ:
    - **Kiểm tra trùng số sê-ri (EX-01: Duplicate Serial Number):** Nếu người dùng cung cấp `serialNumber`, kiểm tra số sê-ri này đã tồn tại trên thiết bị nào đang hoạt động trong hệ thống hay chưa. Nếu trùng, báo lỗi `BadRequestException`. Nếu bỏ trống, hệ thống tự động sinh mã định danh duy nhất theo cú pháp `EQ-[CATEGORY]-[TIMESTAMP]`.
    - **Tính toán ngày bảo trì kế tiếp:** Nếu không truyền `nextMaintenanceDate`, hệ thống tự động cộng dồn số ngày của chu kỳ bảo trì (`maintenanceInterval`, mặc định 90 ngày) từ ngày bảo trì gần nhất hoặc ngày mua thiết bị.
  - Xử lý lưu trữ cơ sở dữ liệu: Tạo bản ghi thiết bị mới trên bảng `Facility`, gán mã quản lý khởi tạo (`mgrId`), thiết lập mặc định `isDeleted = false` và trạng thái ban đầu (`status = AVAILABLE`).
  - Trả về thông báo thành công và dữ liệu đối tượng thiết bị vừa được tạo cho Client.

---

## 3.56.3.2 Screen Layout

*Figure 56.3: Màn hình Thêm Mới Thiết Bị / Cơ Sở Vật Chất (Create Facility Screen)*

Giao diện gồm biểu mẫu nhập liệu chia thành các nhóm thông số rõ ràng:

- **Tiêu đề Form:** "Thêm Mới Thiết Bị Cơ Sở Vật Chất" kèm nút quay lại danh sách.
- **Nhóm 1 - Thông tin định danh & Phân loại:**
  - Tên thiết bị (`name`): ô nhập văn bản bắt buộc (ví dụ: "Máy chạy bộ Technogym Excite Live Run").
  - Phân loại thiết bị (`category`): dropdown chọn (Cardio, Strength, Free Weights, Recovery, Functional, Amenity).
  - Số sê-ri / Mã tài sản (`serialNumber`): ô nhập mã định danh duy nhất (có gợi ý tự sinh mã nếu để trống).
  - Nhà sản xuất / Thương hiệu (`manufacturer`): ô nhập tên hãng (ví dụ: "Technogym (Italy)").
  - Vị trí bố trí (`location`): ô nhập khu vực đặt máy (ví dụ: "Tầng 1 - Khu Cardio Zone A").
- **Nhóm 2 - Hồ sơ mua sắm & Bảo dưỡng:**
  - Ngày mua nhập kho (`purchaseDate`): date picker.
  - Hạn bảo hành (`warrantyExpiration`): date picker.
  - Chu kỳ bảo dưỡng định kỳ (`maintenanceInterval`): ô nhập số ngày (mặc định: 90 ngày).
  - Ngày bảo trì gần nhất (`lastMaintenanceDate`): date picker.
  - Trạng thái ban đầu (`status`): dropdown chọn (Sẵn sàng hoạt động, Đang bảo trì).
- **Nhóm 3 - Hình ảnh & Mô tả kỹ thuật:**
  - URL ảnh thiết bị (`imageUrl`): ô nhập đường dẫn ảnh xem trước trực tiếp.
  - Ghi chú bảo trì & Mô tả kỹ thuật (`maintenanceNotes`, `description`): vùng soạn thảo văn bản nhiều dòng.
- **Nút "Thêm Mới Thiết Bị":** Nút bấm chính thực hiện gửi dữ liệu lên server.
- **Nút "Hủy":** Đóng biểu mẫu và quay lại danh sách quản lý thiết bị.

---

## 3.56.3.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `name` | String | Có | Tên thiết bị hoặc tiện ích phòng gym (2 - 100 ký tự). |
| `category` | String | Có | Phân loại thiết bị (`CARDIO`, `STRENGTH`, `FREE_WEIGHTS`...). |
| `serialNumber` | String | Không | Số sê-ri duy nhất của máy tập (tối đa 100 ký tự). |
| `manufacturer` | String | Không | Hãng sản xuất hoặc thương hiệu thiết bị. |
| `purchaseDate` | String/Date | Không | Ngày mua sắm nhập kho thiết bị (định dạng YYYY-MM-DD). |
| `warrantyExpiration` | String/Date | Không | Ngày hết hạn bảo hành chính hãng. |
| `maintenanceInterval` | Number | Không | Chu kỳ bảo trì định kỳ tính theo ngày (mặc định: 90 ngày). |
| `lastMaintenanceDate` | String/Date | Không | Ngày thực hiện bảo trì gần nhất. |
| `nextMaintenanceDate` | String/Date | Không | Ngày dự kiến thực hiện bảo trì tiếp theo. |
| `location` | String | Không | Vị trí đặt thiết bị trong phòng gym. |
| `maintenanceNotes` | String | Không | Ghi chú hướng dẫn hoặc nhật ký kỹ thuật. |
| `description` | String | Không | Mô tả tính năng và thông số kỹ thuật. |
| `imageUrl` | String | Không | Đường dẫn hình ảnh minh họa thiết bị. |
| `status` | String | Không | Trạng thái ban đầu (`AVAILABLE`, `MAINT`, mặc định `AVAILABLE`). |

### Validation Rules
- **Trường bắt buộc:** `name` và `category` không được để trống.
- **Ràng buộc duy nhất số sê-ri (EX-01):** Nếu `serialNumber` được nhập, giá trị này không được trùng lặp với bất kỳ thiết bị nào chưa bị xóa trong kho.
- **Độ dài tên thiết bị:** `name` phải có độ dài từ 2 đến 100 ký tự.
- **Chu kỳ bảo trì:** `maintenanceInterval` nếu nhập phải là số nguyên dương >= 1.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (201 Created). |
| `message` | String | Thông báo: "Đăng ký và thêm thiết bị vào kho cơ sở vật chất thành công (UC-56.3)". |
| `data` | Object | Đối tượng thiết bị vừa được tạo mới trong cơ sở dữ liệu. |
