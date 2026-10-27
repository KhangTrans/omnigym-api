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
- **Khối thông tin giáo án (Overview Panel):**
  - **Tên giáo án:** Thẻ hiển thị tên đầy đủ của giáo án rèn luyện.
  - **Mục tiêu rèn luyện:** Thẻ hiển thị định hướng và mục tiêu rèn luyện thể hình của giáo án mẫu.
- **Khu vực khung tập luyện các buổi trong tuần (Workout Days Grid):**
  - Các khối thẻ (Panel) đại diện cho từng ngày tập trong tuần (ví dụ: "Thứ 2", "Thứ 4", "Thứ 6").
  - Mỗi thẻ hiển thị số lượng bài tập trong buổi đó.
  - **Danh sách bài tập chi tiết:**
    - Thứ tự và Tên bài tập (nhấn vào tên hoặc nút "Hướng dẫn" để mở Dialog xem chi tiết).
    - Thẻ nhóm cơ chính, dụng cụ và cấp độ tập luyện.
    - **Thông số hiển thị tóm tắt trên thẻ bên ngoài:**
      + Số hiệp tập và lần lặp: hiển thị số hiệp kết hợp dải reps tổng hợp (ví dụ: `8 hiệp × 10-12` hoặc `3 hiệp × 8 - 12`).
      + Mức tạ và thời gian nghỉ: hiển thị dải mức tạ tổng hợp từ các hiệp (ví dụ: `20 - 25 kg` khi có tăng tạ, `20 kg` khi cùng mức tạ, hoặc `Tạ tự do`) kèm thời gian nghỉ giữa hiệp.
    - **Nút "Hướng dẫn" mở Modal/Dialog chi tiết:**
      + Modal được thiết kế thanh lịch với thanh cuộn dọc tối màu (`[scrollbar-color] / dark scheme`), thanh tiêu đề và nút đóng [X] cố định trên cùng (Sticky Header).
      + **Cột bên trái:** Video thị phạm chuyển động sinh học, cụm 4 thẻ chỉ số tổng quan (Hiệp, Lần lặp, Mức tạ theo dải thực tế, Thời gian nghỉ), và hộp cấu hình chi tiết từng hiệp riêng biệt ("Hiệp 1", "Hiệp 2"... với reps và kg tương ứng).
      + **Cột bên phải:** Khối hướng dẫn kỹ thuật dạng Tab chuyển đổi linh hoạt (Tư thế & Các bước thực hiện, Kỹ thuật thở chuẩn khi vận động, Lưu ý an toàn & Lỗi sai thường gặp).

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
| `data.status` | Trạng thái giáo án (`DRAFT`, `ACTIVE`, `ARCHIVED`) |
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
| `data.details[].setDetails` | Danh sách chi tiết từng hiệp riêng biệt (`[{ set, reps, weight }]`) |
| `data.details[].exercise` | Thông tin bài tập (`id`, `name`, `muscleGroup`, `equipment`, `level`, `videoUrl`, `instruction`) |

---

## Business Rules

**Applicable Business Rules:** BR-047

- **BR-047 (Plan Publishing):** Khi bấm kích hoạt giáo án mới, toàn bộ các giáo án đang hoạt động trước đó của học viên đó sẽ tự động chuyển sang lưu trữ (Archived).
