# 3.35.3 Function: Delete Notification (UC-35.3)

## 3.35.3.1 Function Description

### Interface:
Chức năng xóa thông báo được tích hợp tinh tế và đồng bộ trên toàn bộ các điểm chạm tương tác thông báo của hệ thống OmniGym:
1. **Nút xóa nhanh trên từng dòng thông báo:** Biểu tượng thùng rác nhỏ gọn xuất hiện ở góc phải khi người dùng di chuột (hover) qua từng thông báo trong Popover danh sách hoặc trang Hòm thư.
2. **Nút xóa trong Modal chi tiết:** Nút "Xóa thông báo" chuyên dụng nằm ở chân hộp thoại xem chi tiết thông báo (`NotificationDetailModal`).
3. **Nút "Xóa đã đọc" trên thanh công cụ:** Cho phép người dùng dọn sạch nhanh toàn bộ các thông báo đã đọc bằng một thao tác duy nhất kèm hộp thoại xác nhận.

### Data Processing Overview:
- **Single Delete (`DELETE /api/notifications/:id`):** Hệ thống trích xuất `userId` từ JWT Token, kiểm tra bản ghi có khóa chính `notif_id = id` và `acc_id = userId`. Sau khi xác thực hợp lệ, hệ thống thực thi xóa bản ghi khỏi bảng `notifications` trong PostgreSQL.
- **Bulk Delete Read Notifications (`DELETE /api/notifications?onlyRead=true`):** Hệ thống tìm và xóa đồng loạt toàn bộ các bản ghi thuộc tài khoản hiện tại (`acc_id = userId`) có trạng thái `is_read = true`.
- **UI State Update & Toast Notification:** Giao diện người dùng tự động loại bỏ bản ghi bị xóa khỏi danh sách mà không cần tải lại trang (optimistic UI update), đồng thời hiển thị thông báo phản hồi (Toast Message) xác nhận hoàn tất thao tác.

## 3.35.3.2 Screen Layout

### Screen Elements:
- **Quick Delete Icon Button:** Biểu tượng thùng rác màu xám, chuyển sang màu đỏ khi hover, kích hoạt xóa ngay 1 thông báo.
- **Clear All Read Button:** Nút "Xóa đã đọc" trên thanh Header của Popover hoặc trang Hòm thư, hiển thị khi danh sách có ít nhất một thông báo đã đọc.
- **Confirmation Dialog:** Hộp thoại xác nhận thao tác trước khi thực hiện xóa hàng loạt toàn bộ thông báo đã đọc.
- **Success Toast Alert:** Thông báo dạng nổi góc màn hình xác nhận: "Đã xóa thông báo." hoặc "Đã xóa tất cả thông báo đã đọc."

## 3.35.3.3 Function Details

### Input Data

| Data Name | Type | Description | Mandatory |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Khóa chính duy nhất của bản ghi thông báo cần xóa (dành cho thao tác xóa đơn lẻ) | Có (cho xóa lẻ) |
| `onlyRead` | Boolean | Cờ chỉ định phạm vi xóa hàng loạt (`true`: chỉ xóa các thông báo đã đọc) | Không (cho xóa hàng loạt) |

### Validation and Constraints

| Rule Code | Description | Error Message / Behavior |
| :--- | :--- | :--- |
| `VAL-01` | Người dùng phải có phiên đăng nhập hợp lệ với JWT Bearer Token | `401 Unauthorized` |
| `VAL-02` | `id` phải là UUID hợp lệ | `400 Bad Request` |
| `VAL-03` | Người dùng chỉ có quyền xóa thông báo thuộc quyền sở hữu của chính mình (`acc_id = userId`) | `404 Not Found` - "Thông báo không tồn tại hoặc bạn không có quyền xóa" |

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `success` | Boolean | Cờ xác nhận kết quả thao tác (`true`) |
| `message` | String | Thông điệp kết quả (ví dụ: "Đã xóa thông báo thành công.") |
| `count` | Integer | Số lượng bản ghi đã được xóa khỏi cơ sở dữ liệu (đối với xóa hàng loạt) |
