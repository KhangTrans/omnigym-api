# 3.40.5 Function: Huấn Luyện Viên Đề Xuất Dời Lịch Buổi Dạy Theo Lịch Rảnh Học Viên (UC-40.5: Request Reschedule For Trainer)

## 3.40.5.1 Function Description
- **Primary Actor:** Trainer (Huấn luyện viên cá nhân).
- **Secondary Actor:** Customer (Học viên / Khách hàng).
- **Interface:**
  - Giao diện Bàn cờ lịch làm việc của HLV (`/trainer/calendar`): Modal chi tiết ca dạy (`SessionDetailModal`) và Hộp thoại gửi đề xuất đổi lịch theo lịch rảnh của học viên (`TrainerRescheduleModal`).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu tra cứu danh sách 8 khung giờ chuẩn (`STANDARD_SLOTS`) theo ngày được chọn thông qua endpoint `GET /api/workout-plans/sessions/:sessionId/trainer-reschedule-slots?date=YYYY-MM-DD`.
  - Phân tích và đánh giá tính khả dụng của từng khung giờ đối soát chặt chẽ với **Lịch rảnh đã đăng ký của học viên** (`customer_availabilities`):
    - **Quy tắc bảo vệ lịch rảnh học viên:** Nếu học viên ĐÃ CÀI ĐẶT lịch rảnh vào thứ tương ứng trong tuần, HLV CHỈ ĐƯỢC CHỌN các khung giờ nằm trọn trong khoảng thời gian rảnh đó. Các khung giờ ngoài lịch rảnh sẽ bị khóa (`isAvailable: false`, `unavailableReason: "Not in member's available schedule"`). Nếu học viên CHƯA CÀI ĐẶT lịch rảnh vào thứ đó, hệ thống mở cả 8 slot cho HLV linh hoạt chọn.
    - Loại trừ các ngày nghỉ phép đã được phê duyệt của Huấn luyện viên (`trainer_day_offs`).
    - Loại trừ các khung giờ vượt quá thời hạn kết thúc hợp đồng gói tập cá nhân (`customer_packages.end_date`).
    - Áp dụng quy tắc tối thiểu 4 tiếng trước giờ tập theo quy định **BR-042**; tự động khóa các khung giờ trong quá khứ hoặc dưới 4 tiếng.
    - Khóa các khung giờ trùng với ca dạy khác của Huấn luyện viên hoặc ca tập khác của học viên (`workout_sessions`).
    - Khóa khung giờ trùng với chính ca dạy hiện tại.
  - Tiếp nhận yêu cầu gửi đề xuất dời lịch từ Huấn luyện viên thông qua `POST /api/workout-plans/sessions/:sessionId/trainer-reschedule-request` với payload `RequestRescheduleDto` gồm thời gian bắt đầu đề xuất mới (`proposedStartTime`) và lý do dời lịch (`reason`).
  - Kiểm tra xác thực quyền sở hữu: Ca dạy phải thuộc về Huấn luyện viên đang đăng nhập và đang ở trạng thái đã lên lịch (`SCHEDULED`).
  - Cập nhật thời gian đề xuất dời lịch (`reschedule_time`) và lý do (`reschedule_reason`) vào bảng `workout_sessions`, giữ nguyên thời gian gốc trong khi chờ học viên phản hồi xác nhận hoặc từ chối (UC-26).
  - Phản hồi mã HTTP 200 OK kèm dữ liệu ca dạy đã tiếp nhận đề xuất dời lịch, đồng thời hiển thị thông báo thành công trên giao diện và tự động làm mới lịch làm việc.

---

## 3.40.5.2 Screen Layout

### Giao diện Hộp thoại Đề Xuất Dời Lịch Của Huấn Luyện Viên (`TrainerRescheduleModal`)

*Figure 40.5: Hộp thoại Huấn luyện viên Gửi Đề xuất Dời lịch Buổi dạy Theo Lịch Rảnh Học Viên*

Giao diện là một hộp thoại (Modal popup) chuyên biệt hiển thị khi Huấn luyện viên nhấn nút "Request Reschedule" trên thanh thao tác của Modal chi tiết ca dạy:

1. **[Header Modal]:**
   - Tiêu đề: "Propose Session Reschedule" kèm icon đồng hồ lịch.
   - Dòng mô tả: "Select a slot matching client [Tên học viên]'s schedule".
   - Nút "X" góc trên bên phải để đóng hộp thoại.

2. **[Thẻ tóm tắt ca dạy hiện tại (Current Scheduled Slot Card)]:**
   - Hiển thị tên bài tập/giáo án, khung giờ gốc và ngày tập gốc kèm thứ trong tuần.

3. **[Bộ chọn ngày đề xuất mới (Date Picker Input)]:**
   - Trường chọn ngày (`input type="date"`), tự động giới hạn ngày nhỏ nhất (`min`) là ngày hiện tại.

4. **[Huy hiệu thông báo trạng thái lịch rảnh của học viên (Member Availability Banner)]:**
   - Nếu học viên đã cài đặt lịch rảnh: Hiển thị icon `UserCheck` kèm thông báo xanh *"Học viên [Tên học viên] có lịch rảnh vào ngày này"*.
   - Nếu học viên chưa cài đặt lịch rảnh: Hiển thị thông báo *"Học viên chưa cài đặt lịch rảnh (mở tự do linh hoạt)"*.

5. **[Lưới hiển thị 8 Khung giờ Chuẩn (Available Time Slots Grid)]:**
   - Hiển thị 8 khung giờ cố định trong ngày của OmniGym (`05:00-06:30`, `07:00-08:30`, `09:00-10:30`, `11:00-12:30`, `13:00-14:30`, `15:00-16:30`, `17:00-18:30`, `19:00-20:30`).
   - **Khung giờ khả dụng & trong lịch rảnh (`Free`):** Viền sáng, nền xanh ngọc `emerald-950/20`, huy hiệu tick xanh, cho phép HLV click chọn.
   - **Khung giờ không khả dụng (`Unavailable`):** Bị làm mờ (`opacity-40 cursor-not-allowed`) kèm huy hiệu ghi rõ nguyên nhân:
     - `Not in member's schedule` (Ngoài khung giờ rảnh của học viên).
     - `You have another session` (HLV bận ca dạy khác).
     - `Member has another session` (Học viên bận ca tập khác).
     - `Trainer day off` (Ngày nghỉ phép của HLV).
     - `Under 4 hours` (Dưới 4 tiếng).
     - `Current slot` (Trùng ca hiện tại).

6. **[Ô nhập lý do dời lịch (Reason Textarea)]:**
   - Trường văn bản nhiều dòng cho phép HLV ghi rõ nguyên nhân đề xuất đổi lịch (tối thiểu 5 ký tự).

7. **[Cụm nút điều khiển chân trang (Footer Actions)]:**
   - **Nút Cancel (Secondary Button):** Đóng hộp thoại, giữ nguyên ca dạy ban đầu.
   - **Nút Submit Proposal (Primary Emerald Button):** Gửi đề xuất dời lịch đến học viên; có trạng thái xoay spinner khi đang xử lý nhằm ngăn chặn gửi trùng lặp.

---

## 3.40.5.3 Function Details

### Input Data

#### 1. Tra cứu Khung giờ Khả dụng Theo Lịch Rảnh (`GET /api/workout-plans/sessions/:sessionId/trainer-reschedule-slots`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc | Định danh duy nhất của buổi dạy cần đổi lịch |
| `date` | Query Parameter (String) | Bắt buộc, định dạng `YYYY-MM-DD` | Ngày mục tiêu mà HLV muốn kiểm tra khung giờ trống của học viên |

#### 2. Gửi Đề xuất Dời lịch (`POST /api/workout-plans/sessions/:sessionId/trainer-reschedule-request`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc | Định danh duy nhất của buổi dạy cần đổi lịch |
| `proposedStartTime` | Body (ISO 8601 String) | Bắt buộc, >= hiện tại + 4h | Thời gian bắt đầu mới đề xuất cho ca dạy |
| `reason` | Body (String) | Bắt buộc, từ 5 đến 255 ký tự | Lý do HLV đề xuất thay đổi lịch dạy |

### Validation Rules
- **Quyền hạn tác tử:** Chỉ Huấn luyện viên phụ trách ca dạy (`Role.TRAINER` và `session.trn_id === trainer.id`) mới có quyền gửi đề xuất.
- **Trạng thái ca dạy:** Ca dạy phải ở trạng thái `SCHEDULED`.
- **Giới hạn số lần dời lịch (BR-042):** Mỗi ca tập chỉ được dời lịch tối đa không quá 2 lần (`reschedule_count < 2`). Nếu ca tập đã dời đủ 2 lần, nút đề xuất dời lịch bị vô hiệu hóa (`disabled`) và API chặn mã 400.
- **Cửa sổ thời gian đề xuất dời lịch của HLV (BR-108 & BR-042: 4h - 12h):**
  - Ca dạy chỉ được phép gửi đề xuất dời lịch trong khoảng thời gian từ **4 đến 12 tiếng** trước giờ bắt đầu (`4h <= timeUntilStart <= 12h`).
  - Nếu ca dạy cách hiện tại trên 12 tiếng (`> 12h`), HLV được yêu cầu điều chỉnh trực tiếp trên Bàn cờ lịch / Giáo án; nút bấm không xuất hiện trên giao diện và API chặn bằng mã 400.
  - Nếu ca dạy cách hiện tại dưới 4 tiếng (`< 4h`) hoặc đã qua, nút bấm hiển thị mờ/vô hiệu hóa (`disabled`) và API chặn bằng mã 400 theo quy định chống hủy muộn.
  - Khung giờ mới đề xuất phải cách thời điểm hiện tại tối thiểu 4 tiếng (`>= 4h`) và không ở quá khứ.
- **Lịch rảnh của học viên:** Nếu học viên có đăng ký lịch rảnh vào thứ tương ứng (`customer_availabilities`), khung giờ đề xuất bắt buộc phải nằm trong khoảng thời gian rảnh đó.
- **Hạn gói tập:** Khung giờ mới không được vượt quá hạn kết thúc hợp đồng của gói tập cá nhân (`customer_packages.end_date`).
- **Ngày nghỉ của HLV:** Không được đề xuất vào ngày HLV có lịch nghỉ phép đã được duyệt (`trainer_day_offs.status === 'APPROVED'`).
- **Không xung đột lịch:** Không trùng ca dạy khác của HLV và không trùng ca tập khác của học viên.

### Output Data

#### 1. Phản hồi Tra cứu Khung giờ Khả dụng
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `date` | String (`YYYY-MM-DD`) | Ngày được tra cứu |
| `dayLabel` | String | Nhãn thứ trong tuần (ví dụ: `Thứ 3` / `Day 3`) |
| `customerName` | String | Họ và tên học viên |
| `hasRegisteredAvailability` | Boolean | `true` nếu học viên có đăng ký lịch rảnh vào thứ này |
| `slots` | Array<`RescheduleSlotItem`> | Danh sách 8 slot chuẩn kèm trạng thái `isAvailable`, `unavailableReason`, `isInMemberAvailability` |

#### 2. Phản hồi Gửi Đề xuất Dời lịch (`RequestRescheduleResponseDto`)
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (200) |
| `message` | String | Thông điệp thông báo thành công |
| `data.sessionId` | String (UUID) | Định danh của buổi dạy |
| `data.currentStartTime` | ISO String | Thời gian bắt đầu gốc |
| `data.proposedStartTime` | ISO String | Thời gian đề xuất mới |
| `data.reason` | String | Lý do dời lịch |
| `data.status` | String | Trạng thái buổi dạy (`SCHEDULED`) |
| `data.customerName` | String | Họ và tên học viên |
| `data.requestedAt` | ISO String | Thời điểm gửi đề xuất |

### Error Handling Matrix

| Điều kiện phát sinh | Mã lỗi | HTTP Status | Thông điệp thông báo người dùng |
| :--- | :--- | :--- | :--- |
| Không tìm thấy buổi dạy hoặc không có quyền phụ trách | `NOT_FOUND` | `404` | Session not found or you do not have permission to access this session. |
| Buổi dạy không ở trạng thái `SCHEDULED` | `BAD_REQUEST` | `400` | Only scheduled sessions can be rescheduled. |
| Ca dạy đã đạt giới hạn dời lịch tối đa (2 lần) | `BAD_REQUEST` | `400` | This workout session has reached the maximum reschedule limit of 2 times. |
| Gửi đề xuất hoặc tra cứu slot cho ca dạy cách hiện tại trên 12 tiếng | `BAD_REQUEST` | `400` | Reschedule proposals are only permitted for sessions starting within 12 hours. |
| Gửi đề xuất dưới 4 tiếng trước giờ dạy | `BAD_REQUEST` | `400` | Rescheduling is only permitted at least 4 hours prior to session start time. |
| Giờ đề xuất trong quá khứ hoặc dưới 4 tiếng | `BAD_REQUEST` | `400` | Proposed time must be at least 4 hours from the current time. |
| Giờ đề xuất nằm ngoài lịch rảnh đã đăng ký của học viên | `BAD_REQUEST` | `400` | Proposed time is not in member's available schedule. |
| Giờ đề xuất vượt quá hạn gói tập | `BAD_REQUEST` | `400` | Proposed time exceeds package expiration date. |
| HLV có ngày nghỉ phép đã duyệt trong ngày đề xuất | `CONFLICT` | `409` | You have an approved day off on this day. Please choose another date. |
| Xung đột lịch dạy của HLV hoặc lịch học của học viên | `CONFLICT` | `409` | You/The customer already has another workout session scheduled during this time slot. |
| Dữ liệu gửi lên không đúng định dạng (`validate()`) | `BAD_REQUEST` | `400` | Validation failed |
