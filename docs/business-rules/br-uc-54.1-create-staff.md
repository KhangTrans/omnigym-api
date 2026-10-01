# Business Rules: UC-54.1 Create Staff

## 1. Core Business Rule

- **BR-074:** Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
  - *Ý nghĩa:* Chỉ Quản lý (Manager) và Quản trị viên (Admin / SystemAdmin) mới được phép phân quyền và cấp tài khoản nhân viên quầy phục vụ đón tiếp khách hàng, xác thực ra vào và vận hành sảnh phòng gym.

---

## 2. Supplementary Technical & Operational Rules

- **BR-STF-01: Authorization & Role Enforcement**
  - Chỉ người dùng mang vai trò `MANAGER` hoặc `SYSTEM_ADMIN` được cấp quyền gọi API khởi tạo tài khoản nhân viên (`POST /api/staff`).
  - Mọi yêu cầu từ các vai trò khác (`STAFF`, `TRAINER`, `CUSTOMER`, `GUEST`) hoặc không có JWT hợp lệ đều bị từ chối với mã lỗi `401 Unauthorized` hoặc `403 Forbidden` (`EX-01`).

- **BR-STF-02: Single Gym Facility Invariant**
  - Hệ thống OmniGym vận hành theo mô hình một phòng gym duy nhất độc lập.
  - Nghiêm cấm đưa vào các trường dữ liệu hay logic chi nhánh như `branchId`, `GymBranch`, `BranchManager`. Toàn bộ nhân viên thuộc thẩm quyền quản trị của phòng gym này.

- **BR-STF-03: ISA Inheritance Composition (Account & Staff)**
  - Thực thể `Staff` kế thừa từ `Account` theo mô hình ISA trong cơ sở dữ liệu PostgreSQL.
  - Khóa chính `Staff.staff_id` đồng thời là khóa ngoại trỏ tới `Account.acc_id`.
  - Quá trình tạo mới bắt buộc phải được thực thi trong một `prisma.$transaction` nguyên tử:
    1. Tạo bản ghi trong bảng `accounts` chứa `email`, `phone`, `passwordHash`, `status: ACTIVE`.
    2. Tạo bản ghi trong bảng `staff` với `staff_id = accounts.acc_id`, `fullName`, `staffCode`.
    3. Nếu một trong hai bước gặp lỗi, hệ thống lập tức rollback toàn bộ giao dịch nhằm tránh tình trạng mồ côi dữ liệu.

- **BR-STF-04: Credential Masking & Sensitive Data Protection**
  - Trường `passwordHash` tuyệt đối không được xuất hiện trong đối tượng phản hồi (`CreateStaffResponseDto`) ở bất kỳ tầng nào.
  - Mọi thông tin phản hồi chỉ chứa các trường thông tin công vụ cần thiết.

- **BR-STF-08: Credential Uniqueness (BR-081, EX-03)**
  - Địa chỉ `email` bắt buộc phải là duy nhất trên toàn bộ bảng `accounts`. Trùng email sẽ bị từ chối với lỗi `409 Conflict`.
  - Số điện thoại `phone` (nếu có cung cấp) bắt buộc phải là duy nhất trên toàn bộ bảng `accounts`. Trùng số điện thoại sẽ bị từ chối với lỗi `409 Conflict`.

- **BR-STF-09: Staff Code Uniqueness & Format (BR-089)**
  - Mã nhân viên `staffCode` là định danh công vụ duy nhất của nhân viên trong bảng `staff`.
  - Nếu người quản trị nhập `staffCode`, hệ thống kiểm tra tính duy nhất. Nếu đã tồn tại, từ chối với lỗi `409 Conflict`.
  - Nếu để trống, hệ thống tự động sinh mã theo quy chuẩn `STF-YYYY-XXX` (ví dụ: `STF-2026-006`) đảm bảo tính duy nhất tuyệt đối.

- **BR-STF-10: Cryptographic Password Hashing & 100% Automated Secure Generation (UC-54.1 Step 7, 8)**
  - Quản trị viên và Quản lý tuyệt đối không nhập mật khẩu khi tạo tài khoản nhân viên. Trường mật khẩu hoàn toàn bị loại bỏ khỏi giao diện tạo mới và DTO đầu vào.
  - Hệ thống tự động sinh ngẫu nhiên mật khẩu khởi tạo an toàn với độ phức tạp cao (gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt, độ dài >= 10 ký tự).
  - Trước khi ghi xuống cơ sở dữ liệu, mật khẩu phải được băm bảo mật bằng thuật toán `bcrypt` với hệ số làm chậm an toàn (10 salt rounds). Mật khẩu thô (plaintext) tuyệt đối không được lưu trữ trong cơ sở dữ liệu.

- **BR-STF-12: Automated Credential Dispatch via Email**
  - Ngay sau khi tài khoản nhân viên được khởi tạo thành công trong cơ sở dữ liệu, hệ thống thông qua `MailService` tự động gửi một email thông báo chào mừng và cấp thông tin đăng nhập (mã nhân viên, email, mật khẩu khởi tạo ngẫu nhiên) đến hòm thư cá nhân của nhân viên.
  - Email khuyến nghị nhân viên tiến hành đổi mật khẩu mới trong lần đầu tiên đăng nhập vào hệ thống.

- **BR-STF-11: Audit Logging (BR-072)**
  - Mọi hành vi khởi tạo tài khoản nhân viên công vụ đều được ghi nhận nhật ký kiểm toán hệ thống (Audit Trail) bao gồm thời gian thực hiện, mã người thao tác (`actorId`) và địa chỉ IP.
