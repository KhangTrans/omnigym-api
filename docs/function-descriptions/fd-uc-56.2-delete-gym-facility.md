# 3.56.2 Function: Delete Gym Facility (UC-56.2)

## 3.56.2.1 Function Description
- **Primary Actor:** Manager
- **Interface:** Manager Management Dashboard (`/manager/facilities`)
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu xóa/thanh lý thiết bị từ Quản lý (`DELETE /api/facilities/:id`).
  - Kiểm tra sự tồn tại của thiết bị trong cơ sở dữ liệu:
    - Tìm kiếm thiết bị theo mã định danh `id` trên bảng `Facility`.
    - Nếu không tìm thấy bản ghi hoặc bản ghi đã bị đánh dấu xóa trước đó (`isDeleted = true`), hệ thống ném ngoại lệ `NotFoundException` (EX-02: Equipment Not Found).
  - Thực thi cơ chế xóa mềm an toàn (Safe Soft-delete):
    - Đánh dấu thuộc tính `isDeleted = true`.
    - Chuyển trạng thái vận hành sang ngừng sử dụng / thanh lý (`status = DECOMMISSIONED`).
    - Việc áp dụng xóa mềm giúp bảo toàn toàn vẹn dữ liệu lịch sử tập luyện và bảo dưỡng trước đây của hội viên mà không làm đứt gãy ràng buộc khóa ngoại trong CSDL.
  - Phản hồi thông báo xóa thành công và loại bỏ thiết bị khỏi danh mục hoạt động trên giao diện người dùng.

---

## 3.56.2.2 Screen Layout

*Figure 56.2: Hộp thoại Xác nhận Xóa / Thanh lý Thiết bị (Delete Facility Confirmation Modal)*

Thao tác xóa được kích hoạt từ nút "Xóa" trên từng dòng của bảng danh sách thiết bị hoặc trang chi tiết:

- **Hộp thoại cảnh báo (Confirmation Modal):**
  - Tiêu đề: "Xác nhận xóa / thanh lý thiết bị".
  - Icon cảnh báo màu đỏ biểu thị hành động loại bỏ tài sản khỏi hệ thống.
  - Thông tin tóm tắt thiết bị cần xóa: Tên thiết bị, số sê-ri, vị trí hiện tại và danh mục.
  - Đoạn ghi chú thông báo: "Thiết bị sẽ được chuyển sang trạng thái Ngừng sử dụng (Decommissioned) và không thể phân bổ cho hội viên tập luyện. Toàn bộ lịch sử bảo trì vẫn được lưu trữ."
- **Nút "Xác Nhận Xóa" (Danger Button):** Nút màu đỏ thực hiện gửi lệnh xóa mềm lên máy chủ.
- **Nút "Hủy Thao Tác":** Đóng hộp thoại và giữ nguyên trạng thái thiết bị.
- **Thông báo Toast (Notification):** Hiển thị thông báo "Đã xóa thiết bị thành công" ở góc trên bên phải màn hình sau khi hệ thống xử lý hoàn tất.

---

## 3.56.2.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | UUID/String | Có | Mã định danh duy nhất của thiết bị cần xóa (truyền qua URL parameter). |

### Validation Rules
- **Định dạng ID:** Mã thiết bị phải là chuỗi định dạng UUID hợp lệ.
- **Tồn tại bản ghi (EX-02):** Thiết bị phải đang tồn tại và chưa bị đánh dấu xóa mềm (`isDeleted = false`).
- **An toàn dữ liệu:** Áp dụng cơ chế cập nhật cờ `isDeleted` thay vì xóa vật lý khỏi bảng dữ liệu.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (200 OK). |
| `message` | String | Thông báo: "Đã xóa thiết bị khỏi danh sách hoạt động thành công (Lưu trữ lịch sử an toàn - UC-56.2)." |
| `data.id` | UUID | Mã định danh của thiết bị vừa bị xóa mềm. |
| `data.name` | String | Tên của thiết bị vừa bị xóa mềm. |
