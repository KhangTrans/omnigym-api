# Business Rules: UC-54.4 View Staff Detail

## 1. Core Business Rule

- **BR-074:** Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
  - *Ý nghĩa:* Quản lý (Manager) và Quản trị viên (Admin / SystemAdmin) có quyền tra cứu thông tin chi tiết hồ sơ cá nhân, ca trực làm việc, khu vực công tác và trạng thái hoạt động của nhân viên quầy phục vụ quản lý và phân công ca kíp.

---

## 2. Supplementary Technical & Operational Rules

- **BR-STF-01: Authorization & Role Enforcement**
  - Chỉ người dùng mang vai trò `MANAGER` hoặc `SYSTEM_ADMIN` được cấp quyền gọi API xem chi tiết nhân viên (`GET /api/staff/:id`).
  - Mọi yêu cầu từ các vai trò khác (`STAFF`, `TRAINER`, `CUSTOMER`, `GUEST`) hoặc không có JWT hợp lệ đều bị từ chối với mã lỗi `401 Unauthorized` hoặc `403 Forbidden` (`EX-01`).

- **BR-STF-02: Single Gym Facility Invariant**
  - Hệ thống OmniGym vận hành theo mô hình một phòng gym duy nhất độc lập.
  - Nghiêm cấm đưa vào các trường dữ liệu hay logic chi nhánh như `branchId`, `GymBranch`, `BranchManager`. Toàn bộ hồ sơ nhân viên thuộc quyền quản trị trực tiếp tại phòng gym này.

- **BR-STF-03: ISA Inheritance Composition (Staff & Account)**
  - Thực thể `Staff` kế thừa từ `Account` theo quan hệ ISA trong cơ sở dữ liệu PostgreSQL (`staff.id = accounts.id`).
  - Truy vấn chi tiết nạp đồng thời dữ liệu từ bảng `staff` (`fullName`, `staffCode`) và bảng `accounts` (`email`, `phone`, `status`, `createdAt`, `avatarUrl`).

- **BR-STF-04: Credential Masking & Sensitive Data Protection**
  - Trường `passwordHash` tuyệt đối không được xuất hiện trong đối tượng phản hồi (`StaffDetailResponseDto`) ở bất kỳ tầng nào.
  - Mọi thông tin phản hồi chỉ chứa các trường thông tin công vụ cần thiết.

- **BR-STF-05: Existence Verification (EX-01: Staff Not Found)**
  - Hệ thống kiểm tra sự tồn tại của nhân viên dựa theo mã định danh `id` (UUID). Nếu không tìm thấy, trả về lỗi `404 Not Found`.

- **BR-STF-06: Database Schema Alignment & UI Sanitization**
  - Giao diện chi tiết bám sát 100% các trường thực thể có trong Database (`Account` và `Staff`): Họ và tên, Mã nhân viên, Email, Số điện thoại, Ngày tạo, Trạng thái.
  - Loại bỏ các trường thông tin giả lập không có trong cơ sở dữ liệu như "Khu vực làm việc", "Ca làm việc", "Vị trí công tác" nhằm bảo đảm tính chính xác và nhất quán.

