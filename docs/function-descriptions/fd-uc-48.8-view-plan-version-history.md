# 3.48.8 Function: View Plan Version History (Xem lịch sử phiên bản giáo án)

## 3.48.8.1 Function Description

- **Interface:** Web Portal Interface (Giao diện Cổng thông tin Huấn luyện viên - Trainer Portal Dashboard).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu xem lịch sử phiên bản giáo án thông qua phương thức `GET /api/workout-plans/:id/versions` kèm Bearer Access Token (JWT) của Huấn luyện viên và mã định danh giáo án `:id` (UUIDv4) trên đường dẫn URL.
  - Xác thực phiên làm việc người dùng qua `JwtAuthGuard` và kiểm tra phân quyền `RolesGuard` với vai trò `Role.TRAINER`.
  - Kiểm tra tính tồn tại của giáo án mục tiêu trong bảng `workout_plans` và xác thực quyền sở hữu của Huấn luyện viên phụ trách (`trainerId = currentUser.sub`). Nếu không tồn tại ném ngoại lệ `404 Not Found`; nếu không thuộc quyền sở hữu ném ngoại lệ `403 Forbidden`.
  - Thực hiện thuật toán truy vết phả hệ phiên bản theo Business Rule **BR-046 (Plan Versioning)**:
    - Truy vết ngược lên **Root Plan** (giáo án gốc ban đầu của nhánh có `parent_plan_id = null`).
    - Thu thập toàn bộ các thế hệ phiên bản con cháu kế thừa (`parent_plan_id`) trong cùng chuỗi phả hệ của chính giáo án đó (bảo đảm 1:1, không bị lẫn các giáo án khác).
  - Bóc tách chi tiết dữ liệu cho từng phiên bản:
    - Tính toán số buổi tập mỗi tuần (`daysPerWeek`) dựa trên các ngày tập duy nhất (`distinct day_of_week`).
    - Đếm tổng số bài tập (`totalExercises`).
    - Trích xuất danh mục nhóm cơ mục tiêu (`muscleGroups`) từ bảng `exercises`.
    - Đánh dấu cờ `isCurrent: true` cho phiên bản mà Huấn luyện viên đang mở từ màn hình chi tiết.
    - Đính kèm danh sách chi tiết bài tập theo từng buổi (`details`) kèm cấu hình từng hiệp (`setDetails`) để phục vụ xem nhanh độc lập.
  - Sắp xếp danh sách phiên bản theo thứ tự giảm dần của số hiệu phiên bản (`version` mới nhất hiển thị trên đầu) và phản hồi HTTP 200 OK.

---

## 3.48.8.2 Screen Layout

*Figure 48.8: Màn hình Xem lịch sử phiên bản giáo án (Trainer Plan Version History)*

Giao diện bao gồm thanh điều hướng Breadcrumb, tiêu đề trang, bộ lọc phân loại nguồn gốc giáo án, dòng thời gian (Timeline) hiển thị các thẻ phiên bản theo thứ tự thời gian và Modal xem nhanh chi tiết bài tập:

- **BREADCRUMB & HEADER:**
  - **Liên kết điều hướng (Parent Link):** Tên giáo án hiện tại kèm đường dẫn quay lại màn hình chi tiết `/trainer/lesson-plans/[id]`.
  - **Tiêu đề trang (Page Title):** "Lịch sử phiên bản giáo án".
  - **Mô tả trang (Description):** "Theo dõi dòng thời gian tiến hóa và các lần điều chỉnh bài tập của giáo án...".
  - **Nút Chỉnh sửa giáo án (Button Primary):** Nút tắt dẫn thẳng sang màn hình `/trainer/lesson-plans/[id]/edit` để chỉnh sửa hoặc tạo phiên bản nâng cấp mới.
  - **Nút Quay lại chi tiết (Button Outline):** Quay lại màn hình chi tiết giáo án.

- **BỘ LỌC PHÂN LOẠI PHIÊN BẢN (Filter Tabs):**
  - **Tab Tất cả phiên bản (Button Tab):** Hiển thị toàn bộ các phiên bản đã ghi nhận trong cây phả hệ giáo án kèm số lượng (Icon `History`).
  - **Tab Giáo án AI (Button Tab):** Lọc riêng các phiên bản do AI Smart Coach tự động đề xuất dựa trên đánh giá thể chất (Icon `Sparkles`).
  - **Tab Giáo án nhóm cơ (Button Tab):** Lọc riêng các phiên bản khung mẫu do HLV tự soạn thủ công theo từng nhóm cơ (Icon `Dumbbell`).
  - **Huy hiệu tổng kết phả hệ:** Hiển thị tổng số phiên bản đã được ghi nhận trong hệ thống (Icon `GitBranch`).

- **DANH SÁCH CÁC THẺ PHIÊN BẢN (Timeline Cards):**
  - **Thẻ Phiên bản (Version Card):**
    - **Số hiệu phiên bản (Badge Mono):** Hiển thị số hiệu phiên bản (ví dụ: `v1.0`, `v2.0`, `v3.0`).
    - **Trạng thái hoạt động (Status Badge):**
      - `Đang kích hoạt (ACTIVE)`: Badge xanh lá Emerald.
      - `Đã lưu trữ (ARCHIVED)`: Badge xám.
      - `Bản nháp (DRAFT)`: Badge vàng cam.
    - **Huy hiệu nguồn gốc (Type Badge):**
      - `AI Smart Coach`: Nhãn tím cho giáo án AI đề xuất.
      - `Học viên: [Họ tên]`: Nhãn xanh dương cho giáo án gán riêng học viên.
      - `Khung mẫu dùng chung`: Nhãn xám cho giáo án bài giảng mẫu.
    - **Huy hiệu Phiên bản đang mở (Current Badge):** Nổi bật viền xanh Emerald và icon `CheckCircle2` trên thẻ của phiên bản HLV đang xem.
    - **Tên giáo án & Mục tiêu (Typography):** Tên giáo án và mục tiêu thể hình (Tăng cơ, Giảm mỡ...).
    - **Lưới thông số kỹ thuật (Specs Grid):** 4 ô tóm tắt gồm Thời lượng (tuần), Lịch tập (buổi/tuần), Tổng số bài tập, Kiểu phả hệ (Kế thừa / Khởi tạo).
    - **Danh mục nhóm cơ (Muscle Group Tags):** Danh sách các tag nhóm cơ tác động chính (`Ngực`, `Tay sau`, `Lưng`, `Chân`...).
    - **Nút Xem chi tiết bài tập (Button Outline):** Mở cửa sổ Modal xem nhanh bài tập của phiên bản đó.
    - **Nút Chỉnh sửa bản này (Button Link):** Dẫn đến trang chỉnh sửa nếu phiên bản không ở trạng thái lưu trữ (`ARCHIVED`).

- **CỬA SỔ XEM NHANH CHI TIẾT BÀI TẬP (Plan Version Detail Modal):**
  - **Header Modal:** Tiêu đề phiên bản, trạng thái, mục tiêu, thời lượng và tổng số bài tập.
  - **Danh sách theo ngày tập (Day Panels):** Gom nhóm bài tập theo Thứ trong tuần (Thứ 2..Chủ Nhật).
  - **Thông tin từng bài tập:** Tên bài tập, nhóm cơ, dụng cụ, số hiệp, số reps, mức tạ gợi ý (kg / bodyweight), thời gian nghỉ.
  - **Chi tiết từng hiệp (Set Details):** Bảng hiển thị số hiệp, reps và mức tạ riêng biệt của từng hiệp nếu có cấu hình nâng cao.
  - **Nút Đóng (Button Outline):** Đóng cửa sổ modal.

---

## 3.48.8.3 Function Details

### Input Data
| Data Name | Description |
| :--- | :--- |
| `id` (Param) | Định danh duy nhất (UUIDv4) của giáo án cần tra cứu lịch sử phiên bản trên URL |

### Validation Rules
- **Rule 1 (Mã giáo án hợp lệ):** Tham số `id` bắt buộc phải là định dạng UUID phiên bản 4 hợp lệ (`ParseUUIDPipe`).
- **Rule 2 (Xác thực đăng nhập):** Yêu cầu Token JWT hợp lệ của người dùng đang đăng nhập (`JwtAuthGuard`).
- **Rule 3 (Phân quyền vai trò):** Người dùng bắt buộc phải có vai trò Huấn luyện viên (`Role.TRAINER`).
- **Rule 4 (Quyền sở hữu giáo án):** Giáo án phải thuộc quyền quản lý trực tiếp của Huấn luyện viên (`trn_id = currentUser.sub`). Không cho phép xem lịch sử giáo án của HLV khác.
- **Rule 5 (Tồn tại trong hệ thống):** Giáo án phải tồn tại trong cơ sở dữ liệu (`workout_plans`).

### Output Data
| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi thành công (200 OK) |
| `message` | Thông điệp kết quả: "Plan version history retrieved successfully." |
| `data` | Mảng chứa danh sách các phiên bản giáo án (`WorkoutPlanVersionItemDto[]`) |
| `data[].id` | Mã UUID của phiên bản giáo án |
| `data[].version` | Số thứ tự phiên bản (`1`, `2`, `3`...) |
| `data[].planName` | Tên giáo án tại phiên bản này |
| `data[].goal` | Mục tiêu rèn luyện thể hình |
| `data[].durationWeeks` | Số tuần thực hiện |
| `data[].status` | Trạng thái phiên bản (`ACTIVE`, `ARCHIVED`, `DRAFT`) |
| `data[].isAiGenerated` | Cờ đánh dấu giáo án do AI tạo (`true` / `false`) |
| `data[].planType` | Loại giáo án (`TEMPLATE` hoặc `CUSTOM_SESSION`) |
| `data[].parentPlanId` | Mã UUID của giáo án cha mà phiên bản này kế thừa |
| `data[].isCurrent` | Cờ đánh dấu phiên bản mà Huấn luyện viên đang mở |
| `data[].daysPerWeek` | Số buổi tập trong tuần |
| `data[].totalExercises` | Tổng số bài tập có trong phiên bản này |
| `data[].muscleGroups` | Danh sách các nhóm cơ được tác động |
| `data[].customer` | Thông tin học viên được chỉ định (`id`, `fullName`, `customerCode`, `avatarUrl`) hoặc `null` |
| `data[].details` | Danh sách chi tiết bài tập theo buổi, gồm số hiệp, reps, mức tạ, thời gian nghỉ và chi tiết từng hiệp |

---

## Business Rules

**Applicable Business Rules:** BR-046, BR-047

- **BR-046 (Plan Versioning):** Khi chỉnh sửa giáo án đang kích hoạt, hệ thống tự động nhảy version (v1.0 -> v2.0) và lưu trữ bản cũ (`ARCHIVED`) để đối chiếu lịch sử tập và bảo toàn tính toàn vẹn của các ca tập đã diễn ra trong quá khứ.
- **BR-047 (Plan Publishing):** Khi kích hoạt giáo án mới cho một học viên, toàn bộ các giáo án đang hoạt động trước đó của học viên đó sẽ tự động chuyển sang trạng thái lưu trữ (`ARCHIVED`).
