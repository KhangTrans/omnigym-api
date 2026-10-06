# 3.54.1 Function: Create Staff

## 3.54.1.1 Function Description

- **Interface:** Web Page (/admin/staff) — Staff Management Screen (StaffFormModal dialog)
- **Data Processing Overview:**
  - Receive staff registration payload from client request body.
  - Validate input formatting, mandatory constraints, and age eligibility (18 <= age < 65).
  - Verify uniqueness of email, phone number, and staffCode in the database.
  - Generate cryptographically secure random password and compute salted bcrypt hash.
  - Execute database transaction inserting synchronized records into `accounts` and `staff` tables.
  - Dispatch account onboarding email containing generated credentials via mail service.
  - Return HTTP 201 Created response containing newly created staff details excluding sensitive password hashes.

---

## 3.54.1.2 Screen Layout

*Figure 54.1: Create Staff Modal Screen*

- **Header Panel:** Dialog title ("Tạo nhân viên"), contextual description ("Thêm mới nhân sự vào hệ thống OmniGym"), and close button (`X`).
- **Group 1: Thông tin nhân viên (Personal Information):**
  - **Họ và tên:** Ô nhập họ tên đầy đủ, đánh dấu hoa thị đỏ (`*`), placeholder: *"Lâm Quốc Việt"*.
  - **Mã nhân viên:** Ô nhập mã công vụ (font-mono), đánh dấu hoa thị đỏ (`*`), có nút bấm **"Sinh mã"** (icon `Sparkles`) để tự động điền mã ngẫu nhiên dạng `STF-YYYY-XXX`, placeholder: *"VD: STF-2026-001"*.
  - **Email:** Ô nhập email đăng nhập, đánh dấu hoa thị đỏ (`*`), placeholder: *"viet.lam@gymcore.vn"*.
  - **Số điện thoại:** Ô nhập số điện thoại liên lạc, đánh dấu hoa thị đỏ (`*`), placeholder: *"0901 234 567"*.
  - **Giới tính:** Hộp chọn thả xuống (dropdown) gồm `Nam` (`MALE`) và `Nữ` (`FEMALE`), đánh dấu hoa thị đỏ (`*`).
  - **Ngày sinh (18 - 65 tuổi):** Ô chọn ngày tháng năm sinh (`input type="date"`), đánh dấu hoa thị đỏ (`*`).
  - **Quê quán:** Hộp chọn tìm kiếm tỉnh/thành phố (danh mục 34 tỉnh thành Việt Nam), đánh dấu hoa thị đỏ (`*`).
- **Group 2: Quyền truy cập & Tài khoản (Access & Account):**
  - **Trạng thái tài khoản:** Hộp chọn thả xuống (dropdown) gồm `Đang làm việc` (`ACTIVE`) và `Đã nghỉ` (`LOCKED`).
  - **Thông báo cấp mật khẩu:** Khung viền ngọc lục bảo hiển thị thông báo: *"Cấp phát mật khẩu tự động qua Email - Mật khẩu khởi tạo sẽ được hệ thống sinh ngẫu nhiên an toàn và gửi trực tiếp đến địa chỉ email của nhân viên ngay sau khi tạo tài khoản."*.
- **Footer Actions:** Nút **"Huỷ"** (Cancel) và nút **"Tạo nhân viên"** (Submit) màu xanh ngọc lục bảo kèm hiệu ứng quay spinner khi đang xử lý.

---

## 3.54.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `fullName` | Họ và tên đầy đủ của nhân viên (request body) |
| `email` | Địa chỉ email đăng nhập duy nhất (request body) |
| `phone` | Số điện thoại di động liên lạc (request body) |
| `gender` | Giới tính nhân viên: `MALE` hoặc `FEMALE` (request body) |
| `dob` | Ngày tháng năm sinh định dạng YYYY-MM-DD (request body) |
| `hometown` | Quê quán thuộc danh mục 34 tỉnh thành (request body) |
| `staffCode` | Mã nhân viên công vụ (request body) |
| `status` | Trạng thái tài khoản ban đầu: `ACTIVE` hoặc `LOCKED` (request body, optional) |

### Validation Rules

- `fullName`: Bắt buộc nhập, tối đa 100 ký tự. Chỉ chứa chữ cái và một khoảng trắng giữa các từ. Lỗi: 400 Bad Request — *"Vui lòng nhập họ và tên nhân viên."* hoặc *"Họ và tên chỉ được chứa chữ cái, mỗi từ chỉ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt."*.
- `email`: Bắt buộc nhập, đúng định dạng RFC 5322, tối đa 100 ký tự. Lỗi: 400 Bad Request — *"Vui lòng nhập địa chỉ email nhân viên."* hoặc *"Định dạng email không hợp lệ."*.
- `phone`: Bắt buộc nhập, đúng định dạng di động Việt Nam 10 số. Lỗi: 400 Bad Request — *"Vui lòng nhập số điện thoại liên lạc."* hoặc *"Số điện thoại không đúng định dạng số di động Việt Nam (Ví dụ: 0901234567 hoặc +84901234567)."*.
- `gender`: Bắt buộc chọn giá trị `MALE` hoặc `FEMALE`. Lỗi: 400 Bad Request — *"Vui lòng chọn giới tính."* hoặc *"Giới tính phải là Nam (MALE) hoặc Nữ (FEMALE)."*.
- `dob`: Bắt buộc chọn, tuổi từ đủ 18 đến dưới 65. Lỗi: 400 Bad Request — *"Vui lòng chọn ngày tháng năm sinh."*, *"Ngày sinh không hợp lệ."*, hoặc *"Năm sinh của nhân viên phải từ năm {minBirthYear} đến năm {maxBirthYear} (từ 18 đến dưới 65 tuổi)."*.
- `hometown`: Bắt buộc chọn, chuỗi ký tự tối đa 255 ký tự. Lỗi: 400 Bad Request — *"Vui lòng chọn quê quán."*.
- `staffCode`: Bắt buộc nhập, chuỗi ký tự tối đa 50 ký tự. Lỗi: 400 Bad Request — *"Vui lòng nhập mã nhân viên."*.
- `email` uniqueness: Không được trùng với tài khoản đã có trong bảng `accounts`. Lỗi: 409 Conflict — *"Địa chỉ email này đã được sử dụng trong hệ thống."*.
- `phone` uniqueness: Không được trùng với tài khoản đã có trong bảng `accounts`. Lỗi: 409 Conflict — *"Số điện thoại này đã được sử dụng trong hệ thống."*.
- `staffCode` uniqueness: Không được trùng với nhân viên đã có trong bảng `staff`. Lỗi: 409 Conflict — *"Mã nhân viên \"{staffCode}\" đã tồn tại trong hệ thống."*.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (201 Created) |
| `message` | Thông báo kết quả: *"Tạo nhân viên thành công"* |
| `data.staff_id` | Khóa chính của nhân viên mới (UUID) |
| `data.staffCode` | Mã định danh công vụ (ví dụ: `STF-2026-001`) |
| `data.fullName` | Họ và tên nhân viên |
| `data.email` | Địa chỉ email đăng nhập |
| `data.phone` | Số điện thoại liên lạc |
| `data.gender` | Giới tính nhân viên (`MALE` / `FEMALE`) |
| `data.dob` | Ngày tháng năm sinh (`YYYY-MM-DD`) |
| `data.hometown` | Quê quán |
| `data.status` | Trạng thái tài khoản ban đầu (`ACTIVE`) |
| `data.createdAt` | Thời điểm tạo tài khoản |
