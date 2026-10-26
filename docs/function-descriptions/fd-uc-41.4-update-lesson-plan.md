# 3.41.4 Function: Update Lesson Plans (Chỉnh sửa giáo án rèn luyện)

## 3.41.4.1 Function Description
- **Interface:** Web Portal Interface (Dành cho Huấn luyện viên - Trainer Portal Dashboard).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu cập nhật giáo án thông qua phương thức `PUT /api/workout-plans/:id` kèm Access Token JWT của Huấn luyện viên.
  - Kiểm tra tính hợp lệ của dữ liệu đầu vào qua `ValidationPipe` và `UpdateWorkoutPlanDto` (tên giáo án, mục tiêu, thời lượng, danh sách bài tập, ngày tập trong tuần từ 2 đến 8, số hiệp, lần lặp, mức tạ, thời gian nghỉ).
  - Kiểm tra quyền sở hữu của Huấn luyện viên đối với giáo án chỉ định trong cơ sở dữ liệu (`trn_id = currentUser.sub`).
  - Kiểm tra trạng thái hiện tại của giáo án:
    - **Trường hợp bản nháp (`DRAFT`):** Cập nhật trực tiếp thông tin giáo án và làm mới danh sách bài tập (`workout_plan_details`) trong cơ sở dữ liệu.
    - **Trường hợp đang kích hoạt (`ACTIVE` - Tuân thủ BR-046 & BR-047):** Thực hiện chuỗi thao tác nguyên tử trong Prisma `$transaction`:
      - Cập nhật giáo án gốc sang trạng thái lưu trữ (`ARCHIVED`).
      - Tạo bản ghi giáo án mới kế thừa với `version = oldVersion + 1`, `parent_plan_id = oldPlanId`, và trạng thái mới (`ACTIVE` hoặc `DRAFT`).
      - Tạo mới danh sách bài tập chi tiết tương ứng liên kết với giáo án phiên bản mới.
      - Nếu trạng thái là `ACTIVE` và có gán học viên (`customerId`): Tự động chuyển toàn bộ các giáo án `ACTIVE` khác của học viên đó sang `ARCHIVED` (BR-047).
  - Trả về thông tin giáo án sau cập nhật (HTTP 200 OK) và hiển thị thông báo thành công cho Huấn luyện viên.

---

## 3.41.4.2 Screen Layout

*Figure 41.4: Màn hình Chỉnh sửa giáo án rèn luyện (Trainer Lesson Plan Edit)*

Giao diện bao gồm tiêu đề, mô tả phiên bản tự động điều chỉnh theo trạng thái giáo án, và biểu mẫu hai cột gồm Panel thông tin chung và Panel thiết lập khung tập luyện các buổi trong tuần:

- **BREADCRUMB & HEADER:**
  - **Liên kết điều hướng (Parent Link):** "Danh sách giáo án" dẫn về `/trainer/lesson-plans`.
  - **Tiêu đề trang (Page Title):** "Chỉnh sửa giáo án".
  - **Mô tả phiên bản (Description Banner):** Hiển thị tên giáo án và cảnh báo cơ chế phiên bản: Nếu đang `ACTIVE`, thông báo hệ thống sẽ tự động tăng phiên bản lên `v{currentVersion + 1}` và lưu trữ bản cũ theo `BR-046`.

- **PANEL 1: THÔNG TIN CHUNG GIÁO ÁN (General Information):**
  - **Tên giáo án (Input Text):** Ô nhập tên giáo án (Ví dụ: "Tăng cơ giảm mỡ 8 tuần cho Nam").
  - **Học viên chỉ định (Select Dropdown):** Danh sách học viên PT đang theo tập với HLV (hoặc tùy chọn để trống "Khung mẫu chung").
  - **Mục tiêu rèn luyện (Select Dropdown):** Chọn mục tiêu: Tăng cơ (Hypertrophy), Giảm mỡ (Fat Loss), Tăng sức mạnh (Strength), Sức bền & Tim mạch (Endurance), Phục hồi thể lực (Rehabilitation).
  - **Thời lượng giáo án (Input Number):** Số tuần thực hiện (mặc định 4 tuần, giới hạn 1 - 52 tuần).

- **PANEL 2: THIẾT LẬP CÁC BUỔI TẬP VÀ BÀI TẬP TRONG TUẦN (Weekly Workout Schedule):**
  - **Thẻ từng buổi tập (Day Card):**
    - **Thứ trong tuần (Select Dropdown):** Chọn từ Thứ 2 đến Chủ nhật (ánh xạ giá trị 2 đến 8).
    - **Tên buổi tập (Input Text):** Nhập tiêu đề buổi tập (Ví dụ: "Buổi 1: Ngực & Tay sau").
    - **Nút Xóa buổi tập (Button):** Biểu tượng thùng rác để xóa cả buổi.
  - **Danh sách động tác trong buổi:**
    - **Tên bài tập (Select Dropdown):** Lựa chọn bài tập từ thư viện hệ thống (kèm nhóm cơ phân loại).
    - **Số hiệp (Input Number):** Số hiệp tập (Sets) (từ 1 đến 20 hiệp).
    - **Số lần lặp (Input Text):** Số lần lặp (Reps) hoặc khoảng lặp (Ví dụ: "8-12 reps", "10 reps", "AMRAP").
    - **Mức tạ (kg) (Input Number):** Mức tạ đề xuất (kg) cho bài tập (Ví dụ: 20 kg, để trống hoặc 0 cho bài tập tạ tự do / bodyweight).
    - **Thời gian nghỉ (Select Dropdown):** Thời gian nghỉ giữa các hiệp (30s, 45s, 60s, 90s, 120s, 180s).
    - **Nút Xóa bài tập (Button):** Biểu tượng xóa bài tập khỏi buổi.
    - **Nút Thêm bài tập (Button):** Thêm bài tập mới vào buổi hiện tại.
  - **Nút Thêm ngày tập (Button):** Thêm buổi tập mới trong tuần.

- **ACTION BUTTONS (Khu vực hành động dưới cùng):**
  - **Nút Lưu cập nhật nháp (Button Secondary):** Cập nhật giáo án với trạng thái bản nháp (`DRAFT`).
  - **Nút Kích hoạt giáo án (Button Primary):** Cập nhật và kích hoạt áp dụng ngay (`ACTIVE`) cho học viên.
  - **Nút Hủy / Quay lại (Button Outline):** Quay trở lại màn hình chi tiết hoặc danh sách giáo án.

---

## 3.41.4.3 Function Details

### Input Data
| Data Name | Description |
| :--- | :--- |
| `id` (Param) | Định danh duy nhất (UUID) của giáo án cần chỉnh sửa trên đường dẫn URL |
| `planName` | Tên của giáo án rèn luyện (Chuỗi ký tự, tối đa 100 ký tự) |
| `customerId` | Định danh UUID của học viên PT được chỉ định (Tùy chọn, để trống nếu là khung mẫu chung) |
| `goal` | Mục tiêu rèn luyện thể hình của giáo án (Tăng cơ, Giảm mỡ, Tăng sức mạnh...) |
| `durationWeeks` | Tổng số tuần thực hiện giáo án (Số nguyên dương từ 1 đến 52) |
| `status` | Trạng thái mong muốn sau khi cập nhật (`ACTIVE` hoặc `DRAFT`) |
| `details` | Mảng chứa danh sách các bài tập chi tiết được phân bổ theo từng buổi tập |
| `details[].dayOfWeek` | Thứ trong tuần diễn ra bài tập (Số nguyên từ 2 [Thứ 2] đến 8 [Chủ nhật]) |
| `details[].exerciseId` | Định danh UUID của bài tập chọn từ thư viện hệ thống |
| `details[].targetSets` | Số hiệp tập luyện mục tiêu (Số nguyên dương từ 1 đến 20) |
| `details[].targetReps` | Số lần lặp lại mục tiêu trong mỗi hiệp (Chuỗi ký tự, ví dụ: "10-12 reps") |
| `details[].targetWeightKg` | Mức tạ gợi ý tính bằng kilôgam (Số thực hoặc số nguyên dương >= 0, tùy chọn) |
| `details[].restSeconds` | Thời gian nghỉ giữa các hiệp tính bằng giây (Số nguyên dương >= 0, tùy chọn) |
| `details[].setDetails` | Danh sách cấu hình chi tiết từng hiệp riêng biệt (Tùy chọn, mảng các đối tượng `SetDetailDto`) |
| `details[].setDetails[].set` | Số thứ tự hiệp tập (Bắt buộc, số nguyên dương $\ge 1$) |
| `details[].setDetails[].reps` | Số lần lặp của hiệp này (Bắt buộc, chuỗi không rỗng, ví dụ: "12", "10", "8") |
| `details[].setDetails[].weight` | Mức tạ của hiệp này tính theo kg (Tùy chọn, số dương $\ge 0$, để trống nếu tập tự do) |

### Validation Rules
- **Rule 1 (Mã giáo án hợp lệ):** `id` trên đường dẫn URL bắt buộc phải là định dạng UUID phiên bản 4 hợp lệ.
- **Rule 2 (Quyền sở hữu):** Giáo án phải thuộc quyền quản lý của Huấn luyện viên đang đăng nhập (`trn_id = currentUser.sub`).
- **Rule 3 (Trạng thái chỉnh sửa):** Giáo án không được ở trạng thái `ARCHIVED` (giáo án đã lưu trữ không được sửa đổi trực tiếp).
- **Rule 4 (Tên giáo án bắt buộc):** `planName` không được để trống, độ dài từ 3 đến 100 ký tự.
- **Rule 5 (Mục tiêu rèn luyện bắt buộc):** `goal` không được để trống, độ dài từ 2 đến 100 ký tự.
- **Rule 6 (Thời lượng hợp lệ):** `durationWeeks` là số nguyên dương, tối thiểu 1 tuần, tối đa 52 tuần.
- **Rule 7 (Học viên chỉ định):** Nếu có gửi `customerId`, phải là chuỗi UUID hợp lệ và học viên phải có hợp đồng PT hợp lệ với Huấn luyện viên.
- **Rule 8 (Danh sách bài tập):** Mảng `details` bắt buộc phải có ít nhất 1 bài tập.
- **Rule 9 (Ngày trong tuần):** `dayOfWeek` phải là số nguyên trong khoảng [2..8] tuân thủ Check Constraint của PostgreSQL.
- **Rule 10 (Số hiệp và số lần lặp):** `targetSets` là số nguyên từ 1 đến 20; `targetReps` không được để trống (tối đa 50 ký tự).
- **Rule 11 (Mức tạ và thời gian nghỉ):** `targetWeightKg` và `restSeconds` nếu có phải là số không âm.
- **Rule 12 (Chi tiết từng hiệp riêng biệt):** `setDetails` nếu có phải là mảng hợp lệ (`SetDetailDto[]`), mỗi phần tử gồm `set` ($\ge 1$), `reps` (không rỗng) và `weight` (số $\ge 0$). Khi thêm bài tập mới từ thư viện, hệ thống mặc định tạo 1 hiệp duy nhất ("Hiệp 1") và có nút "Thêm hiệp" để mở rộng các hiệp tiếp theo. Khung danh sách hiệp hỗ trợ thanh cuộn dọc mượt mà (`max-h-56 overflow-y-auto`).

### Output Data
| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi thành công (200 OK) |
| `message` | Thông điệp phản hồi kết quả (Ví dụ: "Cập nhật giáo án rèn luyện thành công.") |
| `data` | Đối tượng chi tiết giáo án sau khi cập nhật (`WorkoutPlanDetailResponseDto`) bao gồm `id`, `planName`, `goal`, `durationWeeks`, `version`, `status`, `customer`, `details` |
| `data.version` | Số hiệu phiên bản mới của giáo án (Tự động tăng lên 1 nếu sửa đổi từ giáo án `ACTIVE`) |
| `data.status` | Trạng thái hiện tại của giáo án sau cập nhật (`ACTIVE` hoặc `DRAFT`) |

---

## Business Rules

**Applicable Business Rules:** BR-046, BR-047

- **BR-046 (Plan Versioning):** Khi chỉnh sửa giáo án đang kích hoạt, hệ thống tự động nhảy version (v1.0 -> v1.1) và lưu trữ bản cũ để đối chiếu lịch sử tập.
- **BR-047 (Plan Publishing):** Khi bấm kích hoạt giáo án mới, toàn bộ các giáo án đang hoạt động trước đó của học viên đó sẽ tự động chuyển sang lưu trữ (Archived).
