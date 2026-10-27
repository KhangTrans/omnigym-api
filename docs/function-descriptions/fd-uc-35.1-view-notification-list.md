# 3.35.1 Function: View Notification List (UC-35.1)

## 3.35.1.1 Function Description
- **Primary Actor:** Customer, Trainer, Staff, Manager, Admin (Tất cả người dùng đã đăng nhập hệ thống).
- **Interface:**
  - *Giao diện Popover Dropdown:* Nút chuông thông báo (Notification Bell) tích hợp trên thanh Header của toàn hệ thống (Client Layout, Trainer Layout, Admin/Manager Layout).
  - *Giao diện Hòm thư chuyên sâu:* Màn hình Danh sách thông báo đầy đủ (`/thong-bao` cho Hội viên hoặc `/trainer/notifications` cho Huấn luyện viên).
- **Data Processing Overview:**
  - Tiếp nhận và xác thực mã JWT Bearer Token trong `Authorization` header từ phía Client thông qua `JwtAuthGuard`.
  - Trích xuất an toàn mã định danh tài khoản `acc_id` từ payload phiên làm việc (`CurrentUser('sub')`).
  - **Truy xuất số lượng thông báo chưa đọc (`GET /api/notifications/unread-count`):**
    - Đếm tổng số bản ghi trong bảng `notifications` có điều kiện `acc_id = userId AND is_read = false`.
    - Phản hồi số lượng `unreadCount` để hiển thị badge đỏ rung lắc trên biểu tượng chuông.
  - **Truy xuất danh sách thông báo (`GET /api/notifications`):**
    - Tiếp nhận tham số truy vấn (`QueryNotificationsDto`) gồm số trang (`page`, mặc định: 1), số lượng trên trang (`limit`, mặc định: 20, tối đa: 100), trạng thái đọc (`isRead`), và phân loại thông báo (`type`).
    - Nếu tài khoản mới chưa có bản ghi thông báo nào, hệ thống tự động khởi tạo các thông báo chào mừng và hướng dẫn mẫu phù hợp với vai trò của người dùng.
    - Truy vấn cơ sở dữ liệu qua Prisma ORM: Sắp xếp theo `createdAt DESC` và phân trang (`skip`, `take`).
    - Tính toán thời gian tương đối thân thiện (`timeAgo`: "Vừa xong", "X phút trước", "X giờ trước", "Hôm qua lúc HH:mm", "DD/MM/YYYY").
    - Đóng gói dữ liệu trả về mã 200 OK gồm: mảng `data`, siêu dữ liệu `pagination`, và tổng số `unreadCount`.
  - **Đánh dấu thông báo đã đọc:**
    - Cập nhật 1 thông báo (`PATCH /api/notifications/:id/read`): Kiểm tra quyền sở hữu (`acc_id`), cập nhật `is_read = true` và `read_at = now()`.
    - Cập nhật toàn bộ (`PATCH /api/notifications/read-all`): Cập nhật đồng loạt toàn bộ thông báo chưa đọc của tài khoản sang `is_read = true`.
  - **Tạo và phân phối thông báo mới (`createNotification`):**
    - Ghi nhận thông báo mới vào bảng `notifications` và thực thi cơ chế thông báo đẩy tuân thủ nghiêm ngặt quy định thời gian phản hồi dưới 3 giây theo quy tắc **`BR-059`**.

---

## 3.35.1.2 Screen Layout

### 1. Giao diện Popover Chuông Thông Báo (Notification Bell Popover)

*Figure 35.1: Dropdown chuông thông báo nhanh trên thanh Header*

- **Nút Chuông Header:**
  - Biểu tượng chuông viền tinh tế, nền `#151820` viền `#1f232b`.
  - Badge chỉ báo số lượng chưa đọc màu đỏ hồng (`bg-rose-500`) với hiệu ứng pulse thu hút thị giác.
- **Cửa sổ Popover (Kích thước 380px, bo góc 2xl, chuẩn Dark Mode):**
  - *Header Popover:* Tiêu đề "Thông báo", badge "X mới", nút thao tác nhanh "Đọc tất cả" có icon hai dấu tick xanh (`CheckCheck`).
  - *Thanh Tabs Lọc Nhanh:* Hai nút tab nhỏ gọn "Tất cả (N)" và "Chưa đọc (M)".
  - *Danh sách thông báo cuộn mượt (Max height 360px):*
    - Mỗi item gồm: Icon nhận diện chủ đề bo góc (Lịch tập: Cyan, Giao dịch: Emerald, Hệ thống: Indigo), tiêu đề in đậm, chấm tròn xanh lục báo trạng thái chưa đọc, nội dung tóm tắt 2 dòng, và nhãn thời gian tương đối.
    - Hiệu ứng hover nổi bật nền sáng, icon điều hướng mũi tên trỏ ra ngoài.
  - *Footer Popover:* Nút bấm "Xem tất cả thông báo →" chuyển hướng đến trang hòm thư toàn diện.

### 2. Giao diện Hòm Thư Thông Báo Chi Tiết (`/thong-bao`)

*Figure 35.2: Màn hình hòm thư thông báo chuyên sâu dành cho người dùng*

- **Thanh Tiêu Đề & Công Cụ (Top Bar):**
  - Nút mũi tên quay lại trang tổng quan, tiêu đề "Hòm thư thông báo" in đậm 24px kèm badge số lượng chưa đọc.
  - Cụm nút thao tác: Nút "Đánh dấu tất cả đã đọc" và nút "Làm mới" với icon xoay tròn.
- **Thanh Bộ Lọc & Tìm Kiếm:**
  - Danh sách 5 tab phân loại: `Tất cả` | `Chưa đọc` | `Lịch tập & PT` | `Gói tập & Phí` | `Hệ thống`.
  - Hộp tìm kiếm tức thì theo từ khóa tiêu đề hoặc nội dung thông báo.
- **Lưới Danh Sách Thông Báo:**
  - Các card thông báo thiết kế sang trọng, đường viền xanh lục bên trái nổi bật cho thông báo chưa đọc (`border-l-4 border-l-emerald-500`).
  - Badge danh mục hiển thị chuẩn sắc tố thương hiệu.
  - Bấm vào item tự động đánh dấu đã đọc và chuyển hướng đến trang chức năng liên quan.
- **Bộ Điều Hướng Phân Trang:**
  - Hiển thị số trang hiện tại / tổng trang, nút chuyển "Trước" và "Sau".

---

## 3.35.1.3 Function Details

### 1. Dữ liệu đầu vào (Input Parameters)
- Header: `Authorization: Bearer <omnigym_token>` (Bắt buộc).
- Query Parameters cho `GET /api/notifications` (`QueryNotificationsDto`):
  - `page`: number (Tùy chọn, mặc định: 1, tối thiểu: 1).
  - `limit`: number (Tùy chọn, mặc định: 20, tối đa: 100).
  - `isRead`: boolean (Tùy chọn, lọc theo trạng thái `true` hoặc `false`).
  - `type`: enum `NotificationType` (Tùy chọn: `SCHEDULE_NEW`, `SCHEDULE_REMINDER`, `RESCHEDULE_REQUEST`, `PLATEAU_ALERT`, `PAYMENT_SUCCESS`, `SYSTEM`).
- Path Parameters cho `PATCH /api/notifications/:id/read`:
  - `id`: string (UUID của thông báo).

### 2. Ràng buộc & Kiểm tra hợp lệ (Validation Rules)
- Yêu cầu xác thực JWT hợp lệ; người dùng chỉ được xem và cập nhật thông báo thuộc về chính tài khoản của mình (`acc_id = userId`).
- Tham số phân trang `page >= 1`, `1 <= limit <= 100`.
- Tuân thủ quy tắc nghiệp vụ **`BR-059`**: Thông báo đẩy hệ thống phải được khởi tạo và ghi nhận trong vòng 3 giây kể từ khi phát sinh sự kiện.

### 3. Dữ liệu đầu ra (Output Response - 200 OK)
```json
{
  "statusCode": 200,
  "message": "Truy xuất danh sách thông báo thành công.",
  "data": [
    {
      "id": "e4f81c92-7b12-4211-9a34-11849a902341",
      "title": "Nhắc nhở buổi tập sắp diễn ra",
      "content": "Bạn có buổi tập "Tập Ngực và Tay Sau" cùng HLV Nguyễn Văn B vào lúc 09:00 - 10:30. Hãy chuẩn bị trang phục và nước uống đầy đủ!",
      "type": "SCHEDULE_REMINDER",
      "linkUrl": "/luyen-tap",
      "isRead": false,
      "readAt": null,
      "createdAt": "2026-10-27T08:35:00.000Z",
      "timeAgo": "25 phút trước"
    },
    {
      "id": "b1839db0-1284-4821-bc34-11849a902342",
      "title": "Kích hoạt gói tập thành công",
      "content": "Gói tập PT "Gói NewBie cơ bản" của bạn đã được kích hoạt thành công. Tổng số buổi: 10 buổi cùng HLV đồng hành 1:1.",
      "type": "PAYMENT_SUCCESS",
      "linkUrl": "/lich-su-giao-dich",
      "isRead": false,
      "readAt": null,
      "createdAt": "2026-10-27T07:00:00.000Z",
      "timeAgo": "2 giờ trước"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 2,
    "totalPages": 1
  },
  "unreadCount": 2
}
```

---

## Business Rules

**Applicable Business Rules:** BR-059

- **BR-059 (Communications):** Thông báo đẩy (Push notification) phải được gửi qua FCM/APNs trong vòng 3 giây kể từ khi phát sinh sự kiện kích hoạt (lên lịch, hủy lịch, nhắc nhở, thanh toán). *(Push notifications are dispatched via FCM/APNs within 3 seconds of triggering event - booking, cancel, reminder).*
