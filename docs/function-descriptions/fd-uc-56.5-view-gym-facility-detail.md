# 3.56.5 Function: View Gym Facility Detail (UC-56.5)

## 3.56.5.1 Function Description
- **Primary Actor:** Manager
- **Interface:** Manager Management Dashboard (`/manager/facilities/:id`)
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu xem chi tiết hồ sơ thiết bị từ Quản lý (`GET /api/facilities/:id`).
  - Truy vấn thông tin thiết bị từ cơ sở dữ liệu trên bảng `Facility` theo mã định danh `id`:
    - Kết nối bảng `Manager` để lấy họ tên và mã số của người quản lý phụ trách tài sản (`fullName`, `managerCode`).
    - Kiểm tra tính tồn tại của thiết bị: Nếu không tìm thấy hoặc thiết bị đã bị đánh dấu xóa mềm (`isDeleted = true`), hệ thống ném ngoại lệ `NotFoundException` (EX-01: Record Not Found).
  - Trả về toàn bộ hồ sơ kỹ thuật, thông số bảo hành, lịch sử bảo dưỡng và trạng thái vận hành của thiết bị cho Client hiển thị.

---

## 3.56.5.2 Screen Layout

*Figure 56.5: Màn hình Chi Tiết Thiết Bị Cơ Sở Vật Chất (Facility Detail Screen)*

Giao diện hiển thị chi tiết theo bố cục 2 cột trực quan:

- **Cột Trái - Hình ảnh & Trạng thái Vận hành:**
  - Khung ảnh lớn của thiết bị / máy tập.
  - Huy hiệu trạng thái vận hành nổi bật (`AVAILABLE` - Sẵn sàng / `MAINT` - Bảo trì / `DECOMMISSIONED` - Ngừng sử dụng).
  - Thẻ thông tin nhanh: Danh mục thiết bị, Vị trí lắp đặt, Nhà sản xuất.
- **Cột Phải - Hồ sơ Kỹ thuật & Bảo dưỡng:**
  - **Thông tin nhận diện:** Tên thiết bị, Số sê-ri / Mã tài sản định danh duy nhất.
  - **Hồ sơ mua sắm:** Ngày nhập kho mua sắm, Ngày hết hạn bảo hành chính hãng.
  - **Lịch trình bảo trì:** Chu kỳ bảo dưỡng định kỳ (ví dụ: 90 ngày), Ngày bảo trì gần nhất, Ngày dự kiến bảo trì kế tiếp.
  - **Quản lý phụ trách:** Họ tên và mã số nhân viên quản lý phụ trách tài sản.
  - **Mô tả & Hướng dẫn sử dụng:** Chi tiết thông số kỹ thuật máy.
  - **Ghi chú kỹ thuật:** Lịch sử ghi chú các lần sửa chữa, thay thế phụ tùng.
- **Thanh Tác Vụ (Action Bar):**
  - Nút "Chỉnh Sửa": Chuyển sang màn hình cập nhật thông tin thiết bị (UC-56.4).
  - Nút "Bảo Trì / Hoàn Tất": Phím tắt nhanh để chuyển đổi qua lại giữa trạng thái `MAINT` và `AVAILABLE`.
  - Nút "Xóa / Thanh Lý": Mở modal xác nhận xóa mềm thiết bị (UC-56.2).
  - Nút "Quay Lại Danh Sách": Trở về danh sách thiết bị (UC-56.1).

---

## 3.56.5.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | UUID/String | Có | Mã định danh duy nhất của thiết bị cần xem chi tiết (truyền qua URL parameter). |

### Validation Rules
- **Định dạng ID:** Mã `id` phải là chuỗi định dạng UUID hợp lệ.
- **Tồn tại bản ghi (EX-01):** Bản ghi thiết bị phải tồn tại trong CSDL và chưa bị đánh dấu xóa (`isDeleted = false`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (200 OK). |
| `message` | String | Thông báo: "Lấy thông tin chi tiết thiết bị thành công". |
| `data.id` | UUID | Mã định danh duy nhất của thiết bị. |
| `data.name` | String | Tên thiết bị hoặc tiện ích. |
| `data.category` | String | Phân loại thiết bị. |
| `data.serialNumber` | String | Số sê-ri máy tập. |
| `data.manufacturer` | String | Thương hiệu sản xuất. |
| `data.purchaseDate` | Date/String | Ngày nhập kho mua sắm. |
| `data.warrantyExpiration` | Date/String | Ngày hết hạn bảo hành. |
| `data.maintenanceInterval` | Number | Chu kỳ bảo trì định kỳ (ngày). |
| `data.lastMaintenanceDate` | Date/String | Ngày bảo dưỡng gần nhất. |
| `data.nextMaintenanceDate` | Date/String | Ngày bảo dưỡng dự kiến tiếp theo. |
| `data.location` | String | Vị trí đặt thiết bị trong phòng tập. |
| `data.status` | String | Trạng thái hoạt động (`AVAILABLE`, `MAINT`, `DECOMMISSIONED`). |
| `data.description` | String | Mô tả tính năng và thông số kỹ thuật. |
| `data.maintenanceNotes` | String | Ghi chú bảo trì kỹ thuật. |
| `data.imageUrl` | String | Đường dẫn ảnh của thiết bị. |
| `data.managers` | Object | Thông tin Quản lý phụ trách (`fullName`, `managerCode`). |
