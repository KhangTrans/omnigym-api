# 3.59.1 Function: Create Manager

## 3.59.1.1 Function Description

- **Primary Actor:** Admin (SystemAdmin)
- **Interface:** Web Management Interface (`/admin/managers` -> Modal Tạo tài khoản quản lý)
- **Data Processing Overview:**
  - Tiếp nhận và giải mã Access Token (JWT Bearer Token) trong `Authorization` header của yêu cầu từ người dùng thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` và `@Roles(Role.SYSTEM_ADMIN, 'ADMIN')`: Kiểm tra vai trò của người thực hiện (`BR-081`, `BR-082`: Chỉ Quản trị viên hệ thống có thẩm quyền khởi tạo tài khoản cấp quản lý). Mọi vai trò khác bị từ chối với mã lỗi `403 Forbidden` (`EX-01`).
  - Tiếp nhận và xác thực dữ liệu đầu vào qua `ValidationPipe` theo `CreateManagerDto`:
    - `fullName`: Chuỗi ký tự họ và tên không rỗng, tối đa 100 ký tự.
    - `email`: Định dạng email hợp lệ, tối đa 100 ký tự.
    - `phone`: Số điện thoại di động Việt Nam hợp lệ (không bắt buộc).
    - `gender`: Giới tính (`MALE` hoặc `FEMALE`, không bắt buộc).
    - `dob`: Ngày tháng năm sinh định dạng ngày hợp lệ (không bắt buộc).
    - `hometown`: Quê quán của Quản lý, tối đa 255 ký tự (không bắt buộc).
  - Kiểm tra tính duy nhất của dữ liệu trên toàn bộ hệ thống (`BR-002`, `EX-03`):
    - Kiểm tra `email` không được trùng với bất kỳ tài khoản nào trong bảng `Account`.
    - Kiểm tra `phone` không được trùng với bất kỳ tài khoản nào trong bảng `Account` nếu được cung cấp.
  - Tự động sinh mã định danh quản lý (`managerCode`) theo định dạng chuẩn hóa `MGR-YYYY-XXX` (đảm bảo không trùng lặp).
  - **Sinh mật khẩu ngẫu nhiên an toàn trên máy chủ (Server-Side Password Generation):**
    - Hệ thống tự động sinh chuỗi mật khẩu ngẫu nhiên có độ dài tối thiểu 10 ký tự, kết hợp đầy đủ chữ hoa, chữ thường, chữ số và ký tự đặc biệt theo chuẩn an toàn (`BR-003`, `BR-STF-10`).
    - Tuyệt đối không cho phép Admin tự nhập mật khẩu trên giao diện để tránh rủi ro lộ lọt hoặc thiên vị thông tin xác thực.
    - Mã hóa mật khẩu ngẫu nhiên bằng thuật toán `bcrypt` với `saltRounds = 10`.
  - **Thực thi Transaction đồng bộ cơ sở dữ liệu theo quan hệ kế thừa ISA (`BR-STF-03`):**
    - Khởi tạo bản ghi trong bảng `Account` (`acc_id`, `email`, `phone`, `password_hash`, `status = ACTIVE`).
    - Khởi tạo bản ghi tương ứng trong bảng `Manager` (`mgr_id = acc_id`, `fullName`, `managerCode`, `gender`, `dob`, `hometown`).
  - **Gửi thông tin đăng nhập tự động qua Email (`MailService`):**
    - Gửi email giao dịch qua Nodemailer chứa tài khoản đăng nhập, mã công vụ và mật khẩu tạm thời được cấp phát tới địa chỉ email của quản lý mới.
  - Kiểm soát an toàn và che giấu dữ liệu nhạy cảm (`BR-083`, `BR-STF-04`): TUYỆT ĐỐI KHÔNG xuất trường `passwordHash` trong đối tượng phản hồi.
  - Trả về mã phản hồi `201 Created` kèm thông báo thành công và dữ liệu hồ sơ quản lý vừa tạo.

---

## 3.59.1.2 Screen Layout

*Figure 59.1: Màn hình Tạo tài khoản quản lý (Create Manager Modal)*

Giao diện cửa sổ nổi (Modal Popup) căn giữa màn hình với nền mờ tối (`backdrop-blur`), đóng khung trong card tối màu đồng nhất với hệ thống quản trị OmniGym (`#0b1329` card, `#0f172a` field boxes, `#1e293b` borders):

- **Tiêu đề Modal (Modal Header):**
  - **Tiêu đề chính:** *"Tạo tài khoản quản lý"*.
  - **Nút Đóng (Close Button):** Biểu tượng chữ `X` ở góc trên bên phải để hủy bỏ thao tác và đóng modal.
  - **Nhãn phân mục phụ:** *"Thông tin tài khoản"*.

- **Khu vực các ô nhập liệu (Form Fields):**
  - **Họ và tên:** Ô nhập văn bản dạng đơn hàng (có viền sáng màu ngọc lục bảo khi active), đánh dấu hoa thị đỏ bắt buộc (`*`), placeholder: *"Nhập họ và tên..."*.
  - **Email:** Ô nhập email công vụ, đánh dấu hoa thị đỏ bắt buộc (`*`), placeholder: *"email@omnigym.com"*.
  - **Số điện thoại:** Ô nhập số điện thoại liên lạc của quản lý, placeholder: *"0901234567"*.
  - **Giới tính:** Hộp chọn thả xuống (Dropdown Select) gồm `Nam` (`MALE`) và `Nữ` (`FEMALE`).
  - **Ngày sinh:** Ô chọn ngày tháng năm sinh (`input type="date"`).
  - **Quê quán:** Hộp chọn thả xuống (Dropdown Select) danh mục 34 tỉnh, thành phố (Thành phố Hà Nội, Tỉnh Cao Bằng, Thành phố Hải Phòng, Thành phố Huế, Thành phố Đà Nẵng, Thành phố Hồ Chí Minh, Thành phố Cần Thơ...).
  - *(Lưu ý: Đã loại bỏ hoàn toàn trường "Phạm vi phụ trách" theo yêu cầu để tinh giản và đồng nhất với kiến trúc Single Gym Facility).*

- **Dòng thông báo nghiệp vụ dưới form (Bottom Security Note):**
  - Dòng chữ ghi chú xám nhạt: *"Mật khẩu tạm được gửi qua email. Tài khoản ở trạng thái “Chưa xác minh” cho tới khi quản lý kích hoạt."*

- **Cụm nút điều khiển hành động (Modal Actions Footer):**
  - **Nút "Huỷ" (Cancel Button):** Nền viền xám tối, chữ trắng xám, bấm để đóng modal và hủy thao tác.
  - **Nút "Tạo tài khoản" (Submit Button):** Nút màu xanh ngọc lục bảo nổi bật (`bg-emerald-500 hover:bg-emerald-600`), chữ đậm màu tối (`text-zinc-950 font-bold`), hiển thị trạng thái xoay loading khi đang xử lý.

---

## 3.59.1.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `fullName` | String | Bắt buộc, tối đa 100 ký tự | Họ và tên đầy đủ của Quản lý mới |
| `email` | String | Bắt buộc, định dạng email, tối đa 100 ký tự | Địa chỉ email công vụ dùng làm tài khoản đăng nhập |
| `phone` | String | Bắt buộc, định dạng di động VN (10 số, đầu 03/05/07/08/09) | Số điện thoại liên lạc của Quản lý |
| `gender` | Enum | Bắt buộc, Enum: `MALE`, `FEMALE` | Giới tính của Quản lý (Nam/Nữ) |
| `dob` | Date / String | Bắt buộc, định dạng ngày `YYYY-MM-DD` | Ngày tháng năm sinh của Quản lý |
| `hometown` | String | Bắt buộc, chọn từ 34 tỉnh thành | Quê quán / nguyên quán của Quản lý |

---

### Validation Rules

- **Quy tắc kiểm tra Họ và tên:** Chỉ được chứa chữ cái tiếng Việt hoặc quốc tế, mỗi từ cách nhau đúng 1 khoảng trắng, tuyệt đối không chứa số hoặc ký tự đặc biệt (Regex: `/^[\p{L}]+( [\p{L}]+)*$/u`).
- **Quy tắc phân quyền khởi tạo (BR-081, BR-082):** Chỉ duy nhất tài khoản mang vai trò `SYSTEM_ADMIN` hoặc `ADMIN` mới có quyền khởi tạo tài khoản Quản lý. Mọi vai trò khác bị từ chối với mã lỗi `403 Forbidden` (`EX-01`).
- **Quy tắc tính duy nhất (BR-002, EX-03):** Email và Số điện thoại phải là duy nhất trên toàn bộ cơ sở dữ liệu người dùng, không được phép trùng lặp giữa các tài khoản.
- **Quy tắc tự động sinh mật khẩu máy chủ (Server-Side Password Generation):** Mật khẩu được sinh ngẫu nhiên trên backend với độ dài >= 10 ký tự, có đủ chữ hoa, chữ thường, số và ký tự đặc biệt (`BR-003`). Admin không nhập mật khẩu trên form để triệt tiêu nguy cơ lộ mật khẩu.
- **Quy tắc bảo mật thông tin (BR-083, BR-STF-04):** Trường mật khẩu băm `passwordHash` bắt buộc phải được loại bỏ khỏi đối tượng trả về trước khi phản hồi về Client.
- **Quy tắc mô hình Single Gym:** Quản lý được phân quyền điều hành chung cho cơ sở độc lập duy nhất của OmniGym.

---

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Integer | Mã trạng thái HTTP phản hồi (chuẩn `201 Created`) |
| `message` | String | Thông báo kết quả khởi tạo (ví dụ: *"Tạo tài khoản quản lý thành công. Mật khẩu tạm đã được gửi đến email."*) |
| `data.mgr_id` | UUID | Khóa chính của quản lý trong bảng `Manager` (đồng thời là `Account.acc_id`) |
| `data.managerCode` | String | Mã định danh công vụ tự động sinh (ví dụ: `MGR-2026-001`) |
| `data.fullName` | String | Họ và tên đầy đủ của quản lý |
| `data.email` | String | Địa chỉ email công vụ của quản lý |
| `data.phone` | String / Null | Số điện thoại liên lạc của quản lý |
| `data.gender` | Enum / Null | Giới tính của quản lý (`MALE`, `FEMALE`) |
| `data.dob` | Date / Null | Ngày tháng năm sinh của quản lý |
| `data.hometown` | String / Null | Quê quán của quản lý |
| `data.avatarUrl` | String / Null | Đường dẫn hình ảnh đại diện mặc định |
| `data.scope` | String | Phạm vi phụ trách công việc |
| `data.status` | Enum | Trạng thái tài khoản (`ACTIVE`) |
| `data.createdAt` | ISO DateTime | Ngày giờ khởi tạo tài khoản |

---

## Business Rules

**Applicable Business Rules:** BR-002, BR-075, BR-077, BR-080, BR-082, BR-083

- **BR-002 (Authentication):** Email và số điện thoại phải là duy nhất trên toàn bộ cơ sở dữ liệu người dùng, không được phép trùng lặp giữa các tài khoản.

- **BR-075 (Staff, Manager send password):** Khi đăng kí tài khoản hoặc cập nhật mật khẩu tài khoản Staff và Managerr thì mật khẩu sẻ được random và gửi về mail của tài khoản đó

- **BR-077 (Staff, Manager input validation):** khi tạo tài khoản và update thông tin của Staff và Manager thì mọi thông tin đều không được bỏ trống và phải đúng với qui định của phòng gym

- **BR-080 (Manager Assignment):** Admin phân quyền cho Quản lý phòng gym; mỗi người dùng chỉ được truy cập và thực hiện các chức năng phù hợp với quyền hạn được cấp.

- **BR-082 (User Administration):** Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym.

- **BR-083 (Data Privacy (GDPR)):** Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa.
