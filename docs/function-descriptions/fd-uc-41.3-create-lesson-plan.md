# 3.41.3 Function: Tạo Khung Giáo Án Rèn Luyện (UC-41.3: Create Lesson Plan)

## 3.41.3.1 Function Description

- **Interface:** Web Management Interface (Trainer Portal - `/trainer/lesson-plans/create`)
- **Data Processing Overview:**
  - Xác thực phiên làm việc an toàn thông qua token JWT và kiểm tra phân quyền vai trò Huấn luyện viên (`Role.TRAINER`).
  - Trích xuất định danh Huấn luyện viên (`trainerId`) từ thông tin người dùng hiện tại (`CurrentUser('sub')`).
  - Tiếp nhận thông tin cấu hình giáo án từ `CreateWorkoutPlanDto` bao gồm: tên giáo án, mục tiêu rèn luyện, thời lượng (số tuần), mã học viên chỉ định (tùy chọn), mã giáo án cha nếu kế thừa phiên bản (tùy chọn), trạng thái giáo án (`DRAFT` hoặc `ACTIVE`), và danh sách các chi tiết bài tập theo từng buổi.
  - Kiểm tra tính hợp lệ của các trường dữ liệu bắt buộc (tên giáo án, mục tiêu, danh sách bài tập không được rỗng).
  - Đối chiếu mã học viên và danh sách mã bài tập với cơ sở dữ liệu (`customers`, `exercises`).
  - Áp dụng quy tắc nghiệp vụ phiên bản `BR-046` (Plan Versioning): nếu tạo mới hoàn toàn thì phiên bản là 1; nếu nâng cấp từ giáo án cha (`parentPlanId`), phiên bản tự động tăng lên 1 đơn vị.
  - Khởi tạo giao dịch cơ sở dữ liệu (`$transaction`):
    - Áp dụng quy tắc nghiệp vụ xuất bản `BR-047` (Plan Publishing): nếu lưu với trạng thái `ACTIVE` và có gắn học viên cụ thể, tự động chuyển toàn bộ các giáo án đang hoạt động (`ACTIVE`) trước đó của học viên này sang trạng thái lưu trữ (`ARCHIVED`).
    - Tạo bản ghi mới trong bảng `workout_plans` gắn với `trn_id` của Huấn luyện viên.
    - Lưu danh sách chi tiết các bài tập vào bảng `workout_plan_details` với đầy đủ thông số kỹ thuật (ngày tập, mã bài tập, số hiệp, số lần lặp, mức tạ, thời gian nghỉ).
  - Trả về đối tượng chi tiết giáo án vừa tạo thành công kèm danh sách bài tập đã nạp.

## 3.41.3.2 Screen Layout

*Figure 41.3: Màn hình biên soạn và tạo giáo án rèn luyện mới của Huấn luyện viên*

Giao diện gồm thanh tiêu đề trang, biểu mẫu thông tin chung, khu vực thiết lập các buổi tập phân bổ theo ngày, thư viện chọn bài tập từ hệ thống và thanh điều khiển tác vụ dưới chân trang.

- **Tiêu đề trang (Page Title):** "Tạo giáo án" kèm mô tả "Xây dựng giáo án theo từng buổi, chọn bài tập từ thư viện" và đường dẫn quay lại danh sách giáo án.
- **Phần thông tin chung (General Information Panel):**
  - **Tên giáo án:** Ô nhập văn bản có dấu sao bắt buộc (ví dụ: "Giáo án Tăng cơ Giảm mỡ 8 tuần").
  - **Học viên chỉ định:** Danh sách chọn các học viên thuộc quyền quản lý của Huấn luyện viên hoặc để trống ("-- Khung mẫu (Không gán học viên) --").
  - **Mục tiêu thể hình:** Ô nhập văn bản có dấu sao bắt buộc (ví dụ: "Tăng 2kg cơ bắp, giảm 3% mỡ cơ thể").
  - **Thời lượng (số tuần):** Ô nhập số lượng tuần rèn luyện (mặc định: 4 tuần).
- **Phần thiết lập các buổi tập trong tuần (Workout Days Setup Panel):**
  - **Nút Thêm buổi tập:** Cho phép bổ sung thêm một buổi tập mới trong tuần.
  - **Thanh chọn buổi tập (Days Tabs):** Các tab chuyển đổi nhanh giữa các ngày tập trong tuần kèm số lượng bài tập hiện có trong mỗi buổi.
  - **Thông tin ngày & chủ đề buổi:** Ô nhập tên thứ trong tuần (Thứ 2, Thứ 4...) và chủ đề buổi tập (Ngực & Tay sau, Lưng & Xô...).
  - **Danh sách bài tập trong buổi:** Mỗi bài tập hiển thị tên bài, nhóm cơ chính, ô nhập số hiệp (Sets), số lần lặp (Reps), mức tạ (kg), thời gian nghỉ (Nghỉ), cùng các nút điều hướng Lên, Xuống và Xoá bài tập.
- **Thư viện bài tập hệ thống (Exercise Selector Panel):**
  - **Ô tìm kiếm:** Lọc bài tập tức thì theo tên bài tập hoặc nhóm cơ.
  - **Danh sách bài tập khả dụng:** Hiển thị thẻ bài tập kèm tên, nhóm cơ chính và nút "Thêm" để đưa bài tập vào buổi đang chọn.
- **Thanh hành động (Action Buttons):**
  - **Nút Quay lại:** Huỷ thao tác và quay về danh sách giáo án.
  - **Nút Lưu bản nháp:** Lưu cấu hình giáo án ở trạng thái `DRAFT` để tiếp tục hoàn thiện sau.
  - **Nút Kích hoạt giáo án:** Lưu và chuyển ngay giáo án sang trạng thái `ACTIVE`, tự động áp dụng và lưu trữ các giáo án cũ của học viên (`BR-047`).

## 3.41.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `planName` | Tên giáo án rèn luyện mới (Bắt buộc, 1 - 100 ký tự) |
| `goal` | Mục tiêu thể hình của giáo án (Bắt buộc, 1 - 100 ký tự) |
| `durationWeeks` | Thời lượng giáo án tính theo số tuần (Tùy chọn, 1 - 52 tuần, mặc định: 4) |
| `customerId` | Mã UUID của học viên chỉ định áp dụng giáo án (Tùy chọn) |
| `parentPlanId` | Mã UUID của giáo án gốc nếu tạo phiên bản kế thừa (Tùy chọn) |
| `status` | Trạng thái giáo án: `DRAFT` (Bản nháp) hoặc `ACTIVE` (Kích hoạt áp dụng) |
| `details` | Mảng danh sách các chi tiết bài tập được thiết lập (Bắt buộc, tối thiểu 1 bài) |
| `details[].dayOfWeek` | Thứ trong tuần hoặc số thứ tự buổi tập (1 - 7) |
| `details[].exerciseId` | Mã UUID của bài tập trong thư viện hệ thống (`ex_id`) |
| `details[].targetSets` | Số hiệp tập luyện mục tiêu (Số nguyên dương $\ge 1$) |
| `details[].targetReps` | Số lần lặp lại mục tiêu (Chuỗi ký tự, tối đa 20 ký tự, ví dụ: "10-12") |
| `details[].targetWeightKg` | Mức tạ mục tiêu tính theo Kilogram (Tùy chọn, số dương $\ge 0$) |
| `details[].restSeconds` | Thời gian nghỉ giữa các hiệp tính bằng giây (Tùy chọn, mặc định: 60) |

### Validation Rules

- `planName`: Không được để trống, chuỗi ký tự từ 1 đến 100 ký tự (`@IsNotEmpty()`, `@MaxLength(100)`).
- `goal`: Không được để trống, chuỗi ký tự từ 1 đến 100 ký tự (`@IsNotEmpty()`, `@MaxLength(100)`).
- `durationWeeks`: Số nguyên từ 1 đến 52 tuần (`@IsInt()`, `@Min(1)`, `@Max(52)`).
- `customerId`: Phải là UUID phiên bản 4 hợp lệ nếu được cung cấp (`@IsUUID('4')`).
- `parentPlanId`: Phải là UUID phiên bản 4 hợp lệ nếu được cung cấp (`@IsUUID('4')`).
- `status`: Phải thuộc enum `plan_status_enum` (`DRAFT`, `ACTIVE`, `ARCHIVED`).
- `details`: Phải là mảng và chứa tối thiểu 1 bài tập (`@IsArray()`, `@ValidateNested()`).
- `details[].dayOfWeek`: Số nguyên từ 1 đến 7 (`@IsInt()`, `@Min(1)`, `@Max(7)`).
- `details[].exerciseId`: Phải là UUID phiên bản 4 hợp lệ và phải tồn tại trong bảng `exercises`.
- `details[].targetSets`: Số nguyên lớn hơn hoặc bằng 1 (`@IsInt()`, `@Min(1)`).
- `details[].targetReps`: Chuỗi không rỗng, tối đa 20 ký tự (`@IsNotEmpty()`, `@MaxLength(20)`).
- Xác thực phiên làm việc: Bắt buộc truyền mã JWT Bearer hợp lệ của tài khoản có vai trò Huấn luyện viên (`Role.TRAINER`).

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi (201 Created) |
| `message` | Thông báo kết quả ("Tạo giáo án rèn luyện thành công.") |
| `data.id` | Mã định danh UUID của giáo án vừa tạo (`plan_id`) |
| `data.trainerId` | Mã UUID của Huấn luyện viên sở hữu (`trn_id`) |
| `data.planName` | Tên giáo án vừa tạo |
| `data.goal` | Mục tiêu thể hình của giáo án |
| `data.durationWeeks` | Thời lượng giáo án (số tuần) |
| `data.version` | Số phiên bản của giáo án (1 hoặc tăng 1 so với giáo án gốc) |
| `data.isAiGenerated` | Đánh dấu giáo án khởi tạo bởi AI hay HLV (mặc định: `false`) |
| `data.status` | Trạng thái giáo án (`DRAFT` hoặc `ACTIVE`) |
| `data.parentPlanId` | Mã giáo án cha (nếu có) |
| `data.customer` | Thông tin học viên được chỉ định (`id`, `fullName`, `customerCode`, `avatarUrl`) |
| `data.details` | Danh sách các bài tập chi tiết thuộc giáo án |
| `data.details[].id` | Mã chi tiết bài tập (`pld_id`) |
| `data.details[].dayOfWeek` | Thứ trong tuần / Số thứ tự buổi tập |
| `data.details[].targetSets` | Số hiệp tập |
| `data.details[].targetReps` | Số lần lặp lại |
| `data.details[].targetWeightKg` | Mức tạ mục tiêu (kg) |
| `data.details[].restSeconds` | Thời gian nghỉ (giây) |
| `data.details[].exercise` | Thông tin bài tập (`id`, `name`, `muscleGroup`, `equipment`, `videoUrl`) |
