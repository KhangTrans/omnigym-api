# 3.41.1 Function: Xem Danh Sách Giáo Án Huấn Luyện (UC-41.1: View Lesson Plan List)

## 3.41.1.1 Function Description

- **Interface:** Web Management Interface (Trainer Portal - `/trainer/lesson-plans`)
- **Data Processing Overview:**
  - Xác thực phiên làm việc thông qua token JWT và kiểm tra phân quyền vai trò Huấn luyện viên (`Role.TRAINER`).
  - Trích xuất định danh Huấn luyện viên (`trainerId`) từ thông tin người dùng hiện tại (`CurrentUser('sub')`).
  - Nhận các tham số truy vấn tìm kiếm, bộ lọc trạng thái và phân trang từ `WorkoutPlanQueryDto`.
  - Thực hiện truy vấn cơ sở dữ liệu trên bảng `workout_plans` với điều kiện `trn_id = trainerId`, hỗ trợ tìm kiếm không phân biệt chữ hoa chữ thường (case-insensitive) trên tên giáo án, mục tiêu và tên học viên liên kết.
  - Kết hợp bảng `customers` để lấy thông tin mã học viên, họ tên và ảnh đại diện; đồng thời tổng hợp số buổi tập mỗi tuần từ bảng `workout_plan_details`.
  - Đếm tổng số bản ghi và tính toán số lượng giáo án theo từng nhóm trạng thái (`ACTIVE`, `DRAFT`, `ARCHIVED`).
  - Trả về danh sách giáo án đã định dạng chuẩn cùng dữ liệu phân trang `meta` và thống kê `stats`.

## 3.41.1.2 Screen Layout

*Figure 41.1: Màn hình danh sách giáo án của Huấn luyện viên*

Màn hình quản lý danh mục giáo án gồm tiêu đề trang, thanh công cụ với nút làm mới, thanh tìm kiếm, bộ lọc trạng thái và bảng dữ liệu chính hiển thị danh sách giáo án.

- **Tiêu đề trang (Page Title):** "Danh sách giáo án" kèm breadcrumbs khu vực Huấn luyện viên.
- **Nút Làm mới (Refresh Button):** Biểu tượng quay vòng kèm chữ "Làm mới", dùng để tải lại dữ liệu mới nhất từ hệ thống.
- **Ô tìm kiếm (Search Box):** Ô nhập văn bản với placeholder "Tìm giáo án theo tên, học viên, mục tiêu...", tự động lọc kết quả khi nhập từ khóa.
- **Bộ lọc Trạng thái (Status Filter Dropdown):** Danh sách chọn với các lựa chọn: "Tất cả", "Đang áp dụng", "Bản nháp", "Lưu trữ".
- **Bảng dữ liệu giáo án (Data Table):**
  - **Cột Tên giáo án:** Hiển thị tên giáo án dạng liên kết chữ đậm, khi click sẽ mở trang chi tiết giáo án (`/trainer/lesson-plans/[id]`).
  - **Cột Mục tiêu:** Hiển thị mục tiêu thể hình của giáo án dạng văn bản tự nhiên (ví dụ: `Tăng cơ`, `Giảm mỡ`, `Săn chắc`).
  - **Cột Thời lượng:** Hiển thị số tuần của giáo án và số buổi tập mỗi tuần (ví dụ: `12 tuần · 3 buổi/tuần`).
  - **Cột Phiên bản:** Văn bản hiển thị số phiên bản (ví dụ: `v1`, `v2`, `v3`).
  - **Cột Cập nhật:** Ngày cập nhật lần cuối theo định dạng ngày tháng Việt Nam.
  - **Cột Trạng thái:** Huy hiệu màu sắc hiển thị trạng thái giáo án ("Đang áp dụng" - màu xanh lục, "Bản nháp" - màu vàng/xám, "Lưu trữ" - màu xám).
- **Phân trang (Pagination Controls):** Nút chuyển trang trước/sau và danh sách số trang khi dữ liệu vượt quá số phần tử mỗi trang.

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
