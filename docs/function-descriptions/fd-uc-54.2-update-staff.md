# 3.54.2 Function: Update Staff

## 3.54.2.1 Function Description

- **Interface:** Web Page (/admin/staff) — Staff Management Screen (StaffFormModal edit dialog)
- **Data Processing Overview:**
  - Receive staff modification payload from client request body and `id` parameter.
  - Validate input formatting and age limits (18 <= age < 65) if date of birth is updated.
  - Verify target staff existence in the database.
  - Check uniqueness of email, phone number, and staffCode excluding the current record (`id != current_id`).
  - Execute database transaction updating synchronized attributes across `accounts` and `staff` tables.
  - Return HTTP 200 OK response containing updated staff profile excluding password hashes.

---

## 3.54.2.2 Screen Layout

*Figure 54.2: Update Staff Modal Screen*

- **Header Panel:** Dialog title ("Cập nhật nhân viên"), staff full name display in emerald highlight, and close button (`X`).
- **Group 1: Thông tin nhân viên (Personal Information):**
  - **Họ và tên:** Ô nhập họ tên đầy đủ, đánh dấu hoa thị đỏ (`*`), placeholder: *"Lâm Quốc Việt"*.
  - **Mã nhân viên:** Ô nhập mã công vụ (font-mono), đánh dấu hoa thị đỏ (`*`), placeholder: *"VD: STF-2026-001"*.
  - **Email:** Ô nhập email đăng nhập, đánh dấu hoa thị đỏ (`*`), placeholder: *"viet.lam@gymcore.vn"*.
  - **Số điện thoại:** Ô nhập số điện thoại liên lạc, đánh dấu hoa thị đỏ (`*`), placeholder: *"0901 234 567"*.
  - **Giới tính:** Hộp chọn thả xuống (dropdown) gồm `Nam` (`MALE`) và `Nữ` (`FEMALE`), đánh dấu hoa thị đỏ (`*`).
  - **Ngày sinh (18 - 65 tuổi):** Ô chọn ngày tháng năm sinh (`input type="date"`), đánh dấu hoa thị đỏ (`*`).
  - **Quê quán:** Hộp chọn tìm kiếm tỉnh/thành phố (danh mục 34 tỉnh thành Việt Nam), đánh dấu hoa thị đỏ (`*`).
- **Group 2: Quyền truy cập & Tài khoản (Access & Account):**
  - **Trạng thái tài khoản:** Hộp chọn thả xuống (dropdown) gồm `Đang làm việc` (`ACTIVE`) và `Đã nghỉ` (`LOCKED`).
  - **Thẻ Quản lý mật khẩu đăng nhập:** Khung viền tối màu chứa icon chìa khóa `KeyRound`, tiêu đề "Quản lý mật khẩu đăng nhập", văn bản hướng dẫn bảo mật và nút bấm **"Cấp lại mật khẩu qua Email"** (icon `Mail`, căn giữa dọc) để cấp phát mật khẩu ngẫu nhiên mới qua hòm thư nhân viên.
- **Footer Actions:** Nút **"Huỷ"** (Cancel) và nút **"Lưu thay đổi"** (Submit) màu xanh ngọc lục bảo kèm hiệu ứng quay spinner khi đang xử lý.

---

## 3.54.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của nhân viên cần cập nhật (route param, UUID) |
| `fullName` | Họ và tên đầy đủ mới (request body, optional) |
| `email` | Địa chỉ email đăng nhập mới (request body, optional) |
| `phone` | Số điện thoại di động liên lạc mới (request body, optional) |
| `gender` | Giới tính mới: `MALE` hoặc `FEMALE` (request body, optional) |
| `dob` | Ngày tháng năm sinh mới (request body, optional) |
| `hometown` | Quê quán mới từ 34 tỉnh thành (request body, optional) |
| `staffCode` | Mã nhân viên công vụ mới (request body, optional) |
| `status` | Trạng thái tài khoản công tác: `ACTIVE` hoặc `LOCKED` (request body, optional) |

### Validation Rules

- `id`: Bắt buộc hợp lệ và phải tồn tại trong cơ sở dữ liệu. Lỗi: 404 Not Found — *"Không tìm thấy nhân viên với mã định danh \"{id}\".*".
- `fullName`: Nếu truyền, chỉ chứa chữ cái và một khoảng trắng giữa các từ, tối đa 100 ký tự. Lỗi: 400 Bad Request — *"Họ và tên chỉ được chứa chữ cái, mỗi từ chỉ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt."*.
- `email`: Nếu truyền, đúng định dạng RFC 5322, tối đa 100 ký tự. Lỗi: 400 Bad Request — *"Định dạng email không hợp lệ."*.
- `phone`: Nếu truyền, đúng cấu trúc 10 số di động Việt Nam. Lỗi: 400 Bad Request — *"Số điện thoại không đúng định dạng số di động Việt Nam (Ví dụ: 0901234567 hoặc +84901234567)."*.
- `gender`: Nếu truyền, phải là `MALE` hoặc `FEMALE`. Lỗi: 400 Bad Request — *"Giới tính phải là Nam (MALE) hoặc Nữ (FEMALE)."*.
- `dob`: Nếu truyền, ngày sinh hợp lệ và tuổi từ đủ 18 đến dưới 65. Lỗi: 400 Bad Request — *"Ngày sinh không hợp lệ."* hoặc *"Năm sinh của nhân viên phải từ năm {minBirthYear} đến năm {maxBirthYear} (từ 18 đến dưới 65 tuổi)."*.
- `email` uniqueness: Không được trùng với tài khoản khác (`accounts.id != id`). Lỗi: 409 Conflict — *"Địa chỉ email này đã được sử dụng bởi tài khoản khác trong hệ thống."*.
- `phone` uniqueness: Không được trùng với tài khoản khác (`accounts.id != id`). Lỗi: 409 Conflict — *"Số điện thoại này đã được sử dụng bởi tài khoản khác trong hệ thống."*.
- `staffCode` uniqueness: Không được trùng với nhân viên khác (`staff.id != id`). Lỗi: 409 Conflict — *"Mã nhân viên \"{staffCode}\" đã tồn tại trong hệ thống."*.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Cập nhật thông tin nhân viên thành công."* |
| `data.staff_id` | Khóa chính của nhân viên (UUID) |
| `data.staffCode` | Mã công vụ của nhân viên |
| `data.fullName` | Họ và tên nhân viên sau khi cập nhật |
| `data.email` | Địa chỉ email đăng nhập |
| `data.phone` | Số điện thoại liên lạc |
| `data.gender` | Giới tính nhân viên (`MALE` / `FEMALE`) |
| `data.dob` | Ngày tháng năm sinh (`YYYY-MM-DD`) |
| `data.hometown` | Quê quán |
| `data.status` | Trạng thái tài khoản (`ACTIVE` / `LOCKED`) |
| `data.createdAt` | Thời điểm tạo tài khoản ban đầu |
