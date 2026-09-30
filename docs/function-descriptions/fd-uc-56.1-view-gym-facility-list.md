# 3.56.1 Function: View Gym Facility List (UC-56.1)

## 3.56.1.1 Function Description
- **Primary Actor:** Manager
- **Interface:** Manager Management Dashboard (`/manager/facilities` hoặc `/manager/inventory`)
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu truy vấn danh sách thiết bị và cơ sở vật chất từ Quản lý (`GET /api/facilities`), kèm các tham số tìm kiếm, phân trang và bộ lọc: từ khóa (`search`), phân loại thiết bị (`category`), trạng thái vận hành (`status`), số trang (`page`), số lượng bản ghi mỗi trang (`limit`), trường sắp xếp (`sortBy`), thứ tự sắp xếp (`sortOrder`).
  - Kiểm tra và chuẩn hóa các tham số truy vấn: mặc định `page = 1`, `limit = 10`, `isDeleted = false`.
  - Thực thi truy vấn cơ sở dữ liệu trên bảng `Facility`:
    - Lọc theo từ khóa: tìm kiếm tương đối không phân biệt hoa thường theo tên thiết bị (`name`), số sê-ri (`serialNumber`), nhà sản xuất (`manufacturer`) hoặc vị trí khu vực (`location`).
    - Lọc theo danh mục: `CARDIO`, `STRENGTH`, `FREE_WEIGHTS`, `RECOVERY`, `FUNCTIONAL`, `AMENITY` (hoặc `ALL`).
    - Lọc theo trạng thái: `AVAILABLE` (Sẵn sàng), `MAINT` (Đang bảo trì), `DECOMMISSIONED` (Đã thanh lý/ngừng dùng) hoặc `ALL`.
    - Kết nối bảng `Manager` để lấy họ tên và mã số của người quản lý phụ trách tài sản.
    - Tính toán tổng số lượng bản ghi, số trang và thống kê số lượng thiết bị theo từng trạng thái vận hành.
  - Trả về danh sách thiết bị kèm thông tin phân trang và số liệu thống kê tổng hợp.

---

## 3.56.1.2 Screen Layout

*Figure 56.1: Màn hình Danh sách Thiết bị & Cơ sở vật chất (Gym Facility Inventory Screen)*

Giao diện bao gồm thanh công cụ tra cứu, bảng dữ liệu lưới và khối thống kê tổng quan:

- **Khối Thẻ Thống Kê Nhanh (Summary Cards):** 
  - Tổng số lượng thiết bị.
  - Số thiết bị sẵn sàng hoạt động (`AVAILABLE` - màu xanh).
  - Số thiết bị đang bảo trì sửa chữa (`MAINT` - màu vàng cam).
  - Số thiết bị đã ngừng sử dụng/thanh lý (`DECOMMISSIONED` - màu xám).
- **Thanh Công Cụ Tìm Kiếm & Bộ Lọc (Toolbar):**
  - Ô tìm kiếm: Nhập từ khóa tên máy tập, mã serial, nhà sản xuất hoặc vị trí tầng/khu vực.
  - Dropdown lọc Danh mục: Tất cả, Máy tập Cardio, Máy tập Kháng lực, Tạ rời, Tiện ích...
  - Dropdown lọc Trạng thái: Tất cả, Hoạt động tốt, Đang bảo trì, Ngừng sử dụng.
  - Nút "+ Thêm Thiết Bị": Nút hành động nổi bật dẫn sang trang thêm mới thiết bị (UC-56.3).
- **Bảng Danh Sách Thiết Bị (Data Table):**
  - Cột 1: Ảnh minh họa thiết bị.
  - Cột 2: Tên thiết bị & Nhà sản xuất.
  - Cột 3: Số sê-ri / Mã tài sản.
  - Cột 4: Phân loại danh mục.
  - Cột 5: Vị trí đặt thiết bị trong phòng gym.
  - Cột 6: Trạng thái vận hành (Badge màu trực quan: Xanh/Vàng/Đỏ).
  - Cột 7: Ngày bảo trì gần nhất & Ngày bảo trì dự kiến tiếp theo.
  - Cột 8: Thao tác (Xem chi tiết, Sửa thông tin, Xóa/Thanh lý).
- **Phân Trang (Pagination Controls):** Các nút chuyển trang (Trang trước, Trang sau, số trang cụ thể) và chọn số dòng hiển thị (10, 20, 50 dòng/trang).

---

## 3.56.1.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `search` | String | Không | Từ khóa tìm kiếm theo tên máy, số sê-ri, nhà sản xuất, vị trí. |
| `category` | String | Không | Lọc theo danh mục (`CARDIO`, `STRENGTH`, `FREE_WEIGHTS`, `RECOVERY`, `FUNCTIONAL`, `AMENITY`, `ALL`). |
| `status` | String | Không | Lọc theo trạng thái vận hành (`AVAILABLE`, `MAINT`, `DECOMMISSIONED`, `ALL`). |
| `page` | Number | Không | Số trang cần xem (mặc định: 1, tối thiểu 1). |
| `limit` | Number | Không | Số bản ghi trên mỗi trang (mặc định: 10, tối đa 100). |
| `sortBy` | String | Không | Trường sắp xếp danh sách (mặc định: `createdAt`). |
| `sortOrder` | String | Không | Thứ tự sắp xếp: `asc` (tăng dần) hoặc `desc` (giảm dần, mặc định). |

### Validation Rules
- **Phân trang:** `page` và `limit` phải là số nguyên dương >= 1.
- **Trạng thái loại trừ mặc định:** Bản ghi bị đánh dấu xóa mềm (`isDeleted: true`) bị loại bỏ khỏi danh sách thông thường trừ khi người dùng chọn lọc trạng thái `DECOMMISSIONED`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (200 OK). |
| `message` | String | Thông báo: "Lấy danh sách cơ sở vật chất & thiết bị thành công". |
| `data` | Array | Mảng chứa danh sách các thiết bị phù hợp với điều kiện tìm kiếm. |
| `data[].id` | UUID | Mã định danh duy nhất của thiết bị. |
| `data[].name` | String | Tên thiết bị hoặc tiện ích. |
| `data[].category` | String | Phân loại thiết bị. |
| `data[].serialNumber` | String | Số sê-ri định danh tài sản. |
| `data[].status` | String | Trạng thái hoạt động (`AVAILABLE`, `MAINT`, `DECOMMISSIONED`). |
| `data[].location` | String | Vị trí đặt thiết bị trong phòng gym. |
| `data[].managers` | Object | Thông tin Quản lý phụ trách tài sản. |
| `meta.page` | Number | Trang hiện tại. |
| `meta.limit` | Number | Số lượng phần tử mỗi trang. |
| `meta.total` | Number | Tổng số bản ghi thỏa mãn điều kiện lọc. |
| `meta.totalPages` | Number | Tổng số trang. |
| `meta.stats` | Object | Thống kê số lượng thiết bị theo trạng thái vận hành. |
