# 3.56.4 Function: Update Gym Facility (UC-56.4)

## 3.56.4.1 Function Description
- **Primary Actor:** Manager
- **Interface:** Manager Management Dashboard (`/manager/facilities/:id/edit`)
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu cập nhật thông tin hoặc chuyển đổi trạng thái thiết bị từ Quản lý (`PUT /api/facilities/:id`), bao gồm: Các thuộc tính kỹ thuật cần sửa đổi, trạng thái vận hành mới (`status`), ngày bảo trì, ghi chú kỹ thuật, vị trí đặt thiết bị.
  - Kiểm tra sự tồn tại của thiết bị trong cơ sở dữ liệu:
    - Tìm kiếm thiết bị theo `id` trên bảng `Facility`.
    - Nếu không tìm thấy hoặc thiết bị đã bị xóa mềm (`isDeleted = true`), hệ thống ném ngoại lệ `NotFoundException` (EX-02: Asset Not Found).
  - Kiểm tra ràng buộc duy nhất số sê-ri (EX-01: Duplicate Serial Number): Nếu số sê-ri `serialNumber` bị thay đổi, kiểm tra để đảm bảo không trùng với số sê-ri của bất kỳ thiết bị nào khác đang hoạt động.
  - Xử lý chuyển đổi trạng thái nghiệp vụ (AF-1: Return to Operational Status):
    - Nếu thiết bị được chuyển trạng thái từ đang bảo trì (`MAINT`) quay trở về hoạt động bình thường (`AVAILABLE`), hệ thống tự động ghi nhận thời điểm hoàn tất bảo trì (`lastMaintenanceDate = NOW()`) và tự động tính toán lại ngày bảo trì dự kiến kế tiếp (`nextMaintenanceDate = NOW() + maintenanceInterval ngày`).
  - Cập nhật các trường thông tin thay đổi vào bảng `Facility` trong CSDL.
  - Trả về thông báo thành công và dữ liệu thiết bị sau khi cập nhật.

---

## 3.56.4.2 Screen Layout

*Figure 56.4: Màn hình Cập Nhật Thiết Bị / Cơ Sở Vật Chất (Update Facility Screen)*

Giao diện chỉnh sửa tích hợp biểu mẫu điền sẵn dữ liệu hiện tại của thiết bị:

- **Huy hiệu Trạng thái Hiện tại (Current Status Badge):** Hiển thị trạng thái máy tập hiện tại (Đang hoạt động / Đang bảo trì / Ngừng sử dụng).
- **Phân nhóm thông tin chỉnh sửa:**
  - **Tên & Danh mục:** Ô sửa tên thiết bị, dropdown chọn lại phân loại.
  - **Số sê-ri & Hãng:** Ô sửa số sê-ri (hiển thị cảnh báo trùng lặp tức thì), nhà sản xuất.
  - **Trạng thái vận hành:** Dropdown chuyển đổi trạng thái hoạt động:
    - `AVAILABLE` (Sẵn sàng hoạt động).
    - `MAINT` (Đang bảo trì / Hỏng hóc).
    - `DECOMMISSIONED` (Ngừng sử dụng).
  - **Lịch trình bảo dưỡng:** Ô cập nhật chu kỳ bảo trì, ngày bảo dưỡng gần nhất, ngày hẹn bảo trì tiếp theo.
  - **Vị trí & Nhật ký sửa chữa:** Ô sửa vị trí phân bổ trong phòng gym, vùng văn bản cập nhật ghi chú bảo dưỡng (ví dụ: "Đã thay dầu động cơ và thay dây cáp kéo xô").
- **Nút "Lưu Cập Nhật":** Nút bấm chính gửi dữ liệu cập nhật về máy chủ.
- **Nút "Hủy Bỏ":** Hủy thao tác sửa và quay lại màn hình chi tiết thiết bị.

---

## 3.56.4.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | UUID/String | Có | Mã định danh thiết bị cần cập nhật (truyền qua URL parameter). |
| `name` | String | Không | Tên thiết bị cập nhật. |
| `category` | String | Không | Phân loại thiết bị mới. |
| `serialNumber` | String | Không | Số sê-ri mới của thiết bị. |
| `manufacturer` | String | Không | Nhà sản xuất / thương hiệu mới. |
| `purchaseDate` | String/Date | Không | Ngày mua cập nhật. |
| `warrantyExpiration` | String/Date | Không | Hạn bảo hành cập nhật. |
| `maintenanceInterval` | Number | Không | Chu kỳ bảo dưỡng tính theo ngày cập nhật. |
| `lastMaintenanceDate` | String/Date | Không | Ngày bảo dưỡng gần nhất cập nhật. |
| `nextMaintenanceDate` | String/Date | Không | Ngày hẹn bảo dưỡng tiếp theo cập nhật. |
| `location` | String | Không | Vị trí đặt thiết bị cập nhật. |
| `maintenanceNotes` | String | Không | Ghi chú bảo dưỡng kỹ thuật cập nhật. |
| `description` | String | Không | Mô tả thiết bị cập nhật. |
| `imageUrl` | String | Không | Đường dẫn ảnh mới của máy tập. |
| `status` | String | Không | Trạng thái vận hành (`AVAILABLE`, `MAINT`, `DECOMMISSIONED`). |

### Validation Rules
- **Tồn tại bản ghi (EX-02):** Thiết bị phải tồn tại trong CSDL và chưa bị đánh dấu xóa mềm (`isDeleted = false`).
- **Trùng số sê-ri (EX-01):** Nếu đổi số sê-ri, không được trùng với thiết bị khác (`id != currentId`).
- **Quy tắc khôi phục hoạt động (AF-1):** Khi đổi trạng thái từ `MAINT` sang `AVAILABLE`, tự động cập nhật `lastMaintenanceDate` thành ngày hiện tại và đặt lịch bảo dưỡng tiếp theo.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (200 OK). |
| `message` | String | Thông báo: "Cập nhật thông tin và trạng thái thiết bị thành công (UC-56.4)". |
| `data` | Object | Toàn bộ đối tượng thông tin thiết bị sau khi đã lưu trữ thay đổi. |
