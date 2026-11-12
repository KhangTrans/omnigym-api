# 3.36 Function: Trigger Package Expiration Reminder Notification (UC-36)

## 3.36.1 Function Description

### Interface:
Chức năng chạy ngầm dạng tác vụ tiến trình nền tự động (Background Cron Job / Scheduled Task) được lập lịch thực thi định kỳ hàng ngày trong hệ thống máy chủ OmniGym. Chức năng cũng cung cấp giao diện kích hoạt thủ công dành cho Quản trị viên hệ thống (Admin System Settings) thông qua lời gọi API an toàn.

### Data Processing Overview:
- **Scheduled Batch Scan:** Tiến trình hệ thống truy vấn toàn bộ các bản ghi hợp đồng gói tập `customer_packages` đang ở trạng thái `ACTIVE` từ cơ sở dữ liệu PostgreSQL.
- **Expiration Delta Computation (BR-060):** Hệ thống tính toán độ chênh lệch thời gian giữa ngày hết hạn gói tập (`endDate`) với thời điểm hiện tại:
  - $\Delta \text{days} = \lfloor(\text{endDate} - \text{now}) / (1000 \times 60 \times 60 \times 24)\rfloor$
  - $\Delta \text{hours} = \lfloor(\text{endDate} - \text{now}) / (1000 \times 60 \times 60)\rfloor$
- **PT Session Threshold Check (BR-060):** Đối với các gói tập có Huấn luyện viên cá nhân, hệ thống kiểm tra số buổi tập còn lại (`remainingSessions`). Nếu $0 < \text{remainingSessions} \le 2$, hệ thống kích hoạt cảnh báo số buổi tập sắp hết.
- **Deduplication Check:** Hệ thống kiểm tra xem trong vòng 24 giờ qua tài khoản khách hàng đã nhận thông báo nhắc nhở cùng loại đối với gói tập này chưa. Nếu đã gửi, hệ thống tự động bỏ qua để ngăn chặn tình trạng gửi thông báo lặp lại (Spam notification).
- **Notification Creation & Push Dispatch (BR-059):** Hệ thống tạo mới bản ghi thông báo trong cơ sở dữ liệu và gọi dịch vụ Push Notification Gateway (FCM/APNs) để gửi thông báo đẩy đến thiết bị khách hàng trong thời gian dưới 3 giây.

## 3.36.2 Screen Layout

Tác vụ tiến trình ngầm không có giao diện tương tác trực tiếp với khách hàng. Kết quả của tác vụ hiển thị trực tiếp trên:
1. **Giao diện nhận thông báo của Khách hàng:** Popover chuông và trang Hòm thư xuất hiện thông báo loại "Giao dịch / Gói tập" với tiêu đề cảnh báo rõ ràng (ví dụ: *"Gói tập sắp hết hạn trong 3 ngày"* hoặc *"Gói PT chỉ còn 2 buổi tập"*).
2. **Bảng điều khiển Quản trị viên (Admin Ops Dashboard):** Nhật ký ghi nhận kết quả phiên quét định kỳ (thời gian chạy, số hợp đồng đã kiểm tra, số thông báo đã phát hành).

## 3.36.3 Function Details

### Input Data

Tác vụ tự động kích hoạt bởi bộ lập lịch hệ thống (không yêu cầu dữ liệu đầu vào người dùng). Khi kích hoạt thủ công:

| Data Name | Type | Description | Mandatory |
| :--- | :--- | :--- | :--- |
| `None` | - | Kích hoạt tác vụ quét toàn diện qua `POST /api/notifications/cron/expiring-packages` | Không |

### Validation and Constraints

| Rule Code | Description | Error Message / Behavior |
| :--- | :--- | :--- |
| `BR-060` | Thông báo nhắc nhở gói tập sắp hết hạn được hệ thống tự động gửi tới học viên theo các mốc: 14 ngày, 7 ngày, 3 ngày, 24 giờ trước thời điểm hết hạn của gói, hoặc khi số buổi tập còn lại nhỏ hơn hoặc bằng 2 buổi đối với gói tập có huấn luyện viên cá nhân (PT Package). | Quét và khớp chính xác các mốc quy định |
| `BR-059` | Thông báo đẩy phải được gửi qua FCM/APNs trong vòng 3 giây kể từ khi phát sinh sự kiện kích hoạt | Phân phối thông báo đẩy tức thời |
| `ANTI-SPAM` | Mỗi gói tập chỉ được gửi tối đa 1 thông báo nhắc hạn trong vòng 1 ngày dương lịch | Ngăn chặn thông báo trùng lặp |

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `scannedContracts` | Integer | Tổng số hợp đồng gói tập ACTIVE đã được kiểm tra |
| `notificationsSent` | Integer | Tổng số thông báo nhắc nhở đã được tạo và phát hành thành công |
| `timestamp` | DateTime | Dấu thời gian hoàn tất phiên quét |
