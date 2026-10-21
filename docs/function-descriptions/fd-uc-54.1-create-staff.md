# 3.54.1 Function: Create Staff

## 3.54.1.1 Function Description

- **Primary Actor:** Manager, Admin (SystemAdmin)
- **Interface:** 
  - Giao diện Quản trị OmniGym Management (`/admin/staff`): Cửa sổ pop-up biểu mẫu tạo mới nhân viên lễ tân (`StaffFormModal`) cho phép Quản lý (Manager) hoặc Quản trị viên (Admin) nhập thông tin hồ sơ và khởi tạo tài khoản công tác cho nhân sự quầy sảnh.
- **Data Processing Overview:**
  - Tiếp nhận và giải mã Access Token (JWT Bearer Token) trong `Authorization` header của yêu cầu từ người dùng thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` và `@Roles(Role.MANAGER, Role.SYSTEM_ADMIN)`: Kiểm tra vai trò của người yêu cầu (`BR-074`: Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống; `BR-STF-01`). Nếu người dùng có vai trò khác, từ chối yêu cầu và trả về lỗi `403 Forbidden` (`EX-01`).
  - Tiếp nhận dữ liệu từ Body yêu cầu thông qua `ValidationPipe` (`BR-STF-02`, `BR-STF-09`):
    - `fullName`: Chuỗi ký tự họ và tên đầy đủ (bắt buộc, tối đa 100 ký tự).
    - `email`: Địa chỉ email đăng nhập hợp lệ (bắt buộc, tối đa 100 ký tự).
    - `phone`: Số điện thoại liên lạc (bắt buộc, tối đa 20 ký tự, định dạng SĐT Việt Nam).
    - `gender`: Giới tính nhân viên (`MALE` hoặc `FEMALE`, bắt buộc).
    - `dob`: Ngày tháng năm sinh (bắt buộc, từ đủ 18 tuổi trở lên và dưới 65 tuổi).
    - `hometown`: Quê quán (bắt buộc, chọn từ danh sách 34 tỉnh thành, tối đa 255 ký tự).
    - `staffCode`: Mã nhân viên công vụ (tùy chọn, tối đa 50 ký tự; nếu không truyền hệ thống tự sinh mã `STF-YYYY-XXX`).
    - `status`: Trạng thái tài khoản ban đầu (`ACTIVE` hoặc `LOCKED`, mặc định `ACTIVE`).
    *(Lưu ý: Tất cả các trường thông tin nhân viên khi tạo đều bắt buộc không được bỏ trống ngoại trừ staffCode được tự động sinh. Admin/Manager không nhập mật khẩu; hệ thống hoàn toàn tự động sinh mật khẩu ngẫu nhiên an toàn và gửi đến email của nhân viên).*
  - Kiểm tra tính duy nhất của dữ liệu tài khoản (`BR-081`, `BR-STF-08`, `EX-03`):
    - Kiểm tra địa chỉ `email` trong bảng `accounts`. Nếu đã tồn tại, ném ngoại lệ `409 Conflict`.
    - Nếu có cung cấp `phone`, kiểm tra trong bảng `accounts`. Nếu đã tồn tại, ném ngoại lệ `409 Conflict`.
    - Kiểm tra `staffCode` trong bảng `staff`. Nếu đã tồn tại, ném ngoại lệ `409 Conflict` (`BR-089`).
  - Tự động sinh mật khẩu ngẫu nhiên an toàn & Băm mật khẩu bảo mật (`BR-STF-10`, `UC-54.1 Step 8`): Hệ thống tự sinh chuỗi mật khẩu ngẫu nhiên an toàn bằng `crypto.randomInt` (chữ hoa, chữ thường, chữ số và ký tự đặc biệt, độ dài >= 10 ký tự). Sử dụng thuật toán `bcrypt` với 10 vòng sinh muối để mã hóa mật khẩu trước khi lưu trữ.
  - Thực thi giao dịch cơ sở dữ liệu nguyên tử (`prisma.$transaction`) theo quan hệ kế thừa ISA (`BR-STF-03`):
    1. Tạo bản ghi thực thể cha trong bảng `accounts` chứa `email`, `phone`, `passwordHash`, `status`.
    2. Tạo bản ghi thực thể con trong bảng `staff` với khóa chính `staff_id` trùng khớp với `acc_id` của bản ghi `accounts` vừa tạo, kèm theo `fullName` và `staffCode`.
  - Tự động gửi email cấp tài khoản và mật khẩu khởi tạo (`BR-STF-12`): Hệ thống gọi `MailService.sendStaffAccountCreatedMail` gửi email thông báo kèm thông tin đăng nhập và mật khẩu khởi tạo đến hòm thư của nhân viên.
  - Che giấu dữ liệu nhạy cảm (`BR-STF-04`): Tuyệt đối không xuất trường `passwordHash` trong đối tượng phản hồi.
  - Trả về mã trạng thái HTTP `201 Created` kèm thông tin tài khoản nhân viên vừa khởi tạo thành công (`CreateStaffResponseDto`).
  - Ghi nhận nhật ký kiểm toán hệ thống (`BR-072`, `BR-STF-11`) lưu vết `actorId`, thời gian tạo và IP kết nối.

---

## 3.54.1.2 Screen Layout

*Figure 54.1: Cửa sổ Tạo Mới Nhân Viên Lễ Tân (Staff Creation Modal)*

Cửa sổ pop-up biểu mẫu tạo tài khoản nhân viên được thiết kế theo chuẩn nhận diện thương hiệu OmniGym (nền tối `#121c32`, viền xanh `#1a2b4b`, điểm nhấn ngọc lục bảo `emerald-500`), bao gồm tiêu đề, các trường nhập liệu có kiểm tra tính hợp lệ và các nút hành động.

- **Tiêu đề cửa sổ (Modal Header):**
  - Biểu tượng thêm nhân viên (`UserPlus`) cùng tiêu đề chính: *"Tạo Mới Nhân Viên Lễ Tân"*.
  - Nút đóng nhanh (`X`) ở góc phải trên cùng.

- **Mã Nhân Viên (staffCode):**
  - Nhãn hiển thị kèm dấu sao đỏ bắt buộc.
  - Nút tiện ích *"Sinh mã"* (biểu tượng lấp lánh `Sparkles`) cho phép tự động tạo mã chuẩn theo năm hiện tại (ví dụ: `STF-2026-006`).
  - Ô nhập liệu dạng phông chữ đơn cách (font-mono).

- **Họ và tên (fullName):**
  - Ô nhập văn bản bắt buộc, placeholder hướng dẫn (ví dụ: *"Lâm Quốc Việt"*).

- **Địa chỉ Email (Account.email):**
  - Ô nhập địa chỉ email định dạng chuẩn dùng để đăng nhập hệ thống và nhận mật khẩu khởi tạo tự động.

- **Số điện thoại (Account.phone):**
  - Ô nhập số điện thoại liên lạc của nhân sự (phông mono), nhãn hiển thị kèm dấu sao đỏ bắt buộc.

- **Giới tính (Staff.gender):**
  - Hộp chọn dropdown gồm `Nam` (`MALE`) và `Nữ` (`FEMALE`), bắt buộc chọn.

- **Ngày sinh (Staff.dob):**
  - Ô chọn ngày tháng năm sinh (`input type="date"`), bắt buộc chọn, yêu cầu nhân viên từ đủ 18 tuổi đến dưới 65 tuổi.

- **Quê quán (Staff.hometown):**
  - Hộp chọn dropdown tùy chỉnh tích hợp ô tìm kiếm (`ProvinceSelect`) với danh mục 34 tỉnh, thành phố toàn quốc, bắt buộc chọn.

- **Thông báo cấp phát mật khẩu tự động qua Email (Notice Box):**
  - Khung màu xanh ngọc nhạt hiển thị biểu tượng lá thư (`Mail`): *"Cấp phát mật khẩu tự động qua Email: Mật khẩu khởi tạo sẽ được hệ thống sinh ngẫu nhiên an toàn và gửi trực tiếp đến địa chỉ email của nhân viên ngay sau khi tạo tài khoản."*
  - Người quản lý không cần tự nghĩ hay tự gõ mật khẩu, đảm bảo tính bảo mật và riêng tư cho tài khoản nhân viên.

- **Trạng thái tài khoản ban đầu (Account.status):**
  - Hộp chọn dropdown gồm 2 trạng thái: `ACTIVE - Đang hoạt động` (mặc định) và `LOCKED - Đã khoá`.

- **Dòng nhắc nhở nghiệp vụ (Notice Box):**
  - Khung màu xanh ngọc nhạt ghi chú: *"Nhân viên mới tạo sẽ có thể sử dụng Email và Mật khẩu khởi tạo để đăng nhập vào hệ thống quầy."*

- **Nút "Huỷ" (Cancel Button):**
  - Đóng cửa sổ modal và hoàn tác dữ liệu đang nhập dở.

- **Nút "Tạo nhân viên mới" (Submit Button):**
  - Nút bấm chính màu xanh ngọc nổi bật (`bg-emerald-500`).
  - Tự động hiển thị trạng thái xoay tròn (`Loader2: Đang xử lý...`) và vô hiệu hóa nút khi đang gửi yêu cầu tới server nhằm chống gửi đúp (double submit).

---

## 3.54.1.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `fullName` | String | Mandatory, Regex chuẩn tên người, Max 100 ký tự | Họ và tên đầy đủ của nhân sự quầy (chỉ chữ cái, mỗi từ cách nhau đúng 1 khoảng trắng, không số, không ký tự đặc biệt) |
| `email` | String | Mandatory, Email format, Unique | Địa chỉ email đăng nhập duy nhất trong hệ thống và nhận mật khẩu khởi tạo tự động |
| `phone` | String | Mandatory, Max 20 ký tự, Unique | Số điện thoại di động liên lạc của nhân viên (bắt buộc) |
| `gender` | String (Enum) | Mandatory, Enum: `MALE`, `FEMALE` | Giới tính của nhân viên (bắt buộc) |
| `dob` | String (Date) | Mandatory, Định dạng ngày YYYY-MM-DD, 18 <= Tuổi < 65 | Ngày tháng năm sinh của nhân viên (bắt buộc) |
| `hometown` | String | Mandatory, Max 255 ký tự | Quê quán của nhân viên (chọn từ danh sách 34 tỉnh thành, bắt buộc) |
| `staffCode` | String | Optional, Max 50 ký tự, Unique | Mã định danh công vụ (tự sinh định dạng `STF-YYYY-XXX` nếu để trống) |
| `status` | String (Enum) | Optional, Enum: `ACTIVE`, `LOCKED`, Default: `ACTIVE` | Trạng thái hoạt động ban đầu của tài khoản |

---

### Validation Rules

- **Quy tắc phân quyền quản trị (BR-074, BR-STF-01):** Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống. Người gửi yêu cầu bắt buộc phải có Bearer Token hợp lệ với vai trò `MANAGER` hoặc `SYSTEM_ADMIN`.
- **Quy tắc kiểm tra định dạng dữ liệu đầu vào (ValidationPipe, EX-02):**
  - `fullName`: Bắt buộc nhập, tối đa 100 ký tự. Chỉ được phép chứa các chữ cái (hỗ trợ đầy đủ tiếng Việt có dấu và chữ cái quốc tế), giữa các từ chỉ được cách nhau bằng **đúng 1 khoảng trắng đơn**, tuyệt đối không chứa chữ số hoặc ký tự đặc biệt (`@Matches(/^[\p{L}]+( [\p{L}]+)*$/u)`).
  - `email`: Bắt buộc nhập, đúng định dạng RFC 5322 (`@IsEmail()`), tối đa 100 ký tự.
  - `phone`: Bắt buộc nhập, phải tuân thủ định dạng số di động Việt Nam hợp lệ: 10 chữ số bắt đầu bằng `03`, `05`, `07`, `08`, `09` hoặc tiền tố quốc tế `+84` (`@Matches(/^(0|\+84)[35789][0-9]{8}$/)`).
  - `gender`: Bắt buộc chọn, phải thuộc giá trị `MALE` hoặc `FEMALE`.
  - `dob`: Bắt buộc chọn, ngày sinh phải hợp lệ và nhân viên phải **từ đủ 18 tuổi trở lên và dưới 65 tuổi**.
  - `hometown`: Bắt buộc chọn, chuỗi văn bản thuộc danh mục 34 tỉnh thành, tối đa 255 ký tự.
  - `staffCode`: Nếu có nhập, chỉ được chứa các ký tự chữ cái, số, gạch nối hoặc gạch dưới (`@Matches(/^[A-Za-z0-9_-]+$/)`), tối đa 50 ký tự (nếu để trống hệ thống tự động sinh).
  - `status`: Nếu có truyền, phải thuộc tập giá trị enum `['ACTIVE', 'LOCKED']`.
- **Quy tắc bắt buộc dữ liệu khi tạo (BR-STF-09):** Tất cả các trường thông tin nhân viên (Họ và tên, Email, Số điện thoại, Giới tính, Ngày sinh, Quê quán) khi tạo mới đều là bắt buộc không được phép bỏ trống.
- **Quy tắc sinh mật khẩu ngẫu nhiên an toàn (BR-STF-10, BR-STF-12):** Quản trị viên không được phép nhập mật khẩu thủ công khi tạo nhân viên mới. Hệ thống luôn tự động tạo mật khẩu ngẫu nhiên đạt độ phức tạp bảo mật cao (chữ hoa, chữ thường, chữ số, ký tự đặc biệt, độ dài >= 10 ký tự) và gửi qua email cho nhân viên. Mật khẩu thô không được lưu trữ trong DB và không được trả về trong API response.
- **Quy tắc tính duy nhất của thông tin định danh (BR-081, BR-089, EX-03):** 
  - `email` không được trùng với bất kỳ tài khoản nào đã có trong bảng `accounts`. Nếu trùng, trả về lỗi `409 Conflict`.
  - `phone` không được trùng với bất kỳ tài khoản nào trong bảng `accounts`. Nếu trùng, trả về lỗi `409 Conflict`.
  - `staffCode` không được trùng với bất kỳ nhân viên nào trong bảng `staff`. Nếu trùng, trả về lỗi `409 Conflict`.
- **Quy tắc bảo mật thông tin (BR-STF-04, BR-STF-10):** Mật khẩu bắt buộc phải được băm bảo mật bằng thuật toán `bcrypt` trước khi ghi vào cơ sở dữ liệu; tuyệt đối không xuất mật khẩu băm ở dữ liệu phản hồi.
- **Quy tắc toàn vẹn kế thừa ISA (BR-STF-03):** Bản ghi `Account` và `Staff` phải được tạo đồng thời trong cùng một Transaction (`staff_id = acc_id`).

---

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Integer | Mã trạng thái HTTP phản hồi (chuẩn `201 Created`) |
| `message` | String | Thông báo kết quả: *"Tạo tài khoản nhân viên quầy thành công."* |
| `data.staff_id` | UUID | Khóa chính của nhân viên mới trong bảng `staff` (trùng với `Account.acc_id`) |
| `data.staffCode` | String | Mã công vụ của nhân viên (ví dụ: `STF-2026-006`) |
| `data.fullName` | String | Họ và tên đầy đủ của nhân sự |
| `data.email` | String | Địa chỉ email đăng nhập của nhân sự |
| `data.phone` | String / Null | Số điện thoại liên lạc của nhân sự |
| `data.avatarUrl` | String / Null | Đường dẫn ảnh đại diện ban đầu (mặc định `null`) |
| `data.status` | Enum | Trạng thái tài khoản ban đầu (`ACTIVE` hoặc `LOCKED`) |
| `data.createdAt` | ISO DateTime | Thời điểm tạo tài khoản trong hệ thống |
| `data.currentShift` | String | Thông tin ca làm việc tiêu chuẩn mặc định |
| `data.checkInCount` | Integer | Số lượt điểm danh ban đầu (`0`) |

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
