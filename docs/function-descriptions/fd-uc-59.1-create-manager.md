# 3.59.1 Function: Create Manager

## 3.59.1.1 Function Description

- **Interface:** Web Page (/admin/managers) — Manager Management Screen (CreateManagerModal dialog)
- **Data Processing Overview:**
  - Receive manager registration payload from client request body.
  - Validate input formatting, mandatory constraints, and age eligibility (18 <= age < 65).
  - Verify uniqueness of email and phone number in the database.
  - Generate cryptographically secure random password and compute salted bcrypt hash.
  - Auto-generate standardized manager code (`MGR-YYYY-XXX`).
  - Execute database transaction inserting synchronized records into `accounts` and `managers` tables.
  - Dispatch account onboarding email containing generated credentials via mail service.
  - Return HTTP 201 Created response containing newly created manager details excluding sensitive password hashes.

---

## 3.59.1.2 Screen Layout

*Figure 59.1: Create Manager Modal Screen*

- **Header Panel:** Dialog title ("Tạo tài khoản quản lý"), contextual sub-label ("Thông tin tài khoản"), and close button (`X`).
- **Form Fields Grid:**
  - **Họ và tên:** Ô nhập họ tên, viền xanh ngọc khi active, đánh dấu hoa thị đỏ (`*`), placeholder: *"Nhập họ và tên..."*.
  - **Email:** Ô nhập email công vụ, đánh dấu hoa thị đỏ (`*`), placeholder: *"email@omnigym.com"*.
  - **Số điện thoại:** Ô nhập số điện thoại liên lạc, đánh dấu hoa thị đỏ (`*`), placeholder: *"0901234567"*.
  - **Giới tính:** Hộp chọn thả xuống (dropdown) gồm `Nam` (`MALE`) và `Nữ` (`FEMALE`), đánh dấu hoa thị đỏ (`*`).
  - **Ngày sinh:** Ô chọn ngày tháng năm sinh (`input type="date"`), đánh dấu hoa thị đỏ (`*`).
  - **Quê quán:** Hộp chọn tìm kiếm tỉnh/thành phố (danh mục 34 tỉnh thành Việt Nam), đánh dấu hoa thị đỏ (`*`).
- **Security Notice Note:** Dòng ghi chú nhỏ phía dưới form: *"Mật khẩu tạm được gửi qua email. Tài khoản ở trạng thái “Chưa xác minh” cho tới khi quản lý kích hoạt."*.
- **Footer Actions:** Nút **"Huỷ"** (Cancel) và nút **"Tạo tài khoản"** (Submit) màu xanh ngọc lục bảo kèm hiệu ứng quay spinner khi đang xử lý.

---

## 3.59.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `fullName` | Họ và tên đầy đủ của Quản lý mới (request body) |
| `email` | Địa chỉ email đăng nhập duy nhất (request body) |
| `phone` | Số điện thoại di động liên lạc (request body) |
| `gender` | Giới tính quản lý: `MALE` hoặc `FEMALE` (request body) |
| `dob` | Ngày tháng năm sinh định dạng YYYY-MM-DD (request body) |
| `hometown` | Quê quán thuộc danh mục 34 tỉnh thành (request body) |

### Validation Rules

- `fullName`: Bắt buộc nhập, tối đa 100 ký tự. Chỉ chứa chữ cái và một khoảng trắng giữa các từ. Lỗi: 400 Bad Request — *"Vui lòng nhập họ và tên quản lý."* hoặc *"Họ và tên chỉ được chứa chữ cái, mỗi từ chỉ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt."*.
- `email`: Bắt buộc nhập, đúng định dạng RFC 5322, tối đa 100 ký tự. Lỗi: 400 Bad Request — *"Vui lòng nhập địa chỉ email công vụ."* hoặc *"Định dạng email không hợp lệ."*.
- `phone`: Bắt buộc nhập, đúng định dạng di động Việt Nam 10 số. Lỗi: 400 Bad Request — *"Vui lòng nhập số điện thoại liên lạc."* hoặc *"Số điện thoại không đúng định dạng số di động Việt Nam (Ví dụ: 0901234567 hoặc +84901234567)."*.
- `gender`: Bắt buộc chọn giá trị `MALE` hoặc `FEMALE`. Lỗi: 400 Bad Request — *"Vui lòng chọn giới tính."* hoặc *"Giới tính phải là Nam (MALE) hoặc Nữ (FEMALE)."*.
- `dob`: Bắt buộc chọn, tuổi từ đủ 18 đến dưới 65. Lỗi: 400 Bad Request — *"Vui lòng chọn ngày tháng năm sinh."*, *"Ngày sinh không hợp lệ."*, hoặc *"Năm sinh của quản lý phải từ năm {minBirthYear} đến năm {maxBirthYear} (từ 18 đến dưới 65 tuổi)."*.
- `hometown`: Bắt buộc chọn, chuỗi ký tự tối đa 255 ký tự. Lỗi: 400 Bad Request — *"Vui lòng chọn quê quán."*.
- `email` uniqueness: Không được trùng với tài khoản đã có trong bảng `accounts`. Lỗi: 409 Conflict — *"Địa chỉ email này đã được sử dụng trong hệ thống."*.
- `phone` uniqueness: Không được trùng với tài khoản đã có trong bảng `accounts`. Lỗi: 409 Conflict — *"Số điện thoại này đã được sử dụng trong hệ thống."*.
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `SYSTEM_ADMIN` hoặc `ADMIN`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (201 Created) |
| `message` | Thông báo kết quả: *"Tạo tài khoản quản lý thành công. Mật khẩu tạm đã được gửi đến email."* |
| `data.mgr_id` | Khóa chính của quản lý mới (UUID) |
| `data.managerCode` | Mã định danh công vụ (ví dụ: `MGR-2026-001`) |
| `data.fullName` | Họ và tên quản lý |
| `data.email` | Địa chỉ email đăng nhập |
| `data.phone` | Số điện thoại liên lạc |
| `data.gender` | Giới tính quản lý (`MALE` / `FEMALE`) |
| `data.dob` | Ngày tháng năm sinh (`YYYY-MM-DD`) |
| `data.hometown` | Quê quán |
| `data.status` | Trạng thái tài khoản ban đầu (`ACTIVE`) |
| `data.createdAt` | Thời điểm tạo tài khoản |
