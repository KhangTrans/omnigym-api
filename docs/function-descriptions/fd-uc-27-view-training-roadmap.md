# 3.27 Function: View Training Roadmap (UC-27)

## 3.27.1 Function Description

- **Primary Actor:** Customer (Hội viên / Khách hàng).
- **Interface:**
  - Giao diện Không gian Khách hàng (`/luyen-tap` hoặc `/workout` - Tab "Lộ trình rèn luyện"): Màn hình hiển thị lộ trình rèn luyện cá nhân hóa theo từng giai đoạn do Huấn luyện viên biên soạn, card tổng quan tiến độ rèn luyện, danh sách bài tập phân nhóm theo ngày trong tuần, và cửa sổ Modal chi tiết động tác tích hợp video kỹ thuật (UC-28).
- **Data Processing Overview:**
  - Tiếp nhận và xác thực JWT Bearer Token trong `Authorization` header của yêu cầu từ người dùng (`Role.CUSTOMER`), kiểm tra trạng thái hoạt động của tài khoản thông qua `JwtAuthGuard` và `RolesGuard`. Nếu chưa đăng nhập hoặc không có vai trò Customer, hệ thống từ chối yêu cầu và phản hồi mã lỗi 401 Unauthorized hoặc 403 Forbidden.
  - Trích xuất định danh khách hàng an toàn từ `@CurrentUser('sub') userId`. Truy vấn bảng `customers` theo `id = userId` (hoặc qua quan hệ tài khoản `accounts.id = userId`). Nếu không tìm thấy, hệ thống phản hồi 404 Not Found.
  - Truy vấn cơ sở dữ liệu tìm giáo án rèn luyện đang hoạt động (`status = ACTIVE`) của chính khách hàng này (`cus_id = customer.id`):
    - Đảm bảo tính cô lập dữ liệu (Data Isolation): Khách hàng chỉ xem được giáo án được gán cho chính mình.
    - `include` thông tin Huấn luyện viên phụ trách (`trainer` kèm tài khoản `accounts` để lấy avatarUrl, số điện thoại, email, chuyên môn và hạng HLV).
    - `include` danh sách chi tiết bài tập `workout_plan_details` (kèm thông tin bài tập `exercises`: tên, nhóm cơ, dụng cụ, video, hướng dẫn) sắp xếp theo thứ trong tuần `day_of_week` tăng dần.
  - Xử lý ngoại lệ Không có giáo án kích hoạt (EX-01): Nếu khách hàng chưa có giáo án nào hoặc chỉ có giáo án ở trạng thái `DRAFT` / `ARCHIVED`, hệ thống phản hồi HTTP 200 an toàn với payload `data: null` để giao diện hiển thị màn hình Empty State chuẩn thương hiệu.
  - Tính toán tiến độ rèn luyện (Progress):
    - Truy vấn danh sách các ca tập `workout_sessions` của học viên thuộc giáo án này (`plan_id = activePlan.id` và `cus_id = customer.id`).
    - Tính tổng số ca tập (`totalSessions = sessions.length`), số ca đã hoàn thành (`completedSessions = sessions.filter(s => s.status === 'COMPLETED').length`), và số ca còn lại (`remainingSessions = Math.max(0, totalSessions - completedSessions)`).
    - Tính tỷ lệ phần trăm hoàn thành: `completionPercentage = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0` (chặn triệt để lỗi chia cho 0 `NaN%`).
  - Gom nhóm danh sách bài tập theo từng ngày trong tuần (Day of Week):
    - Phân nhóm bài tập theo `day_of_week` (2: Thứ Hai, 3: Thứ Ba, ..., 8: Chủ Nhật).
    - Chuẩn hóa thông số kỹ thuật từng bài tập: số hiệp mục tiêu (`targetSets`), số reps (`targetReps`), mức tạ mục tiêu (`targetWeightKg`), thời gian nghỉ giữa hiệp (`restSeconds`), và thông số từng hiệp (`setDetails`).
  - Xác định phiên bản giáo án (`version`): Nếu có `parent_plan_id` thì phiên bản là `v1.1`, ngược lại là `v1.0`.
  - Đóng gói dữ liệu phản hồi mã HTTP 200 OK theo cấu trúc `WorkoutRoadmapResponseDto`.

---

## 3.27.2 Screen Layout

### Giao diện Lộ trình rèn luyện cá nhân (`/luyen-tap` - Tab Lộ trình)

_Figure 27.1: Màn hình Lộ trình rèn luyện cá nhân dành cho Khách hàng (Customer Training Roadmap Page)_

Giao diện được thiết kế theo phong cách Dark Mode với mã màu xanh ngọc chủ đạo OmniGym (Emerald Green: `emerald-500`, `emerald-400`, `emerald-950/20`), đảm bảo chống tràn thẻ và bố cục chuẩn thương hiệu:

1. **Thanh điều hướng Tab (Top Navigation Tabs):**
   - *Tab 1 (Lịch tập của tôi):* Chuyển sang chế độ xem Bàn cờ lịch tuần các ca tập cùng PT.
   - *Tab 2 (Lộ trình rèn luyện):* Chế độ xem Lộ trình huấn luyện cá nhân bài bản (Active).

2. **Thẻ Card Tổng quan Lộ trình & Tiến độ (Roadmap Overview & Progress Card):**
   - *Thanh viền gradient trên cùng:* Điểm nhấn dải màu ngọc lục bảo `from-emerald-500 via-teal-400 to-emerald-600`.
   - *Huy hiệu trạng thái:* Badge "Lộ trình đang kích hoạt" (xanh ngọc), badge phiên bản giáo án (ví dụ: `v1.0`), và badge "Gợi ý thể trạng" (nếu do AI tạo).
   - *Tên giáo án (`planName`):* Tiêu đề cỡ lớn, in đậm, chữ trắng sáng, hỗ trợ `truncate` chống tràn.
   - *Thông số thể lực cốt lõi:*
     - *Mục tiêu thể lực (`goal`):* Icon Target kèm mô tả mục tiêu (ví dụ: "Tăng 3kg cơ bắp nạc").
     - *Tổng thời lượng (`durationWeeks`):* Icon Calendar kèm số tuần rèn luyện (ví dụ: "8 tuần").
     - *Mật độ tập luyện:* Icon Clock kèm số buổi tập trong tuần (ví dụ: "3 buổi / tuần").
   - *Khung thông tin Huấn luyện viên phụ trách:*
     - Avatar đại diện HLV (hoặc ký tự viết tắt), họ tên đầy đủ, huy hiệu phân hạng HLV (`JUNIOR`, `SENIOR`, `MASTER`), và chuyên môn huấn luyện.
   - *Thanh tiến độ rèn luyện (Progress Bar):*
     - Tiêu đề "Tiến độ rèn luyện lộ trình".
     - Tỷ lệ phần trăm hoàn thành hiển thị nổi bật dạng số nguyên (ví dụ: `40%`, không bao giờ bị `NaN%`).
     - Thanh đo đồ họa lấp đầy gradient xanh ngọc với hiệu ứng đổ bóng phát sáng.
     - Dòng thống kê chi tiết: số buổi đã hoàn thành / tổng số buổi lộ trình và số buổi còn lại.

3. **Thanh lọc ngày tập theo tuần (Day Filter Bar - AF-1):**
   - *Nút "Tất cả các buổi":* Hiển thị toàn bộ các ngày tập trong tuần.
   - *Các nút ngày tập lẻ (Thứ 2, Thứ 4, Thứ 6...):* Cho phép bấm lọc nhanh để chỉ xem các bài tập của riêng ngày đó kèm huy hiệu số lượng bài tập trong ngày.

4. **Danh mục bài tập phân nhóm theo ngày (Daily Schedule & Exercise Cards):**
   - Mỗi ngày tập là một khối container viền bo cong tinh tế:
     - Header ngày: Icon nhãn ngày (ví dụ: `T2`, `T4`), tên thứ đầy đủ (Thứ Hai, Thứ Tư), và số lượng bài tập.
     - Lưới thẻ bài tập chia 2 cột responsive (`grid-cols-1 md:grid-cols-2`):
       - Số thứ tự bài tập.
       - Tên bài tập (in đậm, đổi màu xanh ngọc khi hover, `truncate` chống tràn).
       - Badge nhóm cơ tác động chính (`muscleGroup`, nền xanh ngọc nhạt).
       - Badge dụng cụ tập luyện (`equipment`).
       - Icon video (PlayCircle) nếu bài tập có video thị phạm.
       - Bảng thông số kỹ thuật 4 cột:
         + Số hiệp (`targetSets` hiệp).
         + Số lần lặp (`targetReps` reps).
         + Mức tạ đề xuất (`targetWeightKg` kg hoặc "Tự trọng").
         + Thời gian nghỉ giữa hiệp (`restSeconds` giây).
       - Nút thao tác: "Chi tiết động tác" kèm mũi tên chuyển hướng mở Modal kỹ thuật (AF-2).

5. **Màn hình thông báo chưa có giáo án (Empty State - EX-01):**
   - Xuất hiện khi hội viên chưa được gán giáo án hoặc giáo án chỉ ở trạng thái `DRAFT` / `ARCHIVED`.
   - Icon tạ Dumbbell phát sáng trong khối viền ngọc lục bảo.
   - Tiêu đề: "Chưa có lộ trình rèn luyện cá nhân".
   - Thông điệp: *"Bạn chưa có lộ trình rèn luyện cá nhân nào được kích hoạt. Vui lòng liên hệ Huấn luyện viên phụ trách hoặc hoàn thành bài khảo sát thể trạng ban đầu."*
   - Hai nút bấm điều hướng nhanh:
     - Nút chính (Emerald Green): "Khảo sát thể trạng ban đầu" (điều hướng `/health-assessment`).
     - Nút phụ (Zinc Outline): "Nhắn tin với Huấn luyện viên" (điều hướng `/messages`).

6. **Cửa sổ Modal Chi tiết Kỹ thuật bài tập (Exercise Detail Modal - UC-28 / AF-2):**
   - Mở ra khi bấm vào bất kỳ bài tập nào trong lộ trình mà không rời khỏi trang:
     - Video player hướng dẫn thị phạm chuẩn HD từ CDN.
     - Cues kỹ thuật động tác, nhịp thở đúng và các lỗi sai thường gặp cần tránh.
     - Nút đóng modal hoặc nhấn phím ESC.

---

## 3.27.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `Authorization` | String | Có | JWT Bearer Token trong request header xác thực quyền truy cập của Customer |
| `userId` | UUID | Có | Định danh người dùng trích xuất từ claims `sub` của JWT Token |

### Validation Rules

- **Xác thực phiên đăng nhập (JWT):** Yêu cầu token hợp lệ, chưa hết hạn và thuộc quyền sở hữu của tài khoản có role `CUSTOMER`.
- **Định danh hội viên:** `userId` trong token phải map thành công với một bản ghi học viên trong bảng `customers`.
- **Trạng thái giáo án:** Chỉ truy vấn và hiển thị giáo án có trạng thái `status = 'ACTIVE'` và `cus_id = currentCustomer.id`.
- **Chống lỗi toán học (Math Safety):** Công thức tính tiến độ phải bảo vệ an toàn mẫu số `total > 0 ? (completed / total) * 100 : 0`, tuyệt đối không phát sinh `NaN%`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (200) |
| `message` | String | Thông điệp kết quả xử lý nghiệp vụ tự nhiên |
| `data` | Object / Null | Đối tượng lộ trình rèn luyện (hoặc `null` nếu chưa có giáo án ACTIVE) |
| `data.id` | UUID | Mã định danh giáo án (`plan_id`) |
| `data.planName` | String | Tên giáo án rèn luyện |
| `data.goal` | String | Mục tiêu thể hình / thể lực |
| `data.durationWeeks` | Number | Thời lượng lộ trình tính theo tuần |
| `data.version` | String | Phiên bản giáo án (`v1.0` hoặc `v1.1`) |
| `data.status` | String | Trạng thái giáo án (`ACTIVE`) |
| `data.isAiGenerated` | Boolean | Cờ đánh dấu giáo án được gợi ý bởi AI |
| `data.daysPerWeek` | Number | Số ngày tập luyện trong một tuần |
| `data.trainer` | Object | Thông tin Huấn luyện viên cá nhân phụ trách giáo án |
| `data.trainer.id` | UUID | Mã định danh Huấn luyện viên |
| `data.trainer.fullName` | String | Họ và tên Huấn luyện viên |
| `data.trainer.avatarUrl` | String / Null | Đường dẫn ảnh đại diện của HLV |
| `data.trainer.specialization` | String / Null | Lĩnh vực chuyên môn của HLV |
| `data.trainer.trainerTier` | String / Null | Cấp bậc Huấn luyện viên |
| `data.trainer.phone` | String / Null | Số điện thoại liên hệ của HLV |
| `data.progress` | Object | Tiến độ hoàn thành lộ trình |
| `data.progress.totalSessions` | Number | Tổng số buổi tập trong lộ trình |
| `data.progress.completedSessions` | Number | Số buổi tập đã xác nhận hoàn thành (`COMPLETED`) |
| `data.progress.remainingSessions` | Number | Số buổi tập còn lại |
| `data.progress.completionPercentage`| Number | Tỷ lệ hoàn thành lộ trình (0 - 100%) |
| `data.schedule` | Array | Danh sách các buổi tập phân nhóm theo thứ trong tuần |
| `data.schedule[].dayOfWeek` | Number | Thứ trong tuần (2: Thứ Hai, ..., 8: Chủ Nhật) |
| `data.schedule[].dayName` | String | Tên hiển thị thứ trong tuần |
| `data.schedule[].sessionDate` | String / Null | Ngày diễn ra ca tập cụ thể nếu có (YYYY-MM-DD) |
| `data.schedule[].sessionTime` | String / Null | Khung giờ diễn ra ca tập (VD: "18:00 - 19:00") |
| `data.schedule[].sessionStatus` | String / Null | Trạng thái ca tập (SCHEDULED, IN_PROGRESS, COMPLETED) |
| `data.schedule[].totalExercises` | Number | Tổng số bài tập trong buổi đó |
| `data.schedule[].exercises` | Array | Danh sách bài tập rèn luyện trong buổi |
| `data.schedule[].exercises[].id` | UUID | Mã định danh bài tập (`ex_id`) |
| `data.schedule[].exercises[].name` | String | Tên bài tập |
| `data.schedule[].exercises[].muscleGroup` | String | Nhóm cơ tác động chính |
| `data.schedule[].exercises[].equipment` | String / Null | Thiết bị / Dụng cụ tập luyện |
| `data.schedule[].exercises[].level` | String / Null | Cấp độ bài tập |
| `data.schedule[].exercises[].videoUrl` | String / Null | Link video thị phạm kỹ thuật |
| `data.schedule[].exercises[].instruction` | String / Null | Hướng dẫn thực hiện động tác |
| `data.schedule[].exercises[].targetSets` | Number | Số hiệp mục tiêu |
| `data.schedule[].exercises[].targetReps` | String | Số lần lặp lại mục tiêu |
| `data.schedule[].exercises[].targetWeightKg` | Number / Null | Mức tạ đề xuất tính theo kg |
| `data.schedule[].exercises[].restSeconds` | Number / Null | Thời gian nghỉ giữa các hiệp (giây) |
| `data.schedule[].exercises[].setDetails` | Array / Null | Chi tiết thông số từng set tập |
