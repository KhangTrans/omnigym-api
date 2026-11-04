# 3.47.1 Function: Huấn Luyện Viên Bắt Đầu Buổi Tập Trực Tiếp (UC-47.1: Start Live Workout Session)

## 3.47.1.1 Function Description
- **Primary Actor:** Trainer (Huấn luyện viên cá nhân phụ trách ca tập).
- **Secondary Actor:** Customer (Học viên tham gia ca tập).
- **Interface:**
  - Phía Huấn luyện viên:
    - Bàn cờ lịch làm việc (`/trainer/calendar`): Modal chi tiết ca tập (`SessionDetailModal`) với nút "Start Session".
    - Màn hình Điều khiển Buổi tập Trực tiếp (`/trainer/live-sessions/[id]`): Giao diện tương tác Live Workout (`TrainerLiveSession`), đồng hồ bấm giờ trực tiếp, danh sách bài tập, bảng ghi nhận số hiệp, mức tạ, RPE và trạng thái hoàn thành.
  - Phía Học viên:
    - Trang Luyện tập (`/workout` hoặc `/luyen-tap`): Banner nổi bật thông báo phiên tập trực tiếp đang diễn ra cùng Huấn luyện viên (Live Activity Card) kèm thời gian đã tập và bài tập đang theo dõi.
- **Data Processing Overview:**
  1. Tiếp nhận yêu cầu bắt đầu ca tập trực tiếp từ Huấn luyện viên thông qua endpoint `POST /api/workout-plans/sessions/:sessionId/start-live`.
  2. Xác thực định danh và phân quyền:
     - Kiểm tra JWT Token và đảm bảo người dùng có vai trò `TRAINER`.
     - Phân giải hồ sơ Huấn luyện viên từ `userId` (`@CurrentUser('sub')`).
     - Truy vấn bản ghi ca tập trong bảng `workout_sessions` kèm quan hệ `customers`, `trainers`, `workout_plans` (kèm `workout_plan_details` và `exercises`) và `customer_packages`.
     - Kiểm tra quyền sở hữu ca tập: `session.trn_id === trainer.id`. Nếu không trùng khớp, từ chối với lỗi 403 Forbidden.
  3. Kiểm tra tính hợp lệ của ca tập (EX-02):
     - Ca tập phải ở trạng thái đã lên lịch (`SCHEDULED`). Từ chối các ca đã hoàn tất (`COMPLETED`), đã hủy (`CANCELLED`) hoặc đã dời lịch (`RESCHEDULED`).
     - Kiểm tra khung giờ: Không cho phép bắt đầu ca tập đã quá giờ kết thúc dự kiến (`now > session.endTime`).
     - Kiểm tra số buổi trong gói tập cá nhân: `customer_packages.remaining_sessions > 0`. Nếu số buổi đã hết, từ chối với lỗi 400 Bad Request.
  4. **Kiểm tra ràng buộc Concurrency Lock theo quy tắc BR-048 (Quy tắc then chốt - EX-01):**
     - Tra cứu khóa `LIVE_SESSION_TRAINER:<trainerId>` trên Redis cache.
     - Nếu khóa này đã tồn tại và trỏ tới một `sessionId` khác đang hoạt động: Hệ thống từ chối yêu cầu và ném ngoại lệ `BadRequestException` với thông báo *"Bạn đang có một buổi tập trực tiếp đang diễn ra với học viên khác. Vui lòng hoàn thành ca tập hiện tại trước khi bắt đầu ca mới."*
     - Nếu khóa này trỏ tới chính `sessionId` hiện tại: Hệ thống duy trì phiên live hiện hành và trả về dữ liệu đang hoạt động mà không ghi đè mốc thời gian bắt đầu gốc (Idempotent start).
  5. Kích hoạt phiên Live:
     - Ghi nhận mốc thời gian bắt đầu thực tế (`startedAt = ISO String`).
     - Khởi tạo và lưu trạng thái phiên tập trực tiếp vào Redis cache:
       - `LIVE_SESSION_TRAINER:<trainerId>`: Lưu đối tượng session live của HLV.
       - `LIVE_SESSION_INSTANCE:<sessionId>`: Lưu chi tiết phiên live (TTL 4 giờ = 14,400 giây nhằm tự giải phóng an toàn nếu có sự cố mất kết nối mạng).
  6. Tải và bóc tách danh sách bài tập được gán trong giáo án (`workout_plan_details` kết hợp `exercises`), tự động lọc bài tập phù hợp theo thứ trong tuần của ca tập.
  7. Phản hồi HTTP 200 OK kèm `StartLiveSessionResponseDto` và điều hướng Huấn luyện viên vào màn hình Live Session (`/trainer/live-sessions/[sessionId]`).
  8. Kích hoạt đồng hồ bấm giờ (Stopwatch Timer) chạy theo thời gian thực trên giao diện, tính toán chênh lệch giây chính xác từ timestamp gốc và thời lượng tạm dừng, đảm bảo không lệch giờ khi tải lại trang (F5) hoặc đổi tab.
  9. Đồng bộ sang phía Học viên: Khi học viên truy cập trang `/workout` hoặc `/luyen-tap`, hệ thống gọi `GET /api/workout-plans/customer/active-live-session` (hoặc tra cứu trạng thái live của ca tập) để hiển thị Live Activity Banner với chấm xanh xung nhịp (Live pulsing green dot).
  10. Hỗ trợ tạm dừng/tiếp tục đồng hồ (AF-1) qua endpoint `POST /api/workout-plans/sessions/:sessionId/pause-timer`.
  11. Khi ca tập hoàn thành qua quy trình xác nhận OTP/QR của UC-32 (`verifySessionCompletion`), hệ thống tự động giải phóng toàn bộ khóa Redis liên quan, mở khóa cho Huấn luyện viên bắt đầu ca mới.

---

## 3.47.1.2 Screen Layout

### 1. Giao diện Modal Chi tiết Ca tập (`SessionDetailModal`) — Phía Huấn luyện viên
*Figure 47.1a: Modal Chi tiết Ca tập với Nút Bắt đầu Buổi tập Trực tiếp*

Giao diện là hộp thoại hiển thị thông tin ca tập cá nhân của HLV:
- **[Header]:** Icon lịch xanh ngọc, tiêu đề "PT Session Details", ID ca tập, nút đóng "X".
- **[Session Time & Status Card]:** Khung giờ buổi tập (`HH:mm – HH:mm`), ngày tập, huy hiệu trạng thái `Scheduled`.
- **[Customer Card]:** Ảnh đại diện học viên, họ và tên, mã học viên, số điện thoại liên hệ.
- **[Package & Plan Card]:** Tên gói tập, số buổi còn lại / tổng số buổi, tên giáo án rèn luyện.
- **[Footer Actions]:**
  - **Nút "Close":** Đóng modal.
  - **Nút "View Plan":** Xem chi tiết bài tập trong giáo án.
  - **Nút "Start Session" (Emerald Button):** Bấm để bắt đầu buổi tập trực tiếp. Khi bấm, hệ thống gọi API `start-live`. Nếu thành công, điều hướng ngay vào màn hình `/trainer/live-sessions/[sessionId]`. Nếu HLV đang có ca tập khác (vi phạm BR-048), hiển thị popup toast cảnh báo thân thiện và giữ nguyên giao diện.

---

### 2. Giao diện Màn hình Live Workout (`TrainerLiveSession`) — Phía Huấn luyện viên
*Figure 47.1b: Màn hình Điều khiển Buổi tập Trực tiếp cùng Học viên*

Giao diện trang đầy đủ phục vụ Huấn luyện viên điều hành và hướng dẫn học viên theo thời gian thực:
- **[Page Header]:** Tiêu đề trang *"Theo dõi trực tiếp: [Tên Học viên]"*, đường dẫn quay lại Lịch làm việc.
- **[Top Actions]:**
  - **Nút "Tạm dừng" / "Tiếp tục" (Timer Toggle Button):** Cho phép HLV dừng hoặc chạy tiếp đồng hồ bấm giờ khi học viên nghỉ ngơi giữa hiệp.
  - **Nút "Kết thúc buổi tập" (End Session Button - Amber):** Chuyển hướng sang trang tạo mã OTP / quét QR xác nhận buổi tập (`/trainer/sessions/[id]/verify`).
- **[Hàng 4 Thẻ KPI Thời Gian Thực (Metric Cards)]:**
  - **Thẻ 1 - Thời gian tập (Stopwatch):** Đồng hồ số lớn phong cách mono (`mm:ss`), hiển thị trạng thái "Đang tính giờ" hoặc "Tạm dừng".
  - **Thẻ 2 - Tiến độ hiệp (Set Progress):** Số hiệp hoàn thành / tổng số hiệp (`doneCount/total`) kèm tỷ lệ phần trăm.
  - **Thẻ 3 - Khối lượng tạ (Total Volume):** Tổng khối lượng tạ tích lũy đã hoàn thành (`Volume kg`).
  - **Thẻ 4 - Bài tập hiện tại (Current Exercise):** Tên bài tập đang chọn và nhóm cơ tác động chính.
- **[Khu vực Giáo án & Bảng Ghi Nhận Hiệp Tập (Interactive Workout Grid)]:**
  - **Cột trái (Exercise List Panel):** Danh sách toàn bộ bài tập trong ca. Mỗi bài tập hiển thị tên, số hiệp, nhóm cơ và dấu tick xanh khi hoàn thành đủ các hiệp.
  - **Cột phải (Exercise Detail & Sets Table Panel):**
    - Tiêu đề bài tập kèm thời gian nghỉ đề xuất giữa hiệp (`Nghỉ Xs giữa các hiệp`).
    - Hướng dẫn kỹ thuật chuyển động (`instruction`).
    - Bảng tương tác ghi nhận hiệp tập: Cột Hiệp (1, 2, 3...), Ô nhập Reps, Ô nhập Mức tạ (kg), Ô nhập chỉ số nỗ lực RPE (1-10), và Hộp kiểm Hoàn thành (Checkbox). Khi tick chọn hoàn tất hiệp, hệ thống phát thông báo toast động viên kèm nhắc nhở thời gian nghỉ.

---

### 3. Giao diện Thẻ Hoạt Động Trực Tiếp (Live Activity Banner) — Phía Học viên (`/workout`)
*Figure 47.1c: Banner Thông báo Buổi tập Trực tiếp đang diễn ra trên Trang Học viên*

Khi học viên đăng nhập và truy cập trang Lịch tập của mình:
- **[Live Activity Card]:** Khung thẻ màu xanh ngọc nổi bật viền sáng (`border-emerald-500/40 bg-emerald-500/10`), hiệu ứng chấm xanh xung nhịp (Pulsing green indicator).
- **[Thông tin hiển thị]:**
  - Dòng trạng thái: *"Phiên tập trực tiếp đang diễn ra"* (hoặc huy hiệu "Tạm dừng" nếu HLV đang dừng timer).
  - Nội dung chính: *"Buổi tập trực tiếp cùng HLV [Tên HLV] đang diễn ra. Bắt đầu lúc [HH:mm]!"*.
  - Bộ đếm thời gian: Hiển thị thời gian đã tập theo thời gian thực (`mm:ss`) đồng bộ với Huấn luyện viên kèm tên giáo án rèn luyện.

---

## 3.47.1.3 Function Details

### Input Data

#### 1. Bắt đầu Ca tập Trực tiếp (`POST /api/workout-plans/sessions/:sessionId/start-live`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc, định dạng UUID | Mã định danh duy nhất của buổi tập cần kích hoạt trực tiếp |
| `userId` | JWT Token (`sub`) | Bắt buộc, Role: `TRAINER` | Định danh tài khoản Huấn luyện viên thực hiện thao tác |

#### 2. Tra cứu Trạng thái Trực tiếp Ca tập (`GET /api/workout-plans/sessions/:sessionId/live-status`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc, định dạng UUID | Mã định danh buổi tập cần kiểm tra trạng thái live |
| `userId` | JWT Token (`sub`) | Bắt buộc, Role: `TRAINER` hoặc `CUSTOMER` | Người gọi tra cứu (HLV hoặc Học viên của buổi tập) |

#### 3. Tạm dừng / Tiếp tục Đồng hồ Bấm giờ (`POST /api/workout-plans/sessions/:sessionId/pause-timer`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc, định dạng UUID | Mã định danh buổi tập cần bật/tắt tạm dừng timer |
| `userId` | JWT Token (`sub`) | Bắt buộc, Role: `TRAINER` | Định danh Huấn luyện viên phụ trách ca tập |

#### 4. Học viên Tra cứu Buổi tập Trực tiếp Hiện tại (`GET /api/workout-plans/customer/active-live-session`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `userId` | JWT Token (`sub`) | Bắt buộc, Role: `CUSTOMER` | Định danh Học viên cần kiểm tra xem hôm nay có ca nào đang Live không |

---

### Validation Rules
- **Phân quyền và Quyền sở hữu:**
  - Chỉ Huấn luyện viên phụ trách ca tập (`session.trn_id === trainer.id`) mới có quyền bắt đầu ca tập và điều khiển đồng hồ bấm giờ.
  - Học viên chỉ được phép tra cứu trạng thái buổi tập thuộc về chính mình (`session.cus_id === customer.id`).
- **Trạng thái buổi tập (EX-02):**
  - Buổi tập bắt buộc phải ở trạng thái `SCHEDULED`.
  - Nghiêm cấm bắt đầu lại các buổi tập đã hoàn thành (`COMPLETED`), đã hủy (`CANCELLED`) hoặc đã dời lịch (`RESCHEDULED`).
- **Ràng buộc thời gian buổi tập:**
  - Không cho phép bắt đầu ca tập khi thời điểm hiện tại đã vượt quá thời gian kết thúc dự kiến của ca tập (`now > session.endTime`).
- **Số buổi tập còn lại của gói PT:**
  - Gói tập cá nhân của học viên phải còn hiệu lực và còn số buổi tập khả dụng (`customer_packages.remaining_sessions > 0`).
- **Ràng buộc Đồng thời Concurrency Lock (BR-048 / EX-01):**
  - Tại một thời điểm, mỗi Huấn luyện viên chỉ được phép mở tối đa duy nhất 1 phiên live trực tiếp với 1 học viên.
  - Nếu khóa `LIVE_SESSION_TRAINER:<trainerId>` đang trỏ tới một ca tập khác vẫn còn hoạt động, hệ thống từ chối mở ca mới và báo lỗi `BadRequestException`.

---

### Output Data

#### 1. Dữ liệu Phản hồi Bắt đầu Ca tập Trực tiếp (`StartLiveSessionResponseDto`)
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `sessionId` | String (UUID) | Mã định danh của ca tập |
| `trainerId` | String (UUID) | Mã định danh của Huấn luyện viên |
| `trainerName` | String | Họ và tên Huấn luyện viên |
| `customerId` | String (UUID) | Mã định danh của Học viên |
| `customerName` | String | Họ và tên Học viên |
| `customerAvatarUrl` | String / null | Ảnh đại diện của Học viên |
| `planId` | String (UUID) / null | Mã định danh giáo án rèn luyện gán cho ca |
| `planName` | String | Tên giáo án rèn luyện |
| `startedAt` | String (ISO 8601) | Mốc thời gian bắt đầu thực tế của phiên live |
| `isPaused` | Boolean | Trạng thái đồng hồ có đang tạm dừng hay không |
| `isRunning` | Boolean | Trạng thái đồng hồ có đang chạy hay không |
| `elapsedSeconds` | Number | Số giây hoạt động thực tế đã trôi qua |
| `exercises` | Array (`LiveSessionExerciseItemDto`) | Danh sách bài tập, số hiệp, số reps, mức tạ, thời gian nghỉ và hướng dẫn kỹ thuật |
| `status` | String | Trạng thái cơ sở dữ liệu của ca tập (`SCHEDULED`) |

#### 2. Dữ liệu Phản hồi Trạng thái Live (`LiveSessionStatusResponseDto`)
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `sessionId` | String (UUID) | Mã định danh của ca tập |
| `isLive` | Boolean | Phiên tập hiện có đang ở chế độ Live trực tiếp hay không |
| `status` | String | Trạng thái ca tập trong cơ sở dữ liệu |
| `trainerId` | String (UUID) | Mã định danh Huấn luyện viên |
| `trainerName` | String | Tên Huấn luyện viên |
| `customerId` | String (UUID) | Mã định danh Học viên |
| `customerName` | String | Tên Học viên |
| `customerAvatarUrl` | String / null | Ảnh đại diện của Học viên |
| `planId` | String (UUID) / null | Mã giáo án rèn luyện |
| `planName` | String | Tên giáo án rèn luyện |
| `startedAt` | String (ISO 8601) / null | Mốc thời gian bắt đầu phiên live |
| `isPaused` | Boolean | Trạng thái tạm dừng đồng hồ |
| `isRunning` | Boolean | Trạng thái đang chạy của đồng hồ |
| `elapsedSeconds` | Number | Thời gian đã tập tính bằng giây |
| `exercises` | Array (`LiveSessionExerciseItemDto`) | Chi tiết danh sách bài tập của buổi tập |
