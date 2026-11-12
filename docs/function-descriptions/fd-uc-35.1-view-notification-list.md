# 3.35.1 Function: View Notification List (UC-35.1)

## 3.35.1.1 Function Description

### Interface:
Giao diện danh sách thông báo người dùng trong hệ thống OmniGym được thiết kế hiện đại, tinh gọn và tối ưu hóa trải nghiệm trên mọi kích thước màn hình (Responsive Design). Chức năng này hỗ trợ 2 hình thức hiển thị đồng bộ:
1. **Dropdown Popover (Notification Bell Popover):** Hiển thị nhanh trên thanh Header của toàn bộ các phân hệ (Customer, Trainer, Staff, Manager, Admin) khi người dùng nhấp vào biểu tượng chuông. Popover hiển thị huy hiệu số thông báo chưa đọc, danh sách 15 thông báo mới nhất, bộ lọc nhanh "Tất cả" / "Chưa đọc", nút "Đọc tất cả", nút "Xóa đã đọc" và liên kết chuyển đến trang Hòm thư chi tiết.
2. **Notification Center Page (`/notifications` hoặc `/trainer/notifications`):** Trang quản lý hòm thư thông báo chuyên sâu, hỗ trợ thanh tìm kiếm nội dung thông báo theo từ khóa, thanh chuyển đổi danh mục lọc (Tất cả, Chưa đọc, Lịch tập & PT, Gói tập & Phí, Hệ thống), cùng công cụ phân trang dữ liệu toàn diện.

### Data Processing Overview:
- **Authentication & Identity Extraction:** Hệ thống trích xuất thông tin định danh `userId` (`acc_id`) từ Bearer JWT Token được đính kèm trong Header HTTP request thông qua `JwtAuthGuard`.
- **Query & Filter Execution (`GET /api/notifications`):** Hệ thống truy vấn bảng `notifications` trong PostgreSQL lọc theo `acc_id = userId`. Các tham số lọc tùy chọn bao gồm: `page`, `limit`, `isRead` (boolean), `type` (phân loại thông báo).
- **Unread Badge Calculation (`GET /api/notifications/unread-count`):** Hệ thống đếm nhanh số lượng bản ghi có `acc_id = userId` và `is_read = false` để hiển thị huy hiệu đỏ nổi bật trên icon chuông.
- **Relative Time Parsing:** Hệ thống tự động chuyển đổi mốc thời gian lưu trữ `created_at` thành định dạng thời gian thân thiện (ví dụ: "Vừa xong", "5 phút trước", "Hôm qua lúc 14:30") hỗ trợ người dùng nắm bắt tính thời sự của thông tin.
- **Push Dispatch Standard (BR-059):** Hệ thống bảo đảm toàn bộ thông báo đẩy phát sinh từ các sự kiện hệ thống được xử lý và phân phối đến thiết bị người dùng qua FCM/APNs trong thời gian dưới 3 giây.

## 3.35.1.2 Screen Layout

### Screen Elements:
- **Notification Bell Icon & Badge:** Biểu tượng chuông thông báo trên thanh Header, tự động hiển thị số lượng chưa đọc dạng badge đỏ với hiệu ứng nổi bật (pulsing badge khi có thông báo mới).
- **Tab Filter Bar:** Thanh chuyển đổi tab lọc linh hoạt: "Tất cả", "Chưa đọc", "Lịch tập & PT", "Gói tập & Phí", "Hệ thống".
- **Search Box:** Ô nhập từ khóa tìm kiếm theo tiêu đề hoặc nội dung thông báo.
- **Notification Item Card:** Thẻ hiển thị từng thông báo với biểu tượng phân loại trực quan (Lịch tập - Cyan, Thanh toán - Emerald, Đổi ca - Amber, Cảnh báo thể trạng - Rose, Hệ thống - Indigo), chấm xanh biểu thị trạng thái chưa đọc, tiêu đề in đậm, trích đoạn nội dung và thời gian gửi tương đối.
- **Action Buttons:** Nút "Đọc tất cả" (đánh dấu toàn bộ là đã đọc) và nút "Xóa đã đọc" (dọn sạch các thông báo đã đọc - UC-35.3).
- **Pagination Controls:** Bộ nút điều hướng phân trang (Trước / Sau) kèm thông tin số trang hiện tại và tổng số thông báo.

## 3.35.1.3 Function Details

### Input Data

| Data Name | Type | Description | Mandatory |
| :--- | :--- | :--- | :--- |
| `page` | Integer | Số thứ tự trang cần truy xuất (mặc định: 1) | Không |
| `limit` | Integer | Số lượng bản ghi trên một trang (mặc định: 15, tối đa: 50) | Không |
| `isRead` | Boolean | Lọc theo trạng thái đã đọc (`true`: đã đọc, `false`: chưa đọc) | Không |
| `type` | String | Phân loại thông báo (`SCHEDULE_NEW`, `SCHEDULE_REMINDER`, `RESCHEDULE_REQUEST`, `PAYMENT_SUCCESS`, `PLATEAU_ALERT`, `SYSTEM`) | Không |

### Validation and Constraints

| Rule Code | Description | Error Message / Behavior |
| :--- | :--- | :--- |
| `VAL-01` | Người dùng phải đăng nhập hợp lệ với JWT Bearer Token | `401 Unauthorized` |
| `VAL-02` | `limit` phải là số nguyên dương trong khoảng từ 1 đến 50 | Tự động giới hạn về cận 15 hoặc 50 |
| `BR-059` | Thời gian gửi thông báo đẩy đến FCM/APNs không vượt quá 3 giây từ khi phát sinh sự kiện | Đảm bảo hiệu năng phân phối thông báo |

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `data` | Array | Danh sách các đối tượng thông báo (`id`, `title`, `content`, `type`, `linkUrl`, `isRead`, `readAt`, `createdAt`, `timeAgo`) |
| `pagination` | Object | Thông tin phân trang (`page`, `limit`, `total`, `totalPages`) |
| `unreadCount` | Integer | Tổng số thông báo chưa đọc của tài khoản hiện tại |
