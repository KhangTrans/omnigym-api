# 3.41.2 Function: Xem Chi Tiết Giáo Án Rèn Luyện (UC-41.2: View Lesson Plan Detail)

## 3.41.2.1 Function Description

- **Interface:** Web Management Interface (Trainer Portal - `/trainer/lesson-plans/[id]`)
- **Data Processing Overview:**
  - Xác thực phiên làm việc thông qua token JWT và kiểm tra phân quyền vai trò Huấn luyện viên (`Role.TRAINER`).
  - Trích xuất định danh Huấn luyện viên (`trainerId`) từ thông tin người dùng hiện tại (`CurrentUser('sub')`).
  - Tiếp nhận mã định danh giáo án (`planId`) từ tham số đường dẫn URL (`@Param('id', ParseUUIDPipe)`).
  - Kiểm tra định dạng UUID hợp lệ.
  - Thực hiện truy vấn cơ sở dữ liệu trên bảng `workout_plans` theo `plan_id = planId`.
  - Kiểm tra quyền sở hữu giáo án: đối chiếu `trn_id` của giáo án với `trainerId` hiện tại; nếu không trùng khớp, từ chối quyền truy cập.
  - Kết hợp bảng `customers` để lấy thông tin học viên (`fullName`, `customerCode`, `avatarUrl`) và bảng `workout_plan_details` để lấy danh sách chi tiết các bài tập rèn luyện (sắp xếp tăng dần theo `day_of_week`).
  - Kết hợp bảng `exercises` để lấy thông tin chi tiết bài tập (`name`, `muscle_group`, `equipment`, `video_url`).
  - Trả về đối tượng DTO đầy đủ thông tin chi tiết giáo án (`WorkoutPlanDetailResponseDto`).

## 3.41.2.2 Screen Layout

*Figure 41.2: Màn hình chi tiết giáo án rèn luyện của Huấn luyện viên*

Giao diện bao gồm tiêu đề trang, thanh hành động điều hướng, khối tóm tắt thông tin tổng quan của giáo án, và khu vực hiển thị danh sách các buổi tập trong tuần với chi tiết thông số kỹ thuật từng bài tập.

- **Tiêu đề trang (Page Title):** Tên của giáo án rèn luyện (ví dụ: "Giáo án Tăng Cơ Hypertrophy 8 tuần") kèm breadcrumb liên kết quay lại danh sách giáo án.
- **Thanh tác vụ (Action Buttons):**
  - **Lịch sử phiên bản:** Nút mở trang lịch sử thay đổi phiên bản giáo án (`/trainer/plans/[id]/versions`).
  - **Chỉnh sửa giáo án:** Nút chuyển sang màn hình cập nhật thông số giáo án (`/trainer/lesson-plans/[id]/edit`).
  - **Danh sách giáo án:** Nút quay trở lại bảng quản lý danh mục giáo án (`/trainer/lesson-plans`).
- **Khối thông tin tổng quan (Overview Panel):**
  - **Học viên chỉ định:** Tên học viên kèm mã định danh có liên kết dẫn tới hồ sơ học viên, hoặc thông báo "Khung mẫu chung (Chưa gán học viên cụ thể)".
  - **Mục tiêu rèn luyện:** Văn bản mô tả mục tiêu thể hình của giáo án.
  - **Thời lượng giáo án:** Số tuần và số buổi tập mỗi tuần (ví dụ: `8 tuần · 3 buổi/tuần`).
  - **Phiên bản giáo án:** Mã phiên bản (ví dụ: `v1`, `v2`).
  - **Trạng thái giáo án:** Huy hiệu màu sắc hiển thị trạng thái hoạt động ("Đang áp dụng", "Bản nháp", "Đã lưu trữ").
- **Khu vực khung tập luyện các buổi trong tuần (Workout Days Grid):**
  - Các khối thẻ (Panel) đại diện cho từng ngày tập trong tuần (ví dụ: "Thứ 2", "Thứ 4", "Thứ 6").
  - Mỗi thẻ hiển thị số lượng bài tập trong buổi đó.
  - **Danh sách bài tập chi tiết:**
    - Thứ tự và Tên bài tập (liên kết mở chi tiết bài tập trong kho hệ thống).
    - Thẻ nhóm cơ chính và dụng cụ cần dùng.
    - Biểu tượng xem video thị phạm (nếu bài tập có sẵn video hướng dẫn).
    - Số hiệp tập và số lần lặp mục tiêu (ví dụ: `3 hiệp × 10-12 lần lặp`).
    - Mức tạ đề xuất (ví dụ: `25 kg` hoặc `Tạ tự do / Bodyweight`) và thời gian nghỉ giữa các hiệp (ví dụ: `Nghỉ 60s`).

## 3.41.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã UUID của giáo án rèn luyện cần xem (`plan_id`) trên đường dẫn URL |

### Validation Rules

- `id`: Bắt buộc truyền và phải là UUID phiên bản 4 hợp lệ (`@Param('id', ParseUUIDPipe)`).
- Xác thực phiên làm việc: Bắt buộc truyền mã JWT Bearer hợp lệ của tài khoản có vai trò Huấn luyện viên (`Role.TRAINER`).
- Quyền sở hữu: Giáo án phải thuộc quyền quản lý của Huấn luyện viên đang đăng nhập (`trn_id = current_user.id`).

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi (200 OK) |
| `message` | Thông báo kết quả ("Truy xuất chi tiết giáo án rèn luyện thành công.") |
| `data.id` | Mã định danh UUID của giáo án (`plan_id`) |
| `data.trainerId` | Mã UUID của Huấn luyện viên sở hữu (`trn_id`) |
| `data.planName` | Tên giáo án rèn luyện |
| `data.goal` | Mục tiêu rèn luyện thể hình |
| `data.durationWeeks` | Thời lượng giáo án tính theo số tuần |
| `data.version` | Số phiên bản hiện tại của giáo án |
| `data.isAiGenerated` | Cờ đánh dấu giáo án được gợi ý bởi AI hay tự biên soạn |
| `data.status` | Trạng thái giáo án (`ACTIVE`, `DRAFT`, `ARCHIVED`) |
| `data.parentPlanId` | Mã giáo án gốc nếu là phiên bản nâng cấp |
| `data.customer` | Thông tin học viên được chỉ định (`id`, `fullName`, `customerCode`, `avatarUrl`) |
| `data.details` | Danh sách các bài tập chi tiết được sắp xếp theo ngày trong tuần |
| `data.details[].id` | Mã chi tiết bài tập (`pld_id`) |
| `data.details[].dayOfWeek` | Thứ trong tuần hoặc thứ tự buổi tập (2: Thứ 2 ... 8: Chủ nhật) |
| `data.details[].targetSets` | Số hiệp tập luyện |
| `data.details[].targetReps` | Số lần lặp lại mục tiêu |
| `data.details[].targetWeightKg` | Mức tạ mục tiêu (kg) |
| `data.details[].restSeconds` | Thời gian nghỉ giữa các hiệp (giây) |
| `data.details[].exercise` | Thông tin bài tập (`id`, `name`, `muscleGroup`, `equipment`, `videoUrl`) |
