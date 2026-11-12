# 3.35.2 Function: View Notification Detail (UC-35.2)

## 3.35.2.1 Function Description

### Interface:
Hộp thoại hiển thị chi tiết thông báo (`NotificationDetailModal`) dạng cửa sổ nổi (Modal Dialog) được tối ưu hóa theo phong cách giao diện Dark Mode cao cấp của OmniGym. Modal hiển thị đầy đủ thông tin về thông báo được người dùng lựa chọn:
- Huy hiệu phân loại chủ đề kèm màu sắc nhận diện đặc thù.
- Tiêu đề thông báo đầy đủ, in đậm nổi bật.
- Mốc thời gian gửi thông báo tương đối và dấu thời gian chi tiết theo định dạng chuẩn Việt Nam (`DD/MM/YYYY HH:mm`).
- Trạng thái thông báo ("Chưa đọc" hoặc "Đã đọc").
- Khung văn bản toàn văn nội dung thông báo.
- Nút tác vụ điều hướng trực tiếp ("Đi đến chức năng liên quan") khi thông báo có đính kèm đường dẫn liên kết (`linkUrl`).
- Nút tác vụ xóa thông báo (icon Thùng rác) hỗ trợ loại bỏ bản ghi ngay khi đọc xong (UC-35.3).

### Data Processing Overview:
- **Fetch Detail & Auto-Read Trigger:** Khi người dùng bấm vào một thông báo trong danh sách, giao diện mở Modal và kích hoạt yêu cầu `PATCH /api/notifications/:id/read` (hoặc `GET /api/notifications/:id`).
- **Database Synchronization:** Hệ thống kiểm tra điều kiện quyền sở hữu (`notif_id = id` và `acc_id = userId`). Nếu bản ghi chưa được đọc (`is_read = false`), hệ thống tự động cập nhật trường `is_read = true` và `read_at = CURRENT_TIMESTAMP`.
- **Badge Counter Decrement:** Giao diện tự động giảm số lượng thông báo chưa đọc (`unreadCount = unreadCount - 1`) trên biểu tượng chuông mà không yêu cầu tải lại toàn bộ trang.
- **Deep Linking Navigation:** Nếu bản ghi có thuộc tính `linkUrl` hợp lệ, người dùng bấm nút hành động để chuyển hướng trực tiếp đến màn hình chi tiết tương ứng (ví dụ: ca tập, hợp đồng gói tập, giao dịch thanh toán).

## 3.35.2.2 Screen Layout

### Screen Elements:
- **Category Badge:** Huy hiệu hiển thị danh mục thông báo kèm biểu tượng trực quan (ví dụ: "Lịch tập mới", "Nhắc buổi tập", "Giao dịch / Gói tập", "Cảnh báo thể trạng").
- **Notification Title Header:** Tiêu đề thông báo cỡ chữ lớn, dễ tiếp nhận.
- **Timestamp Info:** Dòng thông tin hiển thị thời gian tương đối và thời gian tuyệt đối.
- **Content Container:** Khung nền xám tối có đường viền vi tế, hiển thị toàn bộ nội dung văn bản chi tiết của thông báo.
- **Navigation Action Button:** Nút nổi bật màu xanh ngọc (Emerald) kèm biểu tượng liên kết ngoài (`ExternalLink`), cho phép chuyển hướng ngay tới màn hình chức năng.
- **Delete Button:** Nút xóa bản ghi màu đỏ tinh tế (icon Thùng rác), cho phép loại bỏ thông báo tức thì.
- **Close Button:** Nút đóng hộp thoại (icon X hoặc phím Esc).

## 3.35.2.3 Function Details

### Input Data

| Data Name | Type | Description | Mandatory |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Khóa chính duy nhất định danh bản ghi thông báo trong cơ sở dữ liệu | Có (Đường dẫn Param) |

### Validation and Constraints

| Rule Code | Description | Error Message / Behavior |
| :--- | :--- | :--- |
| `VAL-01` | Người dùng phải có phiên đăng nhập hợp lệ với JWT Bearer Token | `401 Unauthorized` |
| `VAL-02` | `id` phải là chuỗi định dạng UUID hợp lệ | `400 Bad Request` |
| `VAL-03` | Thông báo phải thuộc quyền sở hữu của người dùng hiện tại (`acc_id = userId`) | `404 Not Found` - "Thông báo không tồn tại hoặc bạn không có quyền truy cập" |
| `BR-059` | Thời gian gửi thông báo qua FCM/APNs trong vòng 3 giây kể từ khi phát sinh sự kiện | Đảm bảo tính kịp thời của thông báo |

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID | Mã định danh bản ghi thông báo |
| `title` | String | Tiêu đề thông báo |
| `content` | String | Toàn văn nội dung thông báo |
| `type` | String | Phân loại thông báo |
| `linkUrl` | String / Null | Đường dẫn điều hướng liên kết |
| `isRead` | Boolean | Trạng thái đã đọc (luôn là `true` sau khi xem chi tiết) |
| `readAt` | DateTime / Null | Dấu thời gian khi thông báo được đọc |
| `createdAt` | DateTime | Dấu thời gian hệ thống tạo thông báo |
| `timeAgo` | String | Chuỗi thời gian tương đối thân thiện |
