# 3.25 Function: Yêu Cầu Dời Lịch Buổi Tập Dành Cho Khách Hàng (UC-25: Request Reschedule For Customer)

## 3.25.1 Function Description
- **Primary Actor:** Customer (Khách hàng / Hội viên).
- **Secondary Actor:** Trainer (Huấn luyện viên cá nhân).
- **Interface:**
  - Giao diện Luyện tập và Lịch trình cá nhân (`/workout`): Modal chi tiết buổi tập (`SessionDetailModal`) và Hộp thoại chọn khung giờ dời lịch chuyên biệt (`CustomerRescheduleModal`).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu kiểm tra danh sách 8 khung giờ chuẩn (`STANDARD_SLOTS`) của Huấn luyện viên phụ trách theo ngày được chọn thông qua endpoint `GET /api/workout-plans/sessions/:sessionId/reschedule-slots?date=YYYY-MM-DD`.
  - Phân tích và đánh giá tính khả dụng theo thời gian thực của từng khung giờ 90 phút:
    - Loại trừ các ngày nghỉ đã được phê duyệt của Huấn luyện viên (`trainer_day_offs`).
    - Loại trừ các khung giờ vượt quá thời hạn kết thúc hợp đồng của gói tập cá nhân (`customer_packages.end_date`).
    - Áp dụng nghiêm ngặt quy tắc báo trước tối thiểu 4 tiếng trước giờ tập theo quy định **BR-042**; tự động khóa các khung giờ trong quá khứ hoặc có khoảng cách dưới 4 tiếng tính từ thời điểm hiện tại.
    - Loại trừ khung giờ trùng với lịch của buổi tập hiện tại.
    - Kiểm tra và khóa các khung giờ nếu Huấn luyện viên hoặc chính Khách hàng đã có một buổi tập khác đã xác nhận (`workout_sessions`) trong cùng thời điểm.
  - Tiếp nhận yêu cầu gửi đề xuất dời lịch từ Khách hàng thông qua `POST /api/workout-plans/sessions/:sessionId/reschedule-request` với payload `RequestRescheduleDto` gồm thời gian đề xuất mới (`rescheduleTime`) và lý do dời lịch (`rescheduleReason`).
  - Xác thực quyền sở hữu buổi tập: Buổi tập phải thuộc về Khách hàng đang đăng nhập và đang ở trạng thái đã lên lịch (`SCHEDULED`).
  - Ghi nhận thông tin thời gian đề xuất dời lịch (`reschedule_time`) và lý do (`reschedule_reason`) vào bảng `workout_sessions`, giữ nguyên thời gian bắt đầu và kết thúc ban đầu của buổi tập trong khi chờ Huấn luyện viên phản hồi duyệt hoặc từ chối (UC-40.4).
  - Phản hồi dữ liệu buổi tập đã cập nhật trạng thái yêu cầu dời lịch kèm mã HTTP 200 OK, đồng thời hiển thị thông báo thành công và cập nhật thẻ lịch trên giao diện.

---

## 3.25.2 Screen Layout

### Giao diện Hộp thoại Chọn Khung Giờ Dời Lịch Buổi Tập (`CustomerRescheduleModal`)

*Figure 25.1: Hộp thoại Yêu cầu Dời lịch Buổi tập Dành cho Khách hàng (Customer Reschedule Modal)*

Giao diện là một hộp thoại (Modal popup) chuyên biệt được thiết kế đồng bộ theo chuẩn Dark Mode với tông màu thương hiệu **Emerald Green**, hiển thị khi Khách hàng nhấn nút "Yêu cầu dời lịch" (Request Reschedule) từ Modal chi tiết ca tập:

1. **[Header Modal]:**
   - Tiêu đề nổi bật: "Yêu cầu dời lịch buổi tập" kèm icon lịch đồng hồ `CalendarClock`.
   - Thông tin tóm tắt ca tập hiện tại: Tên bài tập/giáo án, Huấn luyện viên phụ trách, thứ, ngày và khung giờ gốc đang lên lịch.
   - Nút đóng "X" ở góc trên bên phải để hủy bỏ thao tác.

2. **[Bộ chọn ngày đề xuất mới (Date Picker Input)]:**
   - Trường chọn ngày (`input type="date"`) cho phép khách hàng chọn ngày mong muốn chuyển buổi tập sang.
   - Tự động giới hạn ngày nhỏ nhất (`min`) là ngày hiện tại, ngăn ngừa chọn ngày trong quá khứ.

3. **[Lưới hiển thị 8 Khung giờ Chuẩn (Standard Slots Grid)]:**
   - Hiển thị danh sách 8 khung giờ cố định trong ngày của phòng tập OmniGym (mỗi ca 90 phút):
     - `05:00 – 06:30` | `07:00 – 08:30` | `09:00 – 10:30` | `11:00 – 12:30`
     - `13:00 – 14:30` | `15:00 – 16:30` | `17:00 – 18:30` | `19:00 – 20:30`
   - Mỗi thẻ khung giờ có trạng thái trực quan:
     - **Khung giờ trống khả dụng (`Free`):** Viền sáng, nền xanh ngọc đậm (`emerald-950/20`), huy hiệu tick xanh (`CheckCircle2 Trống`), cho phép người dùng click chọn.
     - **Khung giờ không khả dụng (`Unavailable`):** Bị làm mờ (`opacity-50 cursor-not-allowed`), viền đỏ/xám nhạt kèm huy hiệu ghi rõ nguyên nhân cụ thể (ví dụ: `HLV bận`, `Bạn có ca tập khác`, `HLV nghỉ phép`, `Báo trước < 4 tiếng`, `Khung giờ hiện tại`).

4. **[Ô nhập lý do dời lịch (Reschedule Reason Textarea)]:**
   - Trường nhập văn bản nhiều dòng cho phép học viên giải thích lý do cần đổi lịch (ví dụ: bận công tác đột xuất, sức khỏe).
   - Đặt giới hạn tối thiểu 5 ký tự và gợi ý văn bản rõ ràng.

5. **[Cụm nút điều khiển chân trang (Footer Actions)]:**
   - **Nút Hủy bỏ (Secondary Button):** Đóng hộp thoại, giữ nguyên ca tập ban đầu và không lưu dữ liệu.
   - **Nút Gửi yêu cầu (Primary Emerald Button):** Gửi đề xuất dời lịch đến Huấn luyện viên; tự động chuyển sang trạng thái loading xoay spinner khi đang xử lý nhằm chống nhấp đúp (Double Submission).

---

## 3.25.3 Function Details

### Input Data

#### 1. Tra cứu Khung giờ Khả dụng (`GET /api/workout-plans/sessions/:sessionId/reschedule-slots`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc | Định danh duy nhất của buổi tập cần đổi lịch |
| `date` | Query Parameter (String) | Bắt buộc, định dạng `YYYY-MM-DD` | Ngày mục tiêu mà khách hàng muốn kiểm tra khung giờ trống |

#### 2. Gửi Yêu cầu Dời lịch (`POST /api/workout-plans/sessions/:sessionId/reschedule-request`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc | Định danh duy nhất của buổi tập cần đổi lịch |
| `rescheduleTime` | Body (ISO 8601 String) | Bắt buộc, >= hiện tại + 4h | Thời điểm bắt đầu của khung giờ mới được chọn |
| `rescheduleReason` | Body (String) | Bắt buộc, tối thiểu 5 ký tự | Lý do giải thích nhu cầu dời lịch của khách hàng |

### Validation Rules
- **Quyền hạn tác tử:** Người thực hiện bắt buộc phải có vai trò Khách hàng (`Role.CUSTOMER`) và là chủ sở hữu hợp pháp của buổi tập (`session.workoutPlan.customerPackage.customerId === user.customerId`).
- **Trạng thái buổi tập:** Chỉ cho phép dời lịch đối với các buổi tập đang ở trạng thái đã lên lịch (`SCHEDULED`). Không cho phép dời các ca đã hoàn thành (`COMPLETED`) hoặc đã hủy (`CANCELLED`).
- **Giới hạn số lần dời lịch (BR-042):** Mỗi ca tập chỉ được dời lịch tối đa không quá 2 lần (`reschedule_count < 2`). Nếu ca tập đã đổi đủ 2 lần, hệ thống vô hiệu hóa nút dời lịch và chặn bằng mã 400.
- **Quy tắc 4 tiếng (BR-042):**
  - Thời gian bắt đầu của buổi tập hiện tại phải còn cách thời điểm hiện tại tối thiểu 4 tiếng (`startTime - now >= 4h`).
  - Thời gian mới đề xuất phải cách thời điểm hiện tại tối thiểu 4 tiếng (`rescheduleTime - now >= 4h`).
- **Thời hạn gói tập:** Thời gian mới đề xuất không được vượt quá ngày hết hạn của gói tập cá nhân (`rescheduleTime <= package.end_date`).
- **Ngày nghỉ của HLV:** Ngày đề xuất không được trùng vào ngày nghỉ đã duyệt của Huấn luyện viên (`trainer_day_offs.status === 'APPROVED'`).
- **Không xung đột lịch:** Khung giờ đề xuất không được trùng với bất kỳ buổi tập nào khác của Huấn luyện viên hoặc của chính Khách hàng.

### Output Data

#### 1. Phản hồi Tra cứu Khung giờ (`RescheduleSlotsResponseDto`)
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `date` | String (`YYYY-MM-DD`) | Ngày được tra cứu |
| `trainerName` | String | Họ và tên của Huấn luyện viên phụ trách ca dạy |
| `slots` | Array<`RescheduleSlotItemDto`> | Danh sách 8 slot chuẩn kèm trạng thái `isAvailable` và `unavailableReason` |

#### 2. Phản hồi Gửi Đề xuất Dời lịch (`WorkoutSessionResponseDto`)
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | String (UUID) | Định danh của buổi tập |
| `status` | String | Trạng thái buổi tập (`SCHEDULED`) |
| `startTime` | ISO String | Thời gian bắt đầu gốc của buổi tập |
| `endTime` | ISO String | Thời gian kết thúc gốc của buổi tập |
| `rescheduleTime` | ISO String | Thời gian mới đề xuất dời lịch đang chờ duyệt |
| `rescheduleReason` | String | Lý do dời lịch do khách hàng cung cấp |

### Error Handling Matrix

| Điều kiện phát sinh | Mã lỗi | HTTP Status | Thông điệp thông báo người dùng |
| :--- | :--- | :--- | :--- |
| Không tìm thấy buổi tập hoặc không có quyền truy cập | `NOT_FOUND` | `404` | Buổi tập không tồn tại hoặc bạn không có quyền truy cập |
| Buổi tập không ở trạng thái `SCHEDULED` | `BAD_REQUEST` | `400` | Chỉ có thể yêu cầu dời lịch cho các buổi tập sắp diễn ra |
| Buổi tập đã đạt giới hạn dời lịch tối đa (2 lần) | `BAD_REQUEST` | `400` | This workout session has reached the maximum reschedule limit of 2 times. |
| Thời gian gửi yêu cầu dưới 4 tiếng trước giờ tập | `BAD_REQUEST` | `400` | Yêu cầu dời lịch phải được gửi trước giờ tập tối thiểu 4 tiếng (BR-042) |
| Giờ đề xuất trong quá khứ hoặc dưới 4 tiếng | `BAD_REQUEST` | `400` | Khung giờ mới đề xuất phải cách thời điểm hiện tại tối thiểu 4 tiếng |
| Giờ đề xuất vượt quá hạn kết thúc gói tập | `BAD_REQUEST` | `400` | Khung giờ đề xuất vượt quá hạn sử dụng của gói tập cá nhân |
| Huấn luyện viên có lịch nghỉ đã duyệt trong ngày | `CONFLICT` | `409` | Huấn luyện viên có lịch nghỉ phép đã được phê duyệt vào ngày này |
| Xung đột lịch tập của HLV hoặc Khách hàng | `CONFLICT` | `409` | Khung giờ này đã có lịch tập khác được lên lịch trước đó |
| Dữ liệu gửi lên không đúng định dạng (`validate()`) | `BAD_REQUEST` | `400` | Dữ liệu yêu cầu dời lịch không hợp lệ |
