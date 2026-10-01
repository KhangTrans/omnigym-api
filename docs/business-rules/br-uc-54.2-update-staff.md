# Business Rules: UC-54.2 Update Staff

## 1. Core Business Rule

- **BR-074:** Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
  - *Ý nghĩa:* Chỉ Quản lý (Manager) và Quản trị viên (Admin / SystemAdmin) mới được phép chỉnh sửa hồ sơ nhân sự, cập nhật thông tin liên lạc, mã công vụ hoặc trạng thái hoạt động của nhân viên quầy phục vụ công tác điều phối vận hành phòng gym.

---

## 2. Supplementary Technical & Operational Rules

- **BR-STF-01: Authorization & Role Enforcement**
  - Chỉ người dùng mang vai trò `MANAGER` hoặc `SYSTEM_ADMIN` được cấp quyền gọi API cập nhật tài khoản nhân viên (`PUT /api/staff/:id`).
  - Mọi yêu cầu từ các vai trò khác (`STAFF`, `TRAINER`, `CUSTOMER`, `GUEST`) hoặc không có JWT hợp lệ đều bị từ chối với mã lỗi `401 Unauthorized` hoặc `403 Forbidden` (`EX-01`).

- **BR-STF-02: Single Gym Facility Invariant**
  - Hệ thống OmniGym vận hành theo mô hình một phòng gym duy nhất độc lập.
  - Nghiêm cấm đưa vào các trường dữ liệu hay logic chi nhánh như `branchId`, `GymBranch`, `BranchManager`. Mọi thông tin nhân viên được cập nhật trực tiếp tại cơ sở duy nhất này.

- **BR-STF-03: ISA Inheritance Composition & Atomic Updates**
  - Thực thể `Staff` kế thừa từ `Account` theo quan hệ ISA trong cơ sở dữ liệu PostgreSQL (`staff.id = accounts.id`).
  - Quá trình cập nhật thông tin nhân viên phải được thực thi trong một `prisma.$transaction` nguyên tử:
    1. Cập nhật bản ghi cha trong bảng `accounts` (`email`, `phone`, `passwordHash`, `status`).
    2. Cập nhật bản ghi con trong bảng `staff` (`fullName`, `staffCode`).
    3. Nếu xảy ra bất kỳ lỗi xung đột hoặc truy vấn nào, hệ thống lập tức rollback toàn bộ giao dịch nhằm đảm bảo tính toàn vẹn dữ liệu.

- **BR-STF-04: Credential Masking & Sensitive Data Protection**
  - Trường `passwordHash` tuyệt đối không được xuất hiện trong đối tượng phản hồi (`UpdateStaffResponseDto`) ở bất kỳ tầng nào.
  - Mọi thông tin phản hồi chỉ chứa các trường thông tin công vụ cần thiết.

- **BR-STF-08: Contact Information Uniqueness Excluding Self (BR-081, EX-03)**
  - Địa chỉ `email` cập nhật mới bắt buộc phải là duy nhất trên toàn bộ bảng `accounts`, ngoại trừ chính tài khoản đang được cập nhật (`account.id != current_id`). Trùng email sẽ bị từ chối với lỗi `409 Conflict`.
  - Số điện thoại `phone` cập nhật mới (nếu có cung cấp) bắt buộc phải là duy nhất trên toàn bộ bảng `accounts`, ngoại trừ chính tài khoản đang được cập nhật. Trùng số điện thoại sẽ bị từ chối với lỗi `409 Conflict`.

- **BR-STF-09: Staff Code Uniqueness Excluding Self (BR-089, EX-03)**
  - Mã nhân viên `staffCode` là định danh công vụ duy nhất của nhân viên trong bảng `staff`.
  - Nếu quản trị viên cập nhật `staffCode`, hệ thống phải kiểm tra tính duy nhất trong bảng `staff` (ngoại trừ bản ghi hiện tại). Nếu đã tồn tại, từ chối với lỗi `409 Conflict`.

- **BR-STF-10: Optional Password Reset & Cryptographic Hashing**
  - Quản trị viên có thể đổi mật khẩu cho nhân viên trong quá trình cập nhật hồ sơ.
  - Trường mật khẩu là tùy chọn (`optional`). Nếu được cung cấp, mật khẩu mới phải có độ dài tối thiểu 8 ký tự (`EX-04: Weak Password`).
  - Trước khi ghi đè vào cột `password_hash` của bảng `accounts`, mật khẩu mới phải được băm bảo mật bằng thuật toán `bcrypt` với 10 salt rounds. Nếu trường này để trống, mật khẩu cũ được giữ nguyên tuyệt đối không bị thay đổi.

- **BR-STF-11: Existence Verification (EX-01: Staff Not Found)**
  - Trước khi thực hiện cập nhật, hệ thống bắt buộc phải kiểm tra sự tồn tại của nhân viên dựa theo mã định danh `id` (UUID).
  - Nếu không tìm thấy bản ghi tương ứng trong bảng `staff`, hệ thống lập tức từ chối và ném ngoại lệ `404 Not Found`.

- **BR-STF-12: Audit Logging (BR-072)**
  - Mọi hành vi cập nhật hồ sơ tài khoản nhân viên công vụ đều được ghi nhận nhật ký kiểm toán hệ thống (Audit Trail) bao gồm thời gian thực hiện, mã người thao tác (`actorId`), trường dữ liệu thay đổi và địa chỉ IP.
