# 3.54.2 Function: Update Staff

## 3.54.2.1 Function Description

- **Primary Actor:** Manager, Admin (SystemAdmin)
- **Interface:** 
  - Giao diện Quản trị OmniGym Management (`/admin/staff`): Nút biểu tượng chỉnh sửa (`Edit`) tại mỗi dòng bản ghi trong danh sách nhân viên (Bảng hoặc Thẻ) kích hoạt cửa sổ pop-up biểu mẫu cập nhật thông tin (`StaffFormModal`) cho phép Quản lý (Manager) hoặc Quản trị viên (Admin) hiệu chỉnh hồ sơ cá nhân, thông tin liên lạc, mã công vụ hoặc trạng thái hoạt động của nhân sự quầy.
- **Data Processing Overview:**
  - Tiếp nhận và giải mã Access Token (JWT Bearer Token) trong `Authorization` header của yêu cầu từ người dùng thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` và `@Roles(Role.MANAGER, Role.SYSTEM_ADMIN)`: Kiểm tra vai trò của người yêu cầu (`BR-074`: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống; `BR-STF-01`). Nếu người dùng có vai trò khác, từ chối yêu cầu và trả về lỗi `403 Forbidden` (`EX-01`).
  - Kiểm tra sự tồn tại của nhân sự (`BR-STF-11`, `EX-01`): Tìm kiếm nhân viên theo mã định danh `id` (UUID) trong bảng `staff`. Nếu không tồn tại, trả về lỗi `404 Not Found`.
  - Tiếp nhận dữ liệu từ Body yêu cầu thông qua `ValidationPipe` (`BR-STF-02`, `BR-STF-09`):
    - `fullName`: Chuỗi ký tự họ và tên đầy đủ mới (tùy chọn, tối đa 100 ký tự).
    - `email`: Địa chỉ email đăng nhập mới (tùy chọn, tối đa 100 ký tự).
    - `phone`: Số điện thoại liên lạc mới (tùy chọn, tối đa 20 ký tự, định dạng SĐT Việt Nam).
    - `gender`: Giới tính nhân viên (`MALE` hoặc `FEMALE`, tùy chọn).
    - `dob`: Ngày tháng năm sinh (tùy chọn, yêu cầu từ đủ 18 tuổi trở lên và dưới 65 tuổi).
    - `hometown`: Quê quán (chọn từ danh sách 34 tỉnh thành, tùy chọn, tối đa 255 ký tự).
    - `staffCode`: Mã nhân viên công vụ mới (tùy chọn, tối đa 50 ký tự).
    - `password`: Mật khẩu đặt lại (tùy chọn, tối thiểu 8 ký tự nếu được cung cấp).
    - `status`: Trạng thái tài khoản công tác (`ACTIVE` hoặc `LOCKED`).
  - Kiểm tra độ tuổi nếu có cập nhật ngày sinh (`BR-STF-09`): Ngày sinh phải hợp lệ và nhân viên phải từ đủ 18 tuổi trở lên và dưới 65 tuổi.
  - Kiểm tra tính duy nhất loại trừ chính bản thân (`BR-081`, `BR-STF-08`, `BR-STF-09`, `EX-03`):
    - Nếu `email` thay đổi: Kiểm tra trong bảng `accounts`. Nếu đã được dùng bởi tài khoản khác (`id != current_id`), ném ngoại lệ `409 Conflict`.
    - Nếu `phone` thay đổi: Kiểm tra trong bảng `accounts`. Nếu đã được dùng bởi tài khoản khác (`id != current_id`), ném ngoại lệ `409 Conflict`.
    - Nếu `staffCode` thay đổi: Kiểm tra trong bảng `staff`. Nếu đã được dùng bởi nhân viên khác (`id != current_id`), ném ngoại lệ `409 Conflict`.
  - Băm mật khẩu bảo mật nếu có yêu cầu đặt lại mật khẩu mới (`BR-STF-10`): Sử dụng thuật toán `bcrypt` với 10 vòng sinh muối. Nếu trường này rỗng, bảo lưu mật khẩu hiện tại.
  - Thực thi giao dịch cập nhật cơ sở dữ liệu nguyên tử (`prisma.$transaction`) theo quan hệ kế thừa ISA (`BR-STF-03`):
    1. Cập nhật bản ghi thực thể cha trong bảng `accounts` (`email`, `phone`, `passwordHash`, `status`).
    2. Cập nhật bản ghi thực thể con trong bảng `staff` (`fullName`, `staffCode`, `gender`, `dob`, `hometown`).
  - Che giấu dữ liệu nhạy cảm (`BR-STF-04`): Tuyệt đối không xuất trường `passwordHash` trong đối tượng phản hồi.
  - Trả về mã trạng thái HTTP `200 OK` kèm thông tin tài khoản nhân viên đã được cập nhật thành công (`UpdateStaffResponseDto`).
  - Ghi nhận nhật ký kiểm toán hệ thống (`BR-072`, `BR-STF-12`) lưu vết `actorId`, trường thông tin cập nhật, thời gian thực hiện và IP kết nối.

---

## 3.54.2.2 Screen Layout

*Figure 54.2: Cửa sổ Cập Nhật Nhân Viên (Staff Edit Modal)*

Cửa sổ pop-up biểu mẫu cập nhật thông tin nhân viên được thiết kế theo cấu trúc phẳng và tông màu tối đặc trưng của `pixel-perfect-replica` (nền tối `#0b1329`, viền `#1e293b`, input `#0f172a`, điểm nhấn ngọc lục bảo `emerald-500`). Các trường không thuộc phạm vi cơ sở dữ liệu hệ thống đơn phòng gym (Khu vực làm việc, Loại hợp đồng, Ghi chú, Ca làm việc, Lương) đã được loại bỏ hoàn toàn, chỉ giữ lại các trường nghiệp vụ thực tế:

- **Tiêu đề cửa sổ (Modal Header):**
  - Tiêu đề chính: *"Cập nhật nhân viên"*.
  - Tiêu đề phụ (màu xanh ngọc lục bảo): Hiển thị tên nhân viên hiện tại (ví dụ: *"Lâm Quốc Việt"*).
  - Nút đóng nhanh (`X`) ở góc phải trên cùng.

- **Phần "Thông tin nhân viên":**
  - **Họ và tên (fullName):** Hiển thị họ và tên hiện tại của nhân viên, cho phép hiệu chỉnh đúng quy chuẩn không chứa số hay ký tự đặc biệt.
  - **Mã nhân viên (staffCode):** Hiển thị mã hiện tại của nhân viên trong ô nhập liệu (font-mono). Cho phép cập nhật nếu cần điều chỉnh mã công vụ.
  - **Email (Account.email):** Hiển thị địa chỉ email đăng nhập hiện tại, cho phép thay đổi email với điều kiện chưa từng có ai sử dụng trong hệ thống.
  - **Số điện thoại (Account.phone):** Hiển thị số điện thoại di động hiện tại, hỗ trợ định dạng số di động Việt Nam (ví dụ: `0901 234 567`).
  - **Giới tính (Staff.gender):** Hộp chọn dropdown gồm `Nam` (`MALE`) và `Nữ` (`FEMALE`).
  - **Ngày sinh (Staff.dob):** Ô chọn ngày tháng năm sinh (`input type="date"`), yêu cầu nhân viên từ đủ 18 tuổi đến dưới 65 tuổi.
  - **Quê quán (Staff.hometown):** Hộp chọn dropdown tùy chỉnh tích hợp ô tìm kiếm (`ProvinceSelect`) với danh mục 34 tỉnh, thành phố toàn quốc.

- **Phần "Quyền truy cập & Tài khoản":**
  - **Trạng thái tài khoản (Account.status):** Hộp chọn dropdown gồm 2 trạng thái: `Đang làm việc` (`ACTIVE`) và `Đã nghỉ` (`LOCKED`).
  - **Quản lý mật khẩu đăng nhập:** Để đảm bảo tính riêng tư và bảo mật (không để lộ mật khẩu trên màn hình), hệ thống không hiển thị ô nhập mật khẩu. Thay vào đó cung cấp nút **"Cấp lại mật khẩu qua Email"** (`Mail`, `KeyRound`): khi Quản trị viên bấm vào, hệ thống tự động sinh ngẫu nhiên một mật khẩu mới an toàn, băm lưu vào cơ sở dữ liệu và gửi thông tin trực tiếp về hòm thư của nhân viên.

- **Các nút thao tác dưới chân modal (Footer Actions):**
  - **Nút "Huỷ" (Cancel Button):** Đóng cửa sổ modal và hoàn tác các trường vừa chỉnh sửa.
  - **Nút "Lưu thay đổi" (Submit Button):** Nút bấm chính màu xanh ngọc lục bảo (`bg-emerald-500`). Hiển thị spinner xoay tròn (`Loader2: Đang xử lý...`) và vô hiệu hóa nút trong lúc gửi yêu cầu đến server để chống gửi đúp.

---

## 3.54.2.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` (Param) | String (UUID) | Mandatory, Existing Staff ID | Khóa chính của nhân viên cần cập nhật (`staff.id` / `accounts.id`) |
| `fullName` | String | Optional, Regex chuẩn tên người, Max 100 ký tự | Họ và tên đầy đủ (chỉ chữ cái, mỗi từ cách nhau đúng 1 khoảng trắng, không số, không ký tự đặc biệt) |
| `email` | String | Optional, Email format, Unique excluding self | Địa chỉ email đăng nhập duy nhất trong hệ thống |
| `phone` | String | Optional, Max 20 ký tự, Unique excluding self | Số điện thoại liên lạc của nhân viên (chuẩn số di động Việt Nam) |
| `gender` | String (Enum) | Optional, Enum: `MALE`, `FEMALE` | Giới tính của nhân viên |
| `dob` | String (Date) | Optional, Định dạng ngày YYYY-MM-DD, 18 <= Tuổi < 65 | Ngày tháng năm sinh của nhân viên |
| `hometown` | String | Optional, Max 255 ký tự | Quê quán của nhân viên (34 tỉnh thành) |
| `staffCode` | String | Optional, Max 50 ký tự, Unique excluding self | Mã công vụ của nhân viên |
| `password` | String | Optional, Min 8 ký tự | Mật khẩu mới nếu muốn đặt lại (để trống nếu giữ nguyên) |
| `status` | String (Enum) | Optional, Enum: `ACTIVE`, `LOCKED` | Trạng thái hoạt động của tài khoản |

---

### Validation Rules

- **Quy tắc phân quyền quản trị (BR-074, BR-STF-01):** Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống. Người gửi yêu cầu bắt buộc phải có Bearer Token hợp lệ với vai trò `MANAGER` hoặc `SYSTEM_ADMIN`.
- **Quy tắc kiểm tra sự tồn tại (BR-STF-11, EX-01):** Bản ghi nhân viên với mã định danh `id` bắt buộc phải tồn tại trong cơ sở dữ liệu. Nếu không tìm thấy, trả về lỗi `404 Not Found`.
- **Quy tắc kiểm tra định dạng dữ liệu đầu vào (ValidationPipe, EX-02):**
  - `fullName`: Nếu cung cấp, chỉ được phép chứa các chữ cái (hỗ trợ đầy đủ tiếng Việt có dấu và chữ cái quốc tế), giữa các từ chỉ được cách nhau bằng **đúng 1 khoảng trắng đơn**, tuyệt đối không chứa chữ số hoặc ký tự đặc biệt (`@Matches(/^[\p{L}]+( [\p{L}]+)*$/u)`), tối đa 100 ký tự.
  - `email`: Nếu cung cấp, đúng định dạng RFC 5322 (`@IsEmail()`), tối đa 100 ký tự.
  - `phone`: Nếu cung cấp, phải tuân thủ định dạng số di động Việt Nam hợp lệ: 10 chữ số bắt đầu bằng `03`, `05`, `07`, `08`, `09` hoặc tiền tố quốc tế `+84` (`@Matches(/^(0|\+84)[35789][0-9]{8}$/)`).
  - `gender`: Nếu cung cấp, phải thuộc giá trị `MALE` hoặc `FEMALE`.
  - `dob`: Nếu cung cấp, ngày sinh phải hợp lệ và nhân viên phải **từ đủ 18 tuổi trở lên và dưới 65 tuổi**.
  - `hometown`: Nếu cung cấp, chuỗi văn bản thuộc danh mục 34 tỉnh thành, tối đa 255 ký tự.
  - `staffCode`: Nếu cung cấp, chỉ được chứa các ký tự chữ cái, số, gạch nối hoặc gạch dưới (`@Matches(/^[A-Za-z0-9_-]+$/)`), tối đa 50 ký tự.
  - `password`: Nếu cung cấp, độ dài tối thiểu 8 ký tự (`@MinLength(8)`, `EX-04`). Bỏ trống thì bỏ qua không cập nhật.
  - `status`: Nếu cung cấp, phải thuộc tập giá trị enum `['ACTIVE', 'LOCKED']`.
- **Quy tắc tính duy nhất loại trừ bản ghi hiện tại (BR-081, BR-089, EX-03):** 
  - `email` không được trùng với tài khoản khác trong bảng `accounts` (`accounts.id != id`). Nếu trùng, trả về lỗi `409 Conflict`.
  - `phone` (nếu có nhập) không được trùng với tài khoản khác trong bảng `accounts` (`accounts.id != id`). Nếu trùng, trả về lỗi `409 Conflict`.
  - `staffCode` không được trùng với nhân viên khác trong bảng `staff` (`staff.id != id`). Nếu trùng, trả về lỗi `409 Conflict`.
- **Quy tắc bảo mật thông tin (BR-STF-04, BR-STF-10):** Khi cập nhật mật khẩu mới, mật khẩu bắt buộc phải được băm an toàn bằng thuật toán `bcrypt` với 10 salt rounds; tuyệt đối không trả về mật khẩu băm trong dữ liệu phản hồi.
- **Quy tắc toàn vẹn kế thừa ISA (BR-STF-03):** Bản ghi `Account` và `Staff` được cập nhật đồng thời trong cùng một Transaction nguyên tử (`prisma.$transaction`).

---

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Integer | Mã trạng thái HTTP phản hồi (chuẩn `200 OK`) |
| `message` | String | Thông báo kết quả: *"Cập nhật thông tin nhân viên thành công."* |
| `data.staff_id` | UUID | Khóa chính của nhân viên (`staff.id` / `accounts.id`) |
| `data.staffCode` | String | Mã công vụ của nhân viên sau khi cập nhật |
| `data.fullName` | String | Họ và tên đầy đủ sau khi cập nhật |
| `data.email` | String | Địa chỉ email đăng nhập sau khi cập nhật |
| `data.phone` | String / Null | Số điện thoại liên lạc sau khi cập nhật |
| `data.gender` | String / Null | Giới tính của nhân viên sau khi cập nhật |
| `data.dob` | String / Null | Ngày tháng năm sinh sau khi cập nhật |
| `data.hometown` | String / Null | Quê quán sau khi cập nhật |
| `data.avatarUrl` | String / Null | Đường dẫn ảnh đại diện của nhân sự |
| `data.status` | Enum | Trạng thái tài khoản công tác (`ACTIVE` hoặc `LOCKED`) |
| `data.createdAt` | ISO DateTime | Thời điểm tạo tài khoản ban đầu |
| `data.currentShift` | String | Thông tin ca làm việc tiêu chuẩn hiện tại |
| `data.checkInCount` | Integer | Tổng số lượt điểm danh hội viên do nhân viên này ghi nhận |

---

### Error Handling

| Error Code | Error Message / Scenario | Trigger Condition | Handled By |
| :--- | :--- | :--- | :--- |
| `400 Bad Request` | *"Họ và tên chỉ được chứa chữ cái, mỗi từ chỉ cách nhau đúng 1 khoảng trắng, không chứa số hoặc ký tự đặc biệt."* | Nhập chữ số, ký tự đặc biệt hoặc nhiều dấu cách liên tiếp trong `fullName` | `ValidationPipe` |
| `400 Bad Request` | *"Số điện thoại không đúng định dạng số di động Việt Nam..."* | Nhập sai cấu trúc 10 số di động Việt Nam | `ValidationPipe` |
| `400 Bad Request` | *"Định dạng email không hợp lệ."* | Nhập sai định dạng email | `ValidationPipe` |
| `400 Bad Request` | *"Mật khẩu khởi tạo phải có ít nhất 8 ký tự."* | Nhập mật khẩu mới ít hơn 8 ký tự | `ValidationPipe` |
| `401 Unauthorized` | *"Unauthorized"* | Thiếu JWT Access Token hoặc Token hết hạn / không hợp lệ | `JwtAuthGuard` |
| `403 Forbidden` | *"Forbidden resource"* | Người dùng mang vai trò không phải `MANAGER` hoặc `SYSTEM_ADMIN` | `RolesGuard` |
| `404 Not Found` | *"Không tìm thấy nhân viên với mã định danh '{id}'."* | Không tìm thấy bản ghi nhân viên theo `id` | `StaffService` |
| `409 Conflict` | *"Địa chỉ email này đã được sử dụng bởi tài khoản khác trong hệ thống."* | `email` mới bị trùng với một tài khoản khác | `StaffService` |
| `409 Conflict` | *"Số điện thoại này đã được sử dụng bởi tài khoản khác trong hệ thống."* | `phone` mới bị trùng với một tài khoản khác | `StaffService` |
| `409 Conflict` | *"Mã nhân viên '{staffCode}' đã tồn tại trong hệ thống."* | `staffCode` mới bị trùng với một nhân sự khác | `StaffService` |

---

## Business Rules

**Applicable Business Rules:** BR-002, BR-074, BR-075, BR-077, BR-080, BR-082, BR-083

- **BR-002 (Authentication):** Email và số điện thoại phải là duy nhất trên toàn bộ cơ sở dữ liệu người dùng, không được phép trùng lặp giữa các tài khoản.

- **BR-074 (Staff Management):** Quản lý phòng gym có quyền tạo và điều hành các tài khoản nhân viên lễ tân trực thuộc phòng gym phụ trách.

- **BR-075 (Staff, Manager send password):** Khi đăng kí tài khoản hoặc cập nhật mật khẩu tài khoản Staff và Managerr thì mật khẩu sẻ được random và gửi về mail của tài khoản đó

- **BR-077 (Staff, Manager input validation):** khi tạo tài khoản và update thông tin của Staff và Manager thì mọi thông tin đều không được bỏ trống và phải đúng với qui định của phòng gym

- **BR-080 (Manager Assignment):** Admin phân quyền cho Quản lý phòng gym; mỗi người dùng chỉ được truy cập và thực hiện các chức năng phù hợp với quyền hạn được cấp.

- **BR-082 (User Administration):** Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym.

- **BR-083 (Data Privacy (GDPR)):** Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa.
