# 3.26 Function: Khách Hàng Phản Hồi Đề Xuất Dời Lịch Của Huấn Luyện Viên (UC-26: Process Reschedule Request For Customer)

## 3.26.1 Function Description
- **Primary Actor:** Customer (Hội viên / Khách hàng).
- **Secondary Actor:** Trainer (Huấn luyện viên cá nhân).
- **Interface:**
  - Giao diện Không gian Khách hàng (`/workout`): Modal chi tiết ca tập (`SessionDetailModal`) tích hợp Khung thông báo và cụm nút phản hồi đề xuất dời lịch.
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu phản hồi đề xuất dời lịch từ Khách hàng thông qua endpoint `POST /api/workout-plans/sessions/:sessionId/customer-reschedule-response` với payload `CustomerRescheduleResponseDto` chứa quyết định `action` (`ACCEPT` hoặc `DECLINE`) và lý do từ chối tùy chọn (`declineReason`).
  - Kiểm tra quyền hạn tác tử: Buổi tập phải tồn tại, thuộc quyền sở hữu của Khách hàng (`session.cus_id === customer.id`), đang ở trạng thái `SCHEDULED` và đang có đề xuất dời lịch chờ duyệt (`session.reschedule_time !== null`).
  - **Xử lý khi khách hàng chọn ACCEPT (Chấp thuận):**
    - Kiểm tra tính hợp lệ của thời gian mới: Khung giờ đề xuất không được ở quá khứ (`reschedule_time > now`).
    - Kiểm tra thời hạn hiệu lực của hợp đồng gói tập cá nhân: Khung giờ mới không được vượt quá `end_date` của gói tập (`customer_packages.end_date`).
    - Kiểm tra ngày nghỉ phép của Huấn luyện viên: Ngày đề xuất không được trùng vào ngày nghỉ đã được phê duyệt của HLV (`trainer_day_offs`).
    - Kiểm tra đối soát xung đột lịch phát sinh (Anti-conflict): Khung giờ mới không được trùng với bất kỳ ca tập nào khác của HLV hoặc của chính Khách hàng (`workout_sessions`).
    - **Cập nhật lịch tự động (BR-042):**
      - Cập nhật thời gian bắt đầu chính thức `startTime = session.reschedule_time`.
      - Cập nhật thời gian kết thúc chính thức `endTime = startTime + 90 phút`.
      - Giải phóng cờ dời lịch: `reschedule_time = null`, `reschedule_reason = null`.
      - Buổi tập tự động dịch chuyển sang vị trí khung giờ mới trên Bàn cờ lịch của cả hai bên.
  - **Xử lý khi khách hàng chọn DECLINE (Từ chối):**
    - Giữ nguyên toàn bộ thời gian bắt đầu và kết thúc ban đầu của buổi tập (`startTime`, `endTime` không đổi).
    - Giải phóng cờ dời lịch: `reschedule_time = null`, `reschedule_reason = null`.
  - Phản hồi mã HTTP 200 OK kèm dữ liệu buổi tập đã cập nhật, đồng thời hiển thị thông báo Toast thành công và tự động làm mới giao diện Bàn cờ lịch.

---

## 3.26.2 Screen Layout

### Giao diện Hộp thoại Chi tiết Buổi tập Kèm Khung Phản hồi Đề xuất Dời lịch

*Figure 26.1: Khung Phản hồi Đề xuất Dời lịch Buổi tập Dành cho Khách hàng*

Giao diện tích hợp ngay trên Modal chi tiết ca tập tại trang Luyện tập (`/workout`), xuất hiện nổi bật khi buổi tập có đề xuất đổi lịch từ phía Huấn luyện viên (`modalSession.rescheduleTime` tồn tại):

1. **[Khung cảnh báo đề xuất dời lịch (Reschedule Proposal Pending Banner)]:**
   - Đóng khung viền hổ phách (`border-amber-500/30 bg-amber-500/10`), bo góc hiện đại `rounded-2xl`.
   - Header banner: Icon đồng hồ `Clock`, tiêu đề nổi bật "Reschedule Proposal Pending" và huy hiệu "Awaiting Your Decision".
   - Dòng thời gian đề xuất: Hiển thị thứ, ngày, tháng, năm và khung giờ mới bằng chữ trắng in đậm font monospace (`font-mono text-white`).
   - Lý do đề xuất của HLV: Hộp văn bản nền mờ hiển thị rõ lý do HLV xin đổi lịch (ví dụ: bận tập huấn chuyên môn, công việc đột xuất).

2. **[Cụm nút hành động của Khách hàng (Action Buttons)]:**
   - **Nút Decline (Secondary Button):** Nền xám mờ (`bg-white/[0.04]`), viền mờ, chữ chuyển đỏ nhạt khi hover (`hover:text-rose-300 hover:border-rose-500/30`), kèm icon "X". Dùng để từ chối đề xuất và giữ nguyên lịch ban đầu.
   - **Nút Accept New Time (Primary Emerald Button):** Nền xanh ngọc thương hiệu `bg-emerald-500 hover:bg-emerald-400`, chữ đen đậm `text-zinc-950 font-bold`, kèm icon tick tròn `CheckCircle`. Dùng để chấp thuận và kích hoạt cập nhật giờ mới tự động.
   - Khi click vào bất kỳ nút nào, nút đó sẽ hiển thị icon xoay vòng `Loader2` ở trạng thái loading nhằm ngăn ngừa nhấp đúp (Double Submission).

---

## 3.26.3 Function Details

### Input Data
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc | Định danh duy nhất của buổi tập cần phản hồi dời lịch |
| `action` | Body (String) | Bắt buộc, chỉ nhận `ACCEPT` hoặc `DECLINE` | Quyết định chấp thuận hoặc từ chối đề xuất dời lịch |
| `declineReason` | Body (String) | Tùy chọn, tối đa 255 ký tự | Lý do từ chối nếu khách hàng chọn `DECLINE` |

### Validation Rules
- **Quyền hạn tác tử:** Người thực hiện bắt buộc phải có vai trò Khách hàng (`Role.CUSTOMER`) và là chủ sở hữu hợp pháp của buổi tập (`session.cus_id === customer.id`).
- **Trạng thái buổi tập:** Ca tập phải ở trạng thái đã lên lịch (`SCHEDULED`).
- **Tồn tại đề xuất dời lịch:** Ca tập bắt buộc phải có đề xuất dời lịch đang chờ duyệt (`session.reschedule_time !== null`).
- **Giới hạn số lần dời lịch (BR-042):** Buổi tập chưa vượt quá số lần dời lịch tối đa (`reschedule_count < 2`).
- **Quy tắc khi ACCEPT:**
  - Thời gian đề xuất mới không được nằm trong quá khứ (`reschedule_time > now`).
  - Thời gian đề xuất mới không được vượt quá hạn kết thúc của hợp đồng gói tập (`customer_packages.end_date`).
  - Huấn luyện viên không có lịch nghỉ phép đã duyệt vào ngày đề xuất mới (`trainer_day_offs`).
  - Khung giờ mới không được xung đột với bất kỳ ca tập nào khác của HLV hoặc của Khách hàng.

### Output Data
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (200) |
| `message` | String | Thông điệp thông báo kết quả xử lý |
| `data.sessionId` | String (UUID) | Định danh của buổi tập |
| `data.status` | String | Trạng thái buổi tập (`SCHEDULED`) |
| `data.action` | String | Quyết định đã xử lý (`ACCEPT` hoặc `DECLINE`) |
| `data.startTime` | ISO String | Thời gian bắt đầu chính thức sau khi xử lý |
| `data.endTime` | ISO String | Thời gian kết thúc chính thức sau khi xử lý |
| `data.trainerName` | String | Họ và tên Huấn luyện viên phụ trách |
| `data.customerName` | String | Họ và tên Khách hàng |
| `data.updatedAt` | ISO String | Thời điểm ghi nhận phản hồi |

### Error Handling Matrix

| Điều kiện phát sinh | Mã lỗi | HTTP Status | Thông điệp thông báo người dùng |
| :--- | :--- | :--- | :--- |
| Không tìm thấy buổi tập hoặc không có quyền truy cập | `NOT_FOUND` | `404` | Session not found or you do not have permission to access this session. |
| Buổi tập không ở trạng thái `SCHEDULED` | `BAD_REQUEST` | `400` | Only scheduled sessions can be processed for reschedule. |
| Buổi tập không có đề xuất dời lịch nào đang chờ | `BAD_REQUEST` | `400` | No pending reschedule proposal found for this session. |
| Giờ đề xuất dời lịch đã trôi qua trong quá khứ | `BAD_REQUEST` | `400` | The proposed reschedule time is invalid or has already passed. |
| Giờ đề xuất vượt quá hạn sử dụng gói tập cá nhân | `BAD_REQUEST` | `400` | The proposed session time exceeds your PT package expiration date. |
| HLV có lịch nghỉ phép đã duyệt vào khung giờ mới | `CONFLICT` | `409` | The trainer has an approved day off during this proposed time. Cannot accept this schedule. |
| Khung giờ mới bị trùng ca tập khác của HLV | `CONFLICT` | `409` | The trainer has another workout session scheduled at this new time slot. |
| Khung giờ mới bị trùng ca tập khác của Khách hàng | `CONFLICT` | `409` | You have another scheduled workout session at this new time slot. |
| Dữ liệu gửi lên không đúng định dạng (`validate()`) | `BAD_REQUEST` | `400` | Action must be either ACCEPT or DECLINE. |
