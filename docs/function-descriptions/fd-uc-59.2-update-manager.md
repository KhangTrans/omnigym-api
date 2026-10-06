# 3.59.2 Function: Update Manager

## 3.59.2.1 Function Description

- **Interface:** Web Page (/admin/managers) — Manager Management Screen (UpdateManagerModal dialog)
- **Data Processing Overview:**
  - Receive manager update payload from client request body with manager `id` parameter.
  - Verify existence of manager in database; return 404 Not Found if missing.
  - Validate input formatting and age eligibility (18 <= age < 65) if `dob` is provided.
  - Verify uniqueness of email, phone number, and managerCode excluding current record.
  - Execute database transaction updating synchronized records in `accounts` and `managers` tables.
  - Return HTTP 200 OK response containing updated manager details excluding sensitive password hashes.

---

## 3.59.2.2 Screen Layout

*Figure 59.2: Update Manager Modal Screen*

- **Header Panel:** Dialog title ("Cập nhật quản lý"), current manager name display in emerald highlight, and close button (`X`).
- **Group 1: Thông tin quản lý (Personal Information):**
  - **Họ và tên:** Ô nhập họ tên đầy đủ, đánh dấu hoa thị đỏ (`*`), placeholder: *"Nhập họ và tên..."*.
  - **Mã quản lý:** Ô nhập mã công vụ (font-mono), đánh dấu hoa thị đỏ (`*`), placeholder: *"VD: MGR-2026-001"*.
  - **Email:** Ô nhập email công vụ, đánh dấu hoa thị đỏ (`*`), placeholder: *"manager@omnigym.com"*.
  - **Số điện thoại:** Ô nhập số điện thoại liên lạc, placeholder: *"0901 234 567"*.
  - **Giới tính:** Hộp chọn thả xuống (dropdown) gồm `Nam` (`MALE`) và `Nữ` (`FEMALE`), đánh dấu hoa thị đỏ (`*`).
  - **Ngày sinh:** Ô chọn ngày tháng năm sinh (`input type="date"`), đánh dấu hoa thị đỏ (`*`).
  - **Quê quán:** Hộp chọn tìm kiếm tỉnh/thành phố (danh mục 34 tỉnh thành), đánh dấu hoa thị đỏ (`*`).
- **Group 2: Quyền truy cập & Tài khoản (Access & Account):**
  - **Trạng thái tài khoản:** Hộp chọn thả xuống (dropdown) gồm `Đang làm việc` (`ACTIVE`) và `Đã nghỉ` (`LOCKED`).
  - **Thẻ Quản lý mật khẩu đăng nhập:** Khung viền tối màu chứa icon chìa khóa `KeyRound`, tiêu đề "Quản lý mật khẩu đăng nhập", văn bản giải thích bảo mật và nút bấm **"Cấp lại mật khẩu qua Email"** (icon `Mail`, căn giữa dọc) để cấp lại mật khẩu ngẫu nhiên mới qua email.
- **Footer Actions:** Nút **"Huỷ"** (Cancel) và nút **"Lưu thay đổi"** (Submit) màu xanh ngọc lục bảo kèm hiệu ứng quay spinner khi đang lưu.

---

## 3.59.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của quản lý (route parameter, UUID) |
| `fullName` | Họ và tên đầy đủ của quản lý (request body, optional) |
| `managerCode` | Mã quản lý công vụ (request body, optional) |
| `email` | Địa chỉ email đăng nhập duy nhất (request body, optional) |
| `phone` | Số điện thoại di động liên lạc (request body, optional) |
| `gender` | Giới tính quản lý: `MALE` hoặc `FEMALE` (request body, optional) |
| `dob` | Ngày tháng năm sinh định dạng YYYY-MM-DD (request body, optional) |
| `hometown` | Quê quán thuộc danh mục 34 tỉnh thành (request body, optional) |
| `status` | Trạng thái tài khoản: `ACTIVE` hoặc `LOCKED` (request body, optional) |

### Validation Rules

- `id`: Bắt buộc hợp lệ và phải tồn tại trong cơ sở dữ liệu. Lỗi: 404 Not Found — *"Không tìm thấy tài khoản quản lý với mã định danh \"{id}\".*".
- `fullName`: Nếu cung cấp, tối đa 100 ký tự. Chỉ chứa chữ cái và một khoảng trắng giữa các từ. Lỗi: 400 Bad Request — *"Họ và tên chỉ được chứa chữ cái, mỗi từ chỉ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt."*.
- `email`: Nếu cung cấp, đúng định dạng RFC 5322, tối đa 100 ký tự. Lỗi: 400 Bad Request — *"Định dạng email không hợp lệ."*.
- `phone`: Nếu cung cấp, đúng định dạng di động Việt Nam 10 số. Lỗi: 400 Bad Request — *"Số điện thoại không đúng định dạng số di động Việt Nam (Ví dụ: 0901234567 hoặc +84901234567)."*.
- `gender`: Nếu cung cấp, phải là `MALE` hoặc `FEMALE`. Lỗi: 400 Bad Request — *"Giới tính phải là Nam (MALE) hoặc Nữ (FEMALE)."*.
- `dob`: Nếu cung cấp, tuổi từ đủ 18 đến dưới 65. Lỗi: 400 Bad Request — *"Ngày sinh không hợp lệ."* hoặc *"Năm sinh của quản lý phải từ năm {minBirthYear} đến năm {maxBirthYear} (từ 18 đến dưới 65 tuổi)."*.
- `email` uniqueness: Không được trùng với tài khoản khác trong bảng `accounts`. Lỗi: 409 Conflict — *"Địa chỉ email này đã được sử dụng bởi tài khoản khác trong hệ thống."*.
- `phone` uniqueness: Không được trùng với tài khoản khác trong bảng `accounts`. Lỗi: 409 Conflict — *"Số điện thoại này đã được sử dụng bởi tài khoản khác trong hệ thống."*.
- `managerCode` uniqueness: Không được trùng với quản lý khác trong bảng `managers`. Lỗi: 409 Conflict — *"Mã quản lý \"{managerCode}\" đã được sử dụng bởi quản lý khác."*.
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `SYSTEM_ADMIN` hoặc `ADMIN`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Cập nhật thông tin quản lý thành công."* |
| `data.mgr_id` | Khóa chính của quản lý (UUID) |
| `data.managerCode` | Mã định danh công vụ (ví dụ: `MGR-2026-001`) |
| `data.fullName` | Họ và tên quản lý |
| `data.email` | Địa chỉ email đăng nhập |
| `data.phone` | Số điện thoại liên lạc |
| `data.gender` | Giới tính quản lý (`MALE` / `FEMALE`) |
| `data.dob` | Ngày tháng năm sinh (`YYYY-MM-DD`) |
| `data.hometown` | Quê quán |
| `data.status` | Trạng thái tài khoản (`ACTIVE` / `LOCKED`) |
| `data.createdAt` | Thời điểm tạo tài khoản |
