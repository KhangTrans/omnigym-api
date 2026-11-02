# 3.41.3 Function: Tạo Khung Giáo Án Mẫu Rèn Luyện (UC-41.3: Create Master Lesson Plan)

## 3.41.3.1 Function Description

- **Interface:** Web Management Interface (Trainer Portal - `/trainer/lesson-plans/create`)
- **Data Processing Overview:**
  - Xác thực phiên làm việc an toàn thông qua mã JWT Bearer và kiểm tra quyền vai trò Huấn luyện viên (`Role.TRAINER`).
  - Trích xuất định danh Huấn luyện viên (`trainerId`) từ thông tin phiên làm việc hiện tại (`CurrentUser('sub')`).
  - Tiếp nhận thông tin cấu hình giáo án từ `CreateWorkoutPlanDto` bao gồm: tên giáo án, nhóm cơ chuyên đề mục tiêu (Ngực, Lưng, Bụng, Chân, Vai, Tay trước, Tay sau), mục tiêu thể hình, trạng thái giáo án (`ACTIVE`), và danh sách các chi tiết bài tập được thiết lập.
  - Giáo án mẫu được thiết kế theo từng chuyên đề nhóm cơ/buổi tập độc lập (không gán cố định thứ trong tuần hoặc số tuần), dùng làm kho tài liệu chuẩn để HLV áp dụng hoặc gán linh hoạt vào lịch tập của từng học viên sau này.
  - Kiểm tra tính hợp lệ của các trường dữ liệu bắt buộc (tên giáo án, mục tiêu, danh sách bài tập không được để trống).
  - Đối chiếu danh sách mã bài tập với cơ sở dữ liệu (`exercises`).
  - Khởi tạo giao dịch cơ sở dữ liệu (`$transaction`):
    - Tạo bản ghi mới trong bảng `workout_plans` gắn với `trn_id` của Huấn luyện viên (`cus_id = null`).
    - Lưu danh sách chi tiết các bài tập vào bảng `workout_plan_details` với đầy đủ thông số kỹ thuật (mã bài tập, số hiệp, số lần lặp, mức tạ, thời gian nghỉ).
  - Trả về đối tượng chi tiết giáo án vừa tạo thành công kèm danh sách bài tập đã nạp.

## 3.41.3.2 Screen Layout

*Figure 41.3: Màn hình biên soạn và tạo giáo án mẫu rèn luyện mới của Huấn luyện viên*

Giao diện gồm thanh tiêu đề trang, biểu mẫu thông tin giáo án mẫu, khu vực thiết lập danh sách bài tập chuyên đề, thư viện chọn bài tập từ hệ thống và thanh điều khiển tác vụ dưới chân trang.

- **Tiêu đề trang (Page Title):** "Tạo giáo án mẫu" kèm mô tả "Xây dựng khung giáo án mẫu theo từng nhóm cơ chuyên đề, chọn bài tập từ thư viện để làm kho tài liệu chuẩn." và đường dẫn quay lại danh sách giáo án.
- **Phần thông tin giáo án mẫu (General Information Panel):**
  - **Nhóm cơ chuyên đề:** Cụm nút chọn nhanh nhóm cơ chính (Ngực, Lưng, Bụng, Chân, Vai, Tay trước, Tay sau). Khi chọn, hệ thống tự động gợi ý tên giáo án và mục tiêu phù hợp.
  - **Tên giáo án:** Ô nhập văn bản có dấu sao bắt buộc (ví dụ: "Giáo án tập Ngực").
  - **Mục tiêu thể hình:** Ô nhập văn bản có dấu sao bắt buộc (ví dụ: "Phát triển và định hình nhóm cơ Ngực").
- **Khu vực thiết lập danh sách bài tập (Exercises List Panel):**
  - **Danh sách bài tập trong giáo án:** Hiển thị thứ tự bài tập (1, 2, 3...), tên bài tập, huy hiệu nguồn gốc ("Hệ thống" hoặc "Của tôi"), nhóm cơ, thanh công cụ thiết lập thời gian nghỉ giữa hiệp (phút) và nút `[ + Thêm hiệp ]`.
  - **Bảng cấu hình từng hiệp riêng biệt (Mini Set Table):**
    - Hiển thị danh sách các hiệp với nhãn rõ ràng: **Hiệp 1**, **Hiệp 2**, **Hiệp 3**... Khi thêm bài tập mới từ thư viện, hệ thống mặc định tạo 1 hiệp duy nhất ("Hiệp 1").
    - Mỗi hiệp có ô nhập số lần lặp riêng (`Reps`, ví dụ: `12`, `10`, `8`) và ô nhập mức tạ độc lập (`Mức tạ (kg)`, ví dụ: `20`, `22.5`, `25`, để trống nếu tập tự do/bodyweight).
    - Hỗ trợ nút xóa hiệp tiện lợi (cho phép xóa khi bài có từ 2 hiệp trở lên, bảo đảm tối thiểu duy trì 1 hiệp).
    - Khung danh sách hiệp có thanh cuộn dọc mượt mà (`max-h-56 overflow-y-auto`) giúp thẻ bài tập không bị kéo dài quá mức khi cấu hình nhiều hiệp (6, 8, 10 hiệp).
  - **Nút điều hướng & thao tác:** Nút Lên / Xuống để sắp xếp lại trình tự bài tập trong giáo án, nút Xóa để gỡ bỏ bài tập.
- **Thư viện bài tập (Exercise Selector Panel):**
  - **Ô tìm kiếm & Bộ lọc nguồn bài tập:** Ô tìm kiếm tức thì theo tên, cùng bộ lọc 3 chế độ nguồn gốc [Tất cả | Hệ thống | Của tôi] và cụm nút lọc theo nhóm cơ chuyên đề.
  - **Danh sách bài tập khả dụng:** Hiển thị thẻ bài tập kèm tên, huy hiệu phân định nguồn gốc (Bài tập chuẩn hệ thống OmniGym vs Bài tập do PT tự tạo thêm), nhóm cơ chính, dụng cụ và nút "Thêm" để đưa bài tập vào giáo án mẫu.
- **Thanh hành động (Action Buttons):**
  - **Nút Quay lại:** Huỷ thao tác và quay về danh sách giáo án.
  - **Nút Lưu giáo án mẫu:** Lưu khung giáo án mẫu vào kho tài liệu rèn luyện của HLV ở trạng thái sẵn sàng sử dụng (`ACTIVE`).

## 3.41.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `planName` | Tên giáo án rèn luyện mới (Bắt buộc, 1 - 100 ký tự) |
| `goal` | Mục tiêu thể hình / định hướng buổi tập (Bắt buộc, 1 - 100 ký tự) |
| `durationWeeks` | Mặc định 1 (giáo án theo buổi chuyên đề) |
| `status` | Trạng thái giáo án: `ACTIVE` (Mặc định kích hoạt sẵn sàng áp dụng) |
| `details` | Mảng danh sách các chi tiết bài tập được thiết lập (Bắt buộc, tối thiểu 1 bài) |
| `details[].exerciseId` | Mã UUID của bài tập trong thư viện hệ thống (`ex_id`) |
| `details[].targetSets` | Số hiệp tập luyện mục tiêu (Số nguyên dương $\ge 1$) |
| `details[].targetReps` | Số lần lặp lại mục tiêu đại diện (Chuỗi ký tự, tối đa 20 ký tự, ví dụ: "10-12") |
| `details[].targetWeightKg` | Mức tạ mục tiêu đại diện tính theo Kilogram (Tùy chọn, số dương $\ge 0$) |
| `details[].restSeconds` | Thời gian nghỉ giữa các hiệp tính bằng giây (Tùy chọn, mặc định: 60) |
| `details[].setDetails` | Danh sách cấu hình chi tiết từng hiệp riêng biệt (Tùy chọn, mảng các đối tượng `SetDetailDto`) |
| `details[].setDetails[].set` | Số thứ tự hiệp tập (Bắt buộc, số nguyên dương $\ge 1$) |
| `details[].setDetails[].reps` | Số lần lặp của hiệp này (Bắt buộc, chuỗi không rỗng, ví dụ: "12", "10", "8") |
| `details[].setDetails[].weight` | Mức tạ của hiệp này tính theo kg (Tùy chọn, số dương $\ge 0$, để trống nếu tập tự do) |

### Validation Rules

- `planName`: Không được để trống, chuỗi ký tự từ 1 đến 100 ký tự (`@IsNotEmpty()`, `@MaxLength(100)`).
- `goal`: Không được để trống, chuỗi ký tự từ 1 đến 100 ký tự (`@IsNotEmpty()`, `@MaxLength(100)`).
- `details`: Phải là mảng và chứa tối thiểu 1 bài tập (`@IsArray()`, `@ValidateNested()`).
- `status`: Phải thuộc enum `plan_status_enum` (`DRAFT`, `ACTIVE`, `ARCHIVED`).
- `details[].dayOfWeek`: Số nguyên từ 2 đến 8 (`@IsInt()`, `@Min(2)`, `@Max(8)`).
- `details[].exerciseId`: Phải là UUID phiên bản 4 hợp lệ và phải tồn tại trong bảng `exercises`.
- `details[].targetSets`: Số nguyên lớn hơn hoặc bằng 1 (`@IsInt()`, `@Min(1)`).
- `details[].targetReps`: Chuỗi không rỗng, tối đa 20 ký tự (`@IsNotEmpty()`, `@MaxLength(20)`).
- `details[].setDetails`: Nếu có, phải là mảng hợp lệ (`@IsArray()`, `@ValidateNested({ each: true })`, `@Type(() => SetDetailDto)`).
- `details[].setDetails[].set`: Số nguyên dương $\ge 1$ (`@IsInt()`, `@Min(1)`).
- `details[].setDetails[].reps`: Chuỗi ký tự không được để trống (`@IsString()`, `@IsNotEmpty()`).
- `details[].setDetails[].weight`: Nếu có, phải là số thực không âm $\ge 0$ (`@IsNumber()`, `@Min(0)`).
- Xác thực phiên làm việc: Bắt buộc truyền mã JWT Bearer hợp lệ của tài khoản có vai trò Huấn luyện viên (`Role.TRAINER`).

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi (201 Created) |
| `message` | Thông báo kết quả ("Tạo khung giáo án mẫu thành công và sẵn sàng áp dụng." hoặc "Lưu bản nháp khung giáo án mẫu thành công.") |
| `data.id` | Mã định danh UUID của giáo án vừa tạo (`plan_id`) |
| `data.trainerId` | Mã UUID của Huấn luyện viên sở hữu (`trn_id`) |
| `data.planName` | Tên giáo án vừa tạo |
| `data.goal` | Mục tiêu thể hình của giáo án |
| `data.durationWeeks` | Thời lượng giáo án (số tuần) |
| `data.isAiGenerated` | Đánh dấu giáo án khởi tạo bởi AI hay HLV (mặc định: `false`) |
| `data.status` | Trạng thái giáo án (`DRAFT` hoặc `ACTIVE`) |
| `data.parentPlanId` | Mã giáo án cha (nếu có) |
| `data.customer` | Thông tin học viên (`null` đối với khung giáo án mẫu) |
| `data.details` | Danh sách các bài tập chi tiết thuộc giáo án |
| `data.details[].id` | Mã chi tiết bài tập (`pld_id`) |
| `data.details[].dayOfWeek` | Thứ trong tuần / Số thứ tự buổi tập |
| `data.details[].targetSets` | Số hiệp tập |
| `data.details[].targetReps` | Số lần lặp lại đại diện |
| `data.details[].targetWeightKg` | Mức tạ mục tiêu đại diện (kg) |
| `data.details[].restSeconds` | Thời gian nghỉ (giây) |
| `data.details[].setDetails` | Danh sách chi tiết từng hiệp riêng biệt (`[{ set, reps, weight }]`) |
| `data.details[].exercise` | Thông tin bài tập (`id`, `name`, `muscleGroup`, `equipment`, `videoUrl`) |

---

## Business Rules

**Applicable Business Rules:** BR-046, BR-047

- **BR-046 (Plan Versioning):** Khi chỉnh sửa giáo án đang kích hoạt, hệ thống tự động nhảy version (v1.0 -> v1.1) và lưu trữ bản cũ để đối chiếu lịch sử tập.
- **BR-047 (Plan Publishing):** Khi bấm kích hoạt giáo án mới, toàn bộ các giáo án đang hoạt động trước đó của học viên đó sẽ tự động chuyển sang lưu trữ (Archived).
