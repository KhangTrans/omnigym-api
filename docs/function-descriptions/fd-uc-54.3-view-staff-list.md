# 3.54.3 Function: View Staff List

## 3.54.3.1 Function Description

- **Primary Actor:** Manager, Admin (SystemAdmin)
- **Interface:** 
  - Giao diện Quản trị OmniGym Management (`/admin/staff`): Giao diện web portal quản trị dành cho Quản lý (Manager) và Quản trị viên (Admin) để theo dõi, tra cứu toàn bộ danh mục nhân sự quầy, kiểm tra thông tin liên lạc, ca làm việc hiện tại và tình trạng công việc của từng nhân viên.
- **Data Processing Overview:**
  - Tiếp nhận và giải mã Access Token (JWT Bearer Token) trong `Authorization` header của yêu cầu từ người dùng thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` và `@Roles(Role.MANAGER, Role.SYSTEM_ADMIN)`: Kiểm tra vai trò của người yêu cầu (`BR-074`: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống; `BR-STF-01`, `BR-080`). Nếu người dùng có vai trò khác (`Staff`, `Trainer`, `Customer`, hoặc `Guest`), từ chối yêu cầu và trả về lỗi `403 Forbidden` (`EX-STF-02`).
  - Tiếp nhận các tham số truy vấn tìm kiếm, lọc và phân trang từ Query Parameters thông qua `ValidationPipe` (`BR-STF-09`):
    - `search`: Từ khóa tìm kiếm chuỗi con (không phân biệt hoa thường) theo mã nhân viên (`staffCode`), họ tên (`fullName`), email, hoặc số điện thoại (`phone`).
    - `status`: Lọc theo trạng thái tài khoản công tác (`ACTIVE`, `UNVERIFIED`, `LOCKED`, hoặc `ALL`) (`BR-STF-05`).
    - `page`: Số thứ tự trang hiện tại (mặc định là `1`, giá trị nguyên dương `>= 1`).
    - `limit`: Số lượng bản ghi trên một trang (mặc định là `10`, tối đa `50` để chống DoS và quá tải máy chủ).
  - Loại trừ dữ liệu xóa mềm (`BR-073`, `BR-STF-08`): Chỉ truy vấn các tài khoản nhân viên hợp lệ, loại trừ các bản ghi đã bị đánh dấu xóa mềm nhằm bảo toàn tính toàn vẹn liên kết dữ liệu lịch sử.
  - Thực thi truy vấn cơ sở dữ liệu (Prisma Service) kết hợp giữa bảng `Staff` và bảng `Account` theo quan hệ kế thừa ISA (`Staff.staff_id = Account.acc_id`) (`BR-STF-03`):
    - Trích xuất các trường thông tin: `staff_id`, `fullName`, `staffCode` từ bảng `Staff`.
    - Trích xuất các trường thông tin: `email`, `phone`, `avatarUrl`, `status`, `createdAt` từ bảng `Account`.
    - Thống kê số lượt điểm danh hội viên do từng nhân sự quầy đã thực hiện từ bảng `CheckInLog` (`CheckInLog.staff_id`) (`BR-STF-07`).
    - Gán thông tin ca làm việc / ca trực hiện tại tương ứng theo lịch vận hành tiêu chuẩn (`BR-STF-06`, `BR-075`).
  - Kiểm soát an toàn và che giấu dữ liệu nhạy cảm (`BR-STF-04`): TUYỆT ĐỐI KHÔNG xuất trường `passwordHash` trong đối tượng phản hồi.
  - Tính toán các chỉ số thống kê tổng quan (Summary KPI Stats): Tổng số nhân viên, số nhân viên đang làm việc (`ACTIVE`), số nhân viên chưa kích hoạt (`UNVERIFIED`), số nhân viên đã bị khóa (`LOCKED`).
  - Trả về đối tượng JSON tiêu chuẩn bao gồm: `data` (mảng danh sách nhân sự quầy), `meta` (thông tin phân trang: `total`, `page`, `limit`, `totalPages`) và `summaryStats` (thống kê tổng quan).
  - Ghi nhận nhật ký kiểm toán hệ thống (`BR-072`, `BR-STF-11`) lưu vết `actorId`, thời gian truy xuất và IP kết nối.

---

## 3.54.3.2 Screen Layout

*Figure 54.3: Màn hình Danh sách Nhân viên (Staff List Page)*

Giao diện được thiết kế theo phong cách tối giản, tinh tế của OmniGym Management (dựa trên chuẩn pixel-perfect-replica), đóng gói toàn bộ bảng điều khiển trong một khối thẻ thống nhất (`card-surface`):

- **Tiêu đề trang (Page Header):**
  - **Đường dẫn điều hướng (Breadcrumbs):** `Quản trị hệ thống > Danh sách nhân viên`.
  - **Tiêu đề chính:** *"Danh sách nhân viên"*.
  - **Đoạn mô tả nghiệp vụ:** *"Tài khoản làm việc tại quầy, kỹ thuật, tạp vụ và kinh doanh của GymCore."*
  - **Nút "Tạo nhân viên" (Create Staff Button):** Nút màu xanh ngọc nổi bật góc phải (`+ Tạo nhân viên`), kích hoạt mở modal tạo tài khoản mới (`UC-54.1`).

- **Khối Thẻ Dữ Liệu Bảng (DataTable Card):**
  - **Thanh công cụ Toolbar trên đầu bảng:**
    - **Ô tìm kiếm:** *"Tìm theo tên, email, số điện thoại..."* với biểu tượng kính lúp.
    - **Hộp chọn lọc trạng thái:** Dropdown lọc (`Trạng thái: Tất cả`, `Đang làm việc`, `Đã nghỉ`).
  - **Bảng dữ liệu (Data Table):**
    - Cột **Nhân viên:** Hiển thị Avatar tròn chữ viết tắt, Họ và tên in đậm màu ngọc lục bảo (cho phép click để mở xem chi tiết hồ sơ nhân sự), bên dưới là địa chỉ email chữ nhỏ màu xám.
    - Cột **Điện thoại:** Số điện thoại di động liên lạc chính thức.
    - Cột **Ngày tạo:** Ngày khởi tạo hồ sơ nhân viên trong hệ thống (định dạng DD/MM/YYYY).
    - Cột **Trạng thái:** Huy hiệu dạng viên thuốc (`Đang làm việc` màu xanh lá, `Đã nghỉ` màu xám).
    - Cột **Thao tác:** Nút **Chi tiết** (icon mắt `Eye`), Nút **Sửa** (icon bút chì `Pencil`) và Nút **Vô hiệu hoá / Kích hoạt** (icon `Lock`/`Unlock`).
  - **Chân trang phân trang (Pagination Footer):**
    - Bên trái: Hiển thị số lượng bản ghi hiện hành (ví dụ: *"Hiển thị 2 / 2 bản ghi"*).
    - Bên phải: Cụm điều khiển trang gồm nút *"Trước"*, nhãn *"Trang 1 / 1"*, và nút *"Sau"*.

- **Cửa sổ xác nhận khóa / mở khóa tài khoản (Staff Status Modal):**
  - Cảnh báo rõ ràng về quyền truy cập hệ thống của nhân viên trước khi xác nhận chuyển trạng thái giữa `ACTIVE` và `LOCKED`.

---

## 3.54.3.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `page` | Integer | Optional, `>= 1`, Default: `1` | Số thứ tự trang cần truy xuất dữ liệu |
| `limit` | Integer | Optional, `1 <= limit <= 50`, Default: `10` | Số lượng bản ghi nhân sự tối đa trên một trang |
| `search` | String | Optional, Max 100 ký tự | Từ khóa tìm kiếm chuỗi con theo `staffCode`, `fullName`, `email`, `phone` |
| `status` | String (Enum) | Optional, Enum: `ACTIVE`, `UNVERIFIED`, `LOCKED`, `ALL` | Bộ lọc theo trạng thái tài khoản và tình trạng công việc của nhân sự |
| `sortBy` | String | Optional, Enum: `createdAt`, `fullName`, `staffCode` | Trường dữ liệu dùng để sắp xếp danh sách (mặc định: `createdAt`) |
| `sortOrder` | String | Optional, Enum: `asc`, `desc` (mặc định: `desc`) | Thứ tự sắp xếp tăng dần hoặc giảm dần |

---

### Validation Rules

- **Quy tắc xác thực quyền quản trị (BR-074, BR-STF-01, BR-080):** Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống. Người gửi yêu cầu bắt buộc phải có Access Token hợp lệ với vai trò `MANAGER` hoặc `SYSTEM_ADMIN`. Mọi vai trò khác bị từ chối với mã lỗi `403 Forbidden` (`EX-STF-02`).
- **Quy tắc giới hạn phân trang an toàn (BR-STF-09):** Tham số `page` phải là số nguyên dương `>= 1`. Tham số `limit` phải là số nguyên dương từ `1` đến `50`. Mọi giá trị vượt quá giới hạn sẽ tự động được chuẩn hóa về ngưỡng an toàn.
- **Quy tắc kiểm tra trạng thái lọc (BR-STF-05):** Nếu tham số `status` được truyền vào, giá trị phải thuộc tập hợp cho phép `['ALL', 'ACTIVE', 'UNVERIFIED', 'LOCKED']`. Nếu không hợp lệ, hệ thống từ chối yêu cầu với lỗi `400 Bad Request`.
- **Quy tắc bảo mật thông tin tài khoản (BR-STF-04):** Trường mật khẩu băm `passwordHash` bắt buộc phải được loại bỏ khỏi đối tượng trả về ở tầng Repository / Service trước khi phản hồi về Client.
- **Quy tắc loại trừ dữ liệu xóa mềm (BR-073, BR-STF-08):** Các tài khoản nhân viên đã bị đánh dấu xóa mềm (`is_deleted = true`) không được đưa vào danh sách trả về.

---

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Integer | Mã trạng thái HTTP phản hồi (chuẩn `200 OK`) |
| `message` | String | Thông báo kết quả truy xuất (ví dụ: *"Truy xuất danh sách nhân viên quầy thành công."*) |
| `data` | Array | Mảng chứa danh sách các đối tượng nhân sự quầy thỏa mãn điều kiện lọc |
| `data[].staff_id` | UUID | Khóa chính của nhân viên trong bảng `Staff` (đồng thời là `Account.acc_id`) |
| `data[].staffCode` | String | Mã định danh công vụ duy nhất của nhân viên (ví dụ: `STF-2026-001`) |
| `data[].fullName` | String | Họ và tên đầy đủ của nhân sự quầy |
| `data[].email` | String | Địa chỉ email đăng nhập và liên lạc của nhân viên |
| `data[].phone` | String | Số điện thoại liên lạc của nhân viên |
| `data[].avatarUrl` | String / Null | Đường dẫn hình ảnh đại diện của nhân viên |
| `data[].status` | Enum | Tình trạng công việc và trạng thái tài khoản (`ACTIVE`, `LOCKED`) |
| `data[].createdAt` | ISO DateTime | Thời điểm tạo tài khoản nhân viên trong hệ thống |
| `data[].currentShift` | String | Thông tin ca làm việc tiêu chuẩn hiện tại của nhân viên |
| `meta.total` | Integer | Tổng số lượng bản ghi nhân sự thỏa mãn điều kiện lọc |
| `meta.page` | Integer | Trang hiện tại |
| `meta.limit` | Integer | Số lượng bản ghi trên một trang |
| `meta.totalPages` | Integer | Tổng số trang kết quả |
| `summaryStats.total` | Integer | Tổng số tài khoản nhân sự quầy trong cơ sở |
| `summaryStats.active` | Integer | Số lượng nhân sự đang hoạt động bình thường (`ACTIVE`) |
| `summaryStats.locked` | Integer | Số lượng nhân sự đang bị khóa hoặc tạm đình chỉ (`LOCKED`) |

---

## Business Rules

**Applicable Business Rules:** BR-080, BR-082, BR-083

- **BR-080 (Manager Assignment):** Admin phân quyền cho Quản lý phòng gym; mỗi người dùng chỉ được truy cập và thực hiện các chức năng phù hợp với quyền hạn được cấp.

- **BR-082 (User Administration):** Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym.

- **BR-083 (Data Privacy (GDPR)):** Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa.
