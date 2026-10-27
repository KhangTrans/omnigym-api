# 3.59.2 Function: Update Manager

## 3.59.2.1 Function Description

- **Primary Actor:** Admin (SystemAdmin)
- **Interface:** Web Management Interface (`/admin/managers` -> Modal Cập nhật tài khoản quản lý)
- **Data Processing Overview:**
  - Tiếp nhận và giải mã JWT Bearer Token trong header `Authorization` thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` và `@Roles(Role.SYSTEM_ADMIN, 'ADMIN')`: Kiểm tra vai trò của người thực hiện (`BR-081`, `BR-082`). Mọi vai trò khác bị từ chối với mã lỗi `403 Forbidden` (`EX-01`).
  - Kiểm tra tính hợp lệ của tham số đường dẫn `id` (UUID format) thông qua `ParseUUIDPipe`.
  - Xác thực đối tượng Quản lý mục tiêu tồn tại trong cơ sở dữ liệu (`Manager.mgr_id = id`). Nếu không tìm thấy, trả về `404 Not Found` (`EX-01`).
  - Tiếp nhận và kiểm tra tính hợp lệ của dữ liệu đầu vào qua `ValidationPipe` theo `UpdateManagerDto`:
    - `fullName`: Chuỗi ký tự tối đa 100 ký tự.
    - `managerCode`: Chuỗi ký tự tối đa 50 ký tự, định dạng alphanumeric kèm dấu `-` hoặc `_`.
    - `email`: Định dạng email hợp lệ, tối đa 100 ký tự.
    - `phone`: Định dạng số di động Việt Nam (10 số, bắt đầu bằng 03, 05, 07, 08, 09 hoặc +84).
    - `gender`: Giới tính (`MALE`, `FEMALE`).
    - `dob`: Ngày tháng năm sinh định dạng ngày hợp lệ (`YYYY-MM-DD`).
    - `hometown`: Quê quán trong danh mục 34 tỉnh thành Việt Nam.
    - `status`: Trạng thái tài khoản (`ACTIVE`, `LOCKED`).
  - Kiểm tra tính duy nhất của dữ liệu (trừ chính tài khoản đang sửa) (`BR-002`, `EX-03`):
    - Kiểm tra `email` không trùng với bất kỳ tài khoản nào khác trong bảng `Account`.
    - Kiểm tra `phone` không trùng với bất kỳ tài khoản nào khác trong bảng `Account`.
    - Kiểm tra `managerCode` không trùng với bất kỳ bản ghi nào khác trong bảng `Manager`.
  - Nếu có yêu cầu đặt lại mật khẩu trực tiếp, hệ thống băm mật khẩu mới bằng `bcrypt` (10 salt rounds).
  - **Thực thi Transaction cập nhật đồng bộ 2 bảng theo quan hệ kế thừa 1-1 ISA (`BR-STF-03`):**
    - Cập nhật bảng `Account`: `email`, `phone`, `passwordHash` (nếu có), `status`.
    - Cập nhật bảng `Manager`: `fullName`, `managerCode`, `gender`, `dob`, `hometown`.
  - Cung cấp tính năng bổ trợ **Cấp lại mật khẩu ngẫu nhiên qua Email** (`POST /api/managers/:id/reset-password`):
    - Tự động sinh mật khẩu ngẫu nhiên bảo mật cao (>= 10 ký tự, đủ hoa, thường, số, ký tự đặc biệt).
    - Băm mật khẩu lưu vào cơ sở dữ liệu và gửi thông tin trực tiếp tới email quản lý qua `MailService`.
  - Che giấu trường nhạy cảm `passwordHash` khỏi đối tượng phản hồi (`BR-083`).
  - Trả về mã phản hồi `200 OK` kèm thông báo thành công và hồ sơ quản lý đã cập nhật.

---

## 3.59.2.2 Screen Layout

*Figure 59.2: Màn hình Cập nhật tài khoản quản lý (Update Manager Modal)*

Giao diện cửa sổ nổi (Modal Popup) căn giữa màn hình với nền mờ tối (`backdrop-blur`), tông màu Dark Theme đồng nhất toàn hệ thống (`#0b1329` card, `#0f172a` input box, `#1e293b` borders):

- **Tiêu đề Modal (Modal Header):**
  - **Tiêu đề chính:** *"Cập nhật quản lý"*.
  - **Tên quản lý phụ trợ:** Hiển thị họ tên của quản lý đang cập nhật với màu ngọc lục bảo (`text-emerald-400 font-medium`).
  - **Nút Đóng (Close Button):** Biểu tượng chữ `X` ở góc trên bên phải để hủy bỏ thao tác và đóng modal.

- **Khu vực 1: Thông tin quản lý (Personal & Contact Information):**
  - **Họ và tên:** Ô nhập văn bản họ và tên đầy đủ, đánh dấu hoa thị đỏ (`*`).
  - **Mã quản lý:** Ô nhập mã công vụ định dạng `MGR-YYYY-XXX`, đánh dấu hoa thị đỏ (`*`).
  - **Email:** Ô nhập email công vụ, đánh dấu hoa thị đỏ (`*`).
  - **Số điện thoại:** Ô nhập số điện thoại liên lạc của quản lý, placeholder: *"0901 234 567"*.
  - **Giới tính:** Hộp chọn thả xuống (Dropdown Select) gồm `Nam` (`MALE`) và `Nữ` (`FEMALE`), đánh dấu hoa thị đỏ (`*`).
  - **Ngày sinh:** Ô chọn ngày tháng năm sinh (`input type="date"`), đánh dấu hoa thị đỏ (`*`).
  - **Quê quán:** Hộp chọn thả xuống (Dropdown Select) danh mục 34 tỉnh, thành phố chuẩn hóa, đánh dấu hoa thị đỏ (`*`).

- **Khu vực 2: Quyền truy cập & Tài khoản (Access & Account Management):**
  - **Trạng thái tài khoản:** Hộp chọn thả xuống (Dropdown Select) gồm:
    - `Đang làm việc` (`ACTIVE`)
    - `Đã nghỉ` / Tạm khóa (`LOCKED`)
  - **Thẻ Quản lý mật khẩu đăng nhập (Password Management Card):**
    - Biểu tượng chìa khóa (`KeyRound`) màu xanh da trời.
    - Tiêu đề: *"Quản lý mật khẩu đăng nhập"*.
    - Nội dung hướng dẫn: *"Để đảm bảo bảo mật và tránh lộ thông tin, mật khẩu không hiển thị trên màn hình. Bạn có thể cấp lại mật khẩu ngẫu nhiên mới và gửi trực tiếp tới email của quản lý."*
    - **Nút "Cấp lại mật khẩu qua Email" (Reset Password Button):** Nền xanh da trời nhạt, viền sky-500, có icon lá thư và spinner loading khi đang gửi.

- **Cụm nút điều khiển hành động (Modal Actions Footer):**
  - **Nút "Huỷ" (Cancel Button):** Nền viền xám tối, bấm để đóng modal và hủy mọi thay đổi chưa lưu.
  - **Nút "Lưu thay đổi" (Submit Button):** Nút màu xanh ngọc lục bảo nổi bật (`bg-emerald-500 hover:bg-emerald-600`), chữ đậm màu tối (`text-zinc-950 font-bold`), hiển thị trạng thái xoay loading khi đang lưu.

---

## 3.59.2.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Bắt buộc, định dạng UUID trên URL path | Khóa chính của quản lý mục tiêu (`mgr_id`) |
| `fullName` | String | Không bắt buộc, tối đa 100 ký tự | Họ và tên đầy đủ của Quản lý |
| `managerCode` | String | Không bắt buộc, tối đa 50 ký tự | Mã công vụ định danh của Quản lý |
| `email` | String | Không bắt buộc, định dạng email, tối đa 100 ký tự | Địa chỉ email công vụ dùng làm tài khoản đăng nhập |
| `phone` | String | Không bắt buộc, định dạng di động VN | Số điện thoại liên lạc của Quản lý |
| `gender` | Enum | Không bắt buộc, Enum: `MALE`, `FEMALE` | Giới tính của Quản lý (Nam/Nữ) |
| `dob` | Date / String | Không bắt buộc, định dạng ngày `YYYY-MM-DD` | Ngày tháng năm sinh của Quản lý |
| `hometown` | String | Không bắt buộc, chọn từ 34 tỉnh thành | Quê quán / nguyên quán của Quản lý |
| `status` | Enum | Không bắt buộc, Enum: `ACTIVE`, `LOCKED` | Trạng thái hoạt động của tài khoản |
| `password` | String | Không bắt buộc, tối thiểu 8 ký tự | Mật khẩu mới nếu muốn đặt lại trực tiếp |

---

### Validation Rules

- **Quy tắc kiểm tra Họ và tên:** Chỉ được chứa chữ cái tiếng Việt hoặc quốc tế, mỗi từ cách nhau đúng 1 khoảng trắng, tuyệt đối không chứa số hoặc ký tự đặc biệt (Regex: `/^[\p{L}]+( [\p{L}]+)*$/u`).
- **Quy tắc phân quyền cập nhật (BR-081, BR-082):** Chỉ duy nhất tài khoản mang vai trò `SYSTEM_ADMIN` hoặc `ADMIN` mới có quyền chỉnh sửa hồ sơ Quản lý. Mọi vai trò khác bị từ chối với mã lỗi `403 Forbidden` (`EX-01`).
- **Quy tắc kiểm tra tồn tại (EX-01):** Nếu `id` không khớp với bất kỳ tài khoản Quản lý nào trong hệ thống, trả về mã lỗi `404 Not Found`.
- **Quy tắc tính duy nhất (BR-002, EX-03):** Nếu thay đổi Email, Số điện thoại hoặc Mã quản lý, hệ thống kiểm tra đối chiếu đảm bảo các giá trị mới không bị trùng lặp với bất kỳ người dùng hoặc quản lý nào khác trong hệ thống.
- **Quy tắc bảo mật thông tin (BR-083, BR-STF-04):** Mật khẩu băm `passwordHash` không bao giờ được trả về phía Client.
- **Quy tắc mô hình Single Gym:** Quản lý chỉ phụ trách cơ sở phòng gym độc lập duy nhất.

---

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Integer | Mã trạng thái HTTP phản hồi (chuẩn `200 OK`) |
| `message` | String | Thông báo kết quả cập nhật (ví dụ: *"Cập nhật thông tin quản lý thành công."*) |
| `data.mgr_id` | UUID | Khóa chính của quản lý trong bảng `Manager` |
| `data.managerCode` | String | Mã công vụ định danh của Quản lý |
| `data.fullName` | String | Họ và tên đầy đủ của quản lý |
| `data.email` | String | Địa chỉ email công vụ của quản lý |
| `data.phone` | String / Null | Số điện thoại liên lạc của quản lý |
| `data.gender` | Enum / Null | Giới tính của quản lý (`MALE`, `FEMALE`) |
| `data.dob` | Date / String / Null | Ngày tháng năm sinh của quản lý |
| `data.hometown` | String / Null | Quê quán của quản lý |
| `data.avatarUrl` | String / Null | Ảnh đại diện của quản lý |
| `data.scope` | String | Phạm vi phụ trách ("Vận hành chung, nhân sự và tài chính") |
| `data.status` | Enum | Trạng thái hoạt động tài khoản (`ACTIVE`, `LOCKED`) |
| `data.createdAt` | Date | Thời gian tạo tài khoản |

---

## Business Rules

**Applicable Business Rules:** BR-002, BR-075, BR-077, BR-080, BR-082, BR-083

- **BR-002 (Authentication):** Email và số điện thoại phải là duy nhất trên toàn bộ cơ sở dữ liệu người dùng, không được phép trùng lặp giữa các tài khoản.

- **BR-075 (Staff, Manager send password):** Khi đăng kí tài khoản hoặc cập nhật mật khẩu tài khoản Staff và Managerr thì mật khẩu sẻ được random và gửi về mail của tài khoản đó

- **BR-077 (Staff, Manager input validation):** khi tạo tài khoản và update thông tin của Staff và Manager thì mọi thông tin đều không được bỏ trống và phải đúng với qui định của phòng gym

- **BR-080 (Manager Assignment):** Admin phân quyền cho Quản lý phòng gym; mỗi người dùng chỉ được truy cập và thực hiện các chức năng phù hợp với quyền hạn được cấp.

- **BR-082 (User Administration):** Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym.

- **BR-083 (Data Privacy (GDPR)):** Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa.
