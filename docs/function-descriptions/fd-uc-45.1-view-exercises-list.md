# 3.45.1 Function: View Exercises List

## 3.45.1.1 Function Description
- **Primary Actor:** Trainer, Manager
- **Interface:**
  - Giao diện Không gian Huấn luyện viên (`/trainer/exercises`): Màn hình chuyên dụng cho Huấn luyện viên (Trainer) tra cứu kho bài tập chuẩn và bài tập cá nhân phục vụ thiết kế giáo án và xếp lịch tập cho học viên.
  - Giao diện Quản trị Cơ sở (`/admin/exercises`): Màn hình chuyên biệt cho Quản lý (Manager) giám sát, kiểm tra và khai báo các bài tập chuẩn của toàn hệ thống phòng gym.
- **Data Processing Overview:**
  - Tiếp nhận và xác thực JWT Bearer Token trong Authorization header của yêu cầu từ người dùng (`Trainer`, `Manager`, `SystemAdmin`), kiểm tra trạng thái hoạt động của tài khoản và quyền hạn truy cập thông qua `JwtAuthGuard` và `RolesGuard`. Nếu chưa đăng nhập hoặc không có quyền truy cập, hệ thống từ chối yêu cầu và phản hồi mã lỗi 401 Unauthorized hoặc 403 Forbidden (Exception EX-01).
  - Tiếp nhận các tiêu chí lọc và tìm kiếm từ truy vấn HTTP (`ExerciseQueryDto`) bao gồm: từ khóa tìm kiếm theo tên bài tập (`search`), nhóm cơ tác động chính (`muscle_group`), thiết bị / dụng cụ tập luyện (`equipment`), cờ nguồn gốc bài tập (`isCustom`), số thứ tự trang (`page`), số bản ghi trên mỗi trang (`limit`).
  - Xử lý chuẩn hóa chuỗi và xây dựng điều kiện lọc linh hoạt trên Prisma ORM:
    - Tìm kiếm tương đối theo tên bài tập không phân biệt hoa thường (`name.contains`, `mode: 'insensitive'`).
    - Lọc theo nhóm cơ tác động chính không phân biệt hoa thường (`muscle_group.equals`, `mode: 'insensitive'`).
    - Lọc theo thiết bị dụng cụ (`equipment.contains`, `mode: 'insensitive'`).
    - Lọc theo nguồn gốc: Bài tập chuẩn hệ thống (`isCustom: false`) hoặc Bài tập tùy chỉnh của HLV (`isCustom: true`).
  - Thực thi truy vấn cơ sở dữ liệu đồng thời trên bảng `exercises`:
    - Đếm tổng số bài tập thỏa mãn bộ lọc (`prisma.exercise.count`).
    - Lấy danh sách bài tập phân trang (`prisma.exercise.findMany`) với độ lệch `skip = (page - 1) * limit` và giới hạn `take = limit`, kèm thông tin tài khoản người tạo (`include.accounts`), sắp xếp theo tên bài tập tăng dần (`name: 'asc'`).
  - Xử lý trường hợp không tìm thấy bài tập phù hợp (Exception EX-02 No Exercises Found): Khi kết quả tìm kiếm không có bản ghi nào (`total = 0`), hệ thống trả về mảng dữ liệu rỗng `data: []` kèm tổng số 0, phía giao diện hiển thị trạng thái Empty State thông báo tự nhiên cho người dùng thay vì gây lỗi hệ thống.
  - Đóng gói và phản hồi dữ liệu danh sách bài tập kèm siêu dữ liệu phân trang: `data`, `total`, `page`, `limit`, `totalPages`.

---

## 3.45.1.2 Screen Layout

### 1. Giao diện Danh sách bài tập cho Huấn luyện viên (`/trainer/exercises`)

*Figure 45.1a: Màn hình Danh sách bài tập dành cho Huấn luyện viên (Trainer Exercises List Page)*

Giao diện tích hợp trong phân hệ nghiệp vụ Huấn luyện viên của OmniGym, được xây dựng theo kiến trúc Data Table trực quan:

- **Thanh tiêu đề trang:** Hiển thị tiêu đề "Danh sách bài tập" cùng nút thao tác nhanh:
  - *Nút "Làm mới":* Biểu tượng xoay `RefreshCw` giúp tải lại danh sách mới nhất từ cơ sở dữ liệu mà không cần tải lại toàn bộ trang web.
  - *Nút "Tạo bài tập tùy chỉnh":* Nút bấm chính điều hướng sang trang tạo bài tập riêng của HLV (`/trainer/exercises/create`).
- **Thanh tìm kiếm & Bộ lọc nhanh:**
  - *Ô tìm kiếm:* Ô nhập liệu dạng văn bản với icon kính lúp, cho phép tìm bài tập theo tên hoặc từ khóa kỹ thuật.
  - *Bộ lọc Nhóm cơ:* Dropdown chọn nhanh theo các nhóm cơ chủ đạo (Ngực, Lưng / Xô, Chân / Đùi, Vai, Tay trước, Tay sau, Cơ bụng / Core, Cardio / Toàn thân).
  - *Bộ lọc Dụng cụ:* Dropdown chọn thiết bị cần thiết (Tạ đơn, Tạ đòn, Máy khối, Máy cáp, Dây kháng lực, Trọng lượng cơ thể).
  - *Bộ lọc Nguồn bài tập:* Lọc theo "Thư viện phòng gym" (chuẩn chung) hoặc "Bài tập tùy chỉnh HLV".
- **Bảng danh mục bài tập (Data Table):**
  - *Cột Tên bài tập:* Hiển thị tên bài tập dạng liên kết bấm được (TextLink) kèm đoạn mô tả tóm tắt kỹ thuật bên dưới.
  - *Cột Nhóm cơ chính:* Hiển thị huy hiệu (Badge) màu xanh lục chỉ rõ nhóm cơ tác động chủ yếu.
  - *Cột Dụng cụ:* Hiển thị tên thiết bị cần dùng hoặc nhãn "Không yêu cầu".
  - *Cột Video thị phạm:* Huy hiệu tím "Có video" kèm icon Video nếu bài tập đã có link CDN Cloudinary, hoặc nhãn "Chưa có".
  - *Cột Nguồn bài tập:* Huy hiệu phân định rõ ràng ("Thư viện phòng gym" nếu do Quản lý tạo hoặc "Bài tập HLV" nếu do Huấn luyện viên tự tạo).
  - *Cột Thao tác:* Nút liên kết "Chi tiết" chuyển hướng trực tiếp sang màn hình xem chi tiết bài tập (`/trainer/exercises/${id}`).
- **Khung trạng thái rỗng (Empty State):** Xuất hiện khi không tìm thấy bài tập nào khớp bộ lọc, hiển thị biểu tượng hộp rỗng kèm thông báo thân thiện: *"Chưa có bài tập nào. Không tìm thấy bài tập nào phù hợp với điều kiện tìm kiếm. Vui lòng thử lại với từ khóa hoặc bộ lọc khác."*
- **Thanh phân trang (Pagination Bar):** Hiển thị số lượng bài tập, trang hiện tại, nút trang trước (Previous) và trang kế tiếp (Next).

---

### 2. Giao diện Quản lý kho bài tập toàn hệ thống (`/admin/exercises`)

*Figure 45.1b: Màn hình Quản trị Kho bài tập dành cho Quản lý (Admin Exercises Management Page)*

Giao diện nằm trong phân hệ Quản trị (`/admin/exercises`) dành cho Quản lý (Manager):

- **Thẻ thống kê nhanh (KPI Summary Cards):** 3 thẻ chỉ số ở đầu trang gồm:
  - Tổng số bài tập đang có trong kho dữ liệu.
  - Số lượng bài tập chuẩn chung của hệ thống.
  - Số lượng bài tập đã tích hợp video thị phạm chuẩn CDN.
- **Thanh công cụ lọc & Chuyển đổi hiển thị:**
  - Ô tìm kiếm bài tập toàn diện theo tên.
  - Bộ chọn nhóm cơ và bộ chọn dụng cụ.
  - Bộ nút chuyển đổi chế độ xem: Dạng bảng (Table view) và Dạng thẻ lưới (Grid card view).
  - Nút "Khai Báo Bài Tập Mới" nổi bật màu xanh lục điều hướng sang `/admin/exercises/create`.
- **Cửa sổ chi tiết bài tập xem nhanh (Quick View Modal):** Khi bấm xem chi tiết ở màn hình Quản lý, cửa sổ modal mở lên hiển thị video thị phạm phát trực tiếp và toàn văn hướng dẫn kỹ thuật chuẩn cùng lưu ý an toàn.

---

## 3.45.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `search` | Từ khóa tìm kiếm bài tập theo tên (tùy chọn, chuỗi ký tự) |
| `muscle_group` | Tên nhóm cơ chính cần lọc (tùy chọn, ví dụ: Ngực, Lưng, Chân...) |
| `equipment` | Tên thiết bị / dụng cụ tập luyện cần lọc (tùy chọn, ví dụ: Tạ đòn, Tạ đơn...) |
| `isCustom` | Cờ lọc nguồn gốc bài tập (tùy chọn: `'true'` cho bài tập HLV, `'false'` cho bài chuẩn phòng gym) |
| `page` | Số thứ tự trang hiện tại (tùy chọn, số nguyên dương, mặc định: 1) |
| `limit` | Số lượng bài tập hiển thị trên mỗi trang (tùy chọn, số nguyên dương, mặc định: 20) |

### Validation Rules

- **Quy tắc xác thực phiên đăng nhập (EX-01):** Người dùng bắt buộc phải gửi kèm Access Token hợp lệ của vai trò được phép (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`). Nếu không có token hoặc sai quyền, hệ thống chặn truy cập và trả về mã lỗi 401 / 403.
- **Quy tắc tham số phân trang:** Tham số `page` và `limit` nếu được cung cấp phải là số nguyên dương lớn hơn hoặc bằng 1. Nếu không truyền, hệ thống tự động gán giá trị mặc định (`page = 1`, `limit = 20`).
- **Quy tắc xử lý kết quả rỗng (EX-02):** Khi không có bài tập nào thỏa mãn điều kiện lọc, hệ thống trả về mảng rỗng `data: []` và `total: 0` với mã trạng thái HTTP 200 OK. Phía giao diện hiển thị thông báo trạng thái rỗng thân thiện, không làm gián đoạn trải nghiệm người dùng.
- **Quy tắc sắp xếp:** Danh sách bài tập mặc định được sắp xếp theo thứ tự bảng chữ cái tên bài tập tăng dần (`name: asc`) để tiện tra cứu.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `data` | Mảng chứa danh sách các bài tập thỏa mãn điều kiện tìm kiếm và phân trang |
| `data[].id` | Mã định danh duy nhất của bài tập (UUID) |
| `data[].name` | Tên bài tập |
| `data[].muscle_group` | Nhóm cơ tác động chính |
| `data[].equipment` | Dụng cụ / thiết bị tập luyện cần dùng |
| `data[].videoUrl` | Đường dẫn HTTPS video thị phạm trên Cloudinary CDN (nếu có) |
| `data[].instruction` | Hướng dẫn kỹ thuật chuẩn, nhịp thở và các lỗi sai thường gặp |
| `data[].isCustom` | Cờ phân định bài tập: `false` (chuẩn hệ thống) hoặc `true` (tùy chỉnh của HLV) |
| `data[].acc_id` | Mã UUID tài khoản người tạo bài tập |
| `data[].accounts` | Thông tin người tạo (email, họ tên Quản lý hoặc Huấn luyện viên) |
| `total` | Tổng số lượng bài tập thỏa mãn bộ lọc trong toàn bộ cơ sở dữ liệu |
| `page` | Số thứ tự trang hiện tại |
| `limit` | Số lượng phần tử trên mỗi trang |
| `totalPages` | Tổng số trang tính theo công thức `ceil(total / limit)` |
