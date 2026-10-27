# 3.41.1 Function: Xem Danh Sách Giáo Án Huấn Luyện (UC-41.1: View Lesson Plan List)

## 3.41.1.1 Function Description

- **Interface:** Web Management Interface (Trainer Portal - `/trainer/lesson-plans`)
- **Data Processing Overview:**
  - Xác thực phiên làm việc thông qua token JWT và kiểm tra phân quyền vai trò Huấn luyện viên (`Role.TRAINER`).
  - Trích xuất định danh Huấn luyện viên (`trainerId`) từ thông tin người dùng hiện tại (`CurrentUser('sub')`).
  - Nhận các tham số truy vấn tìm kiếm và phân trang từ `WorkoutPlanQueryDto`.
  - Thực hiện truy vấn cơ sở dữ liệu trên bảng `workout_plans` với điều kiện `trn_id = trainerId`, hỗ trợ tìm kiếm không phân biệt chữ hoa chữ thường (case-insensitive) trên tên giáo án và mục tiêu.
  - Đồng thời tổng hợp số bài tập trong từng giáo án từ bảng `workout_plan_details`.
  - Đếm tổng số bản ghi và trả về danh sách giáo án mẫu kèm dữ liệu phân trang `meta`.

## 3.41.1.2 Screen Layout

*Figure 41.1: Màn hình danh sách giáo án mẫu của Huấn luyện viên*

Màn hình quản lý kho giáo án mẫu gồm tiêu đề trang, thanh công cụ với nút làm mới, nút tạo giáo án, thanh tìm kiếm và bảng dữ liệu hiển thị danh sách giáo án mẫu.

- **Tiêu đề trang (Page Title):** "Danh sách giáo án" kèm breadcrumbs khu vực Huấn luyện viên.
- **Nút Làm mới (Refresh Button):** Biểu tượng quay vòng kèm chữ "Làm mới", dùng để tải lại dữ liệu mới nhất từ hệ thống.
- **Nút Tạo giáo án (Create Plan Button):** Điều hướng tới trang tạo khung giáo án mẫu mới (`/trainer/lesson-plans/create`).
- **Ô tìm kiếm (Search Box):** Ô nhập văn bản với placeholder "Tìm giáo án theo tên, mục tiêu...", tự động lọc kết quả khi nhập từ khóa.
- **Bảng dữ liệu giáo án (Data Table):**
  - **Cột Tên giáo án:** Hiển thị tên giáo án dạng liên kết chữ đậm, khi click sẽ mở trang chi tiết giáo án (`/trainer/lesson-plans/[id]`).
  - **Cột Số bài tập:** Hiển thị tổng số bài tập chuyên đề có trong giáo án (ví dụ: `2 bài tập`).
  - **Cột Mục tiêu rèn luyện:** Hiển thị định hướng và mục tiêu rèn luyện của giáo án mẫu (ví dụ: `Tăng cơ ngực, cắt nét tay sau`).
  - **Cột Cập nhật:** Ngày cập nhật lần cuối theo định dạng ngày tháng Việt Nam (`DD/MM/YYYY`).
  - **Cột Thao tác:** Cụm nút thao tác nhanh gồm biểu tượng Xem chi tiết (`Eye`) và Chỉnh sửa (`Pencil`).
- **Phân trang (Pagination Controls):** Nút chuyển trang trước/sau và thông tin số bản ghi hiển thị.

## 3.41.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `search` | Từ khóa tìm kiếm theo tên giáo án, mục tiêu thể hình hoặc tên học viên (Tùy chọn) |
| `status` | Bộ lọc trạng thái giáo án: `DRAFT`, `ACTIVE`, `ARCHIVED` (Tùy chọn) |
| `goal` | Lọc theo mục tiêu cụ thể của giáo án (Tùy chọn) |
| `page` | Số thứ tự trang cần truy xuất (Mặc định: 1) |
| `limit` | Số lượng bản ghi trên một trang (Mặc định: 10) |

### Validation Rules

- `page`: Phải là số nguyên dương lớn hơn hoặc bằng 1 (`@IsInt()`, `@Min(1)`).
- `limit`: Phải là số nguyên dương lớn hơn hoặc bằng 1 (`@IsInt()`, `@Min(1)`).
- `status`: Phải thuộc một trong các giá trị của `PlanStatusQueryEnum` (`DRAFT`, `ACTIVE`, `ARCHIVED`).
- Xác thực phiên làm việc: Bắt buộc truyền mã JWT Bearer hợp lệ của tài khoản có vai trò Huấn luyện viên.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái phản hồi HTTP (200 OK) |
| `message` | Thông báo kết quả ("Truy xuất danh sách giáo án thành công.") |
| `data` | Mảng danh sách giáo án tập luyện của Huấn luyện viên |
| `data[].id` | Mã UUID của giáo án (`plan_id`) |
| `data[].planName` | Tên giáo án |
| `data[].goal` | Mục tiêu thể hình của giáo án |
| `data[].durationWeeks`| Thời lượng giáo án (số tuần) |
| `data[].version` | Số phiên bản của giáo án |
| `data[].isAiGenerated`| Đánh dấu giáo án được gợi ý bởi trí tuệ nhân tạo |
| `data[].status` | Trạng thái giáo án (`ACTIVE`, `DRAFT`, `ARCHIVED`) |
| `data[].daysPerWeek` | Số buổi tập trong tuần |
| `data[].customer` | Đối tượng học viên gồm `id`, `fullName`, `customerCode`, `avatarUrl` |
| `meta.total` | Tổng số lượng giáo án thỏa mãn điều kiện lọc |
| `meta.page` | Trang hiện tại |
| `meta.limit` | Giới hạn số lượng bản ghi mỗi trang |
| `meta.totalPages` | Tổng số trang tương ứng |
| `stats.total` | Tổng số toàn bộ giáo án của Huấn luyện viên |
| `stats.active` | Tổng số giáo án đang áp dụng |
| `stats.draft` | Tổng số giáo án bản nháp |
| `stats.archived` | Tổng số giáo án đã lưu trữ |

---

## Business Rules

**Applicable Business Rules:** BR-047

- **BR-047 (Plan Publishing):** Khi bấm kích hoạt giáo án mới, toàn bộ các giáo án đang hoạt động trước đó của học viên đó sẽ tự động chuyển sang lưu trữ (Archived).
