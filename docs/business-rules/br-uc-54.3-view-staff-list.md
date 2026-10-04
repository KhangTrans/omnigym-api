# Danh Sách Quy Tắc Nghiệp Vụ - UC-54.3: View Staff List
## Business Rules Specifications for Staff Directory Management

Tài liệu này đặc tả chi tiết toàn bộ các **Quy tắc nghiệp vụ (Business Rules - BR)** áp dụng cho chức năng **UC-54.3: View Staff List (Xem Danh Sách Nhân Viên)** trong hệ thống OmniGym.

---

## 1. Thông Tin Quy Tắc Nghiệp Vụ (Document Information)

| Thuộc tính | Giá trị chi tiết |
| :--- | :--- |
| **Mã chức năng (Use Case ID)** | `UC-54.3` |
| **Tên chức năng (Use Case Name)** | View Staff List (Xem Danh Sách Nhân Viên) |
| **Phân hệ nghiệp vụ** | Quản lý Nhân sự & Vận hành Cơ sở (Operations & Staff Rostering) |
| **Vai trò được phép thực hiện (Primary Actors)** | `Manager` (Quản lý phòng gym), `Admin` (SystemAdmin / Chủ phòng gym) |
| **Mô hình phòng tập** | **Single Gym Facility** (Một phòng gym độc lập duy nhất, không chi nhánh) |
| **Thực thể dữ liệu liên quan (Database Entities)** | `Account` (ISA Base), `Staff`, `CheckInLog` |
| **Quy tắc cốt lõi bổ sung chính thức** | **BR-074** (Staff Management) |

---

## 2. Quy Tắc Nghiệp Vụ Cốt Lõi (Core Business Rule)

### **BR-074: Quyền Quản Lý Nhân Viên Quầy (Staff Management Privilege)**

- **Đặc tả nghiệp vụ (Tiếng Việt):**
  > **"Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống."**

- **Technical Constraints (Tiếng Anh):**
  > **"Gym Manager and Admin are authorized to create, update, lock/unlock, and manage receptionist Staff accounts in the system."**

- **Phạm vi nghiệp vụ cụ thể:**
  1. **Xem danh mục (View Staff List):** Quản lý và Admin xem danh mục toàn bộ nhân viên quầy thuộc phạm vi quản lý của phòng gym. Hệ thống hiển thị danh sách nhân sự kèm thông tin ca trực hiện tại, thông tin liên lạc và tình trạng công việc của từng người.
  2. **Tạo tài khoản (Create):** Khởi tạo hồ sơ và cấp tài khoản nhân viên mới trong hệ thống (`UC-54.1`).
  3. **Cập nhật hồ sơ (Update):** Chỉnh sửa thông tin hồ sơ của nhân viên (`UC-54.2`).
  4. **Khóa / Mở khóa (Lock/Unlock):** Chuyển đổi trạng thái tài khoản nhân viên giữa `ACTIVE` (Đang hoạt động) và `LOCKED` (Đã khóa) trong bảng `Account`. Khi tài khoản bị khóa, nhân viên lập tức bị thu hồi quyền truy cập hệ thống.

---

## 3. Các Quy Tắc Nghiệp Vụ Kỹ Thuật Bổ Trợ (Supplementary Technical Rules)

| Mã BR | Tên Quy Tắc | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Technical Conditions & Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-STF-01** | RBAC Access Authorization | Chỉ người dùng mang vai trò `Manager` hoặc `Admin` sở hữu JWT Access Token hợp lệ còn thời hạn mới được phép truy cập xem danh sách nhân viên. Các vai trò khác (`Staff`, `Trainer`, `Customer`, `Guest`) bị từ chối với mã lỗi `403 Forbidden`. | Access to the Staff list view is strictly restricted to authenticated users with `MANAGER` or `SYSTEM_ADMIN` roles holding a valid JWT token. Requests from other roles are rejected with HTTP 403 Forbidden. |
| **BR-STF-02** | Single Gym Scope Enforcement | Hệ thống hoạt động theo mô hình phòng gym độc lập duy nhất (Single Gym Facility). Danh sách nhân viên quầy hiển thị toàn bộ nhân sự công tác tại cơ sở này. Nghiêm cấm áp dụng các tham số lọc phân nhánh (`branchId`, `GymBranch`). | The system operates strictly as a Single Gym Facility. The staff directory aggregates all personnel belonging to this single facility without multi-branch divisions. |
| **BR-STF-03** | Entity Inheritance Composition | Dữ liệu hiển thị của mỗi nhân sự quầy là kết quả hợp nhất (Join) từ 2 bảng cơ sở dữ liệu theo mô hình kế thừa ISA: Bảng `Staff` (`staff_id`, `fullName`, `staffCode`) và bảng `Account` (`email`, `phone`, `avatarUrl`, `status`, `createdAt`). Mã nhân viên `staffCode` là duy nhất trên toàn hệ thống. | The displayed staff record is composed by joining the `Staff` table (`staff_id`, `fullName`, `staffCode`) with the base `Account` table (`email`, `phone`, `avatarUrl`, `status`, `createdAt`) via `Staff.staff_id = Account.acc_id`. `staffCode` must be unique. |
| **BR-STF-04** | Security & Sensitive Data Masking | Mật khẩu đã băm (`Account.passwordHash`) TUYỆT ĐỐI KHÔNG ĐƯỢC PHÉP xuất hiện trong payload phản hồi của API danh sách nhân viên, nhằm tuân thủ tiêu chuẩn OWASP và phòng ngừa rò rỉ dữ liệu. | The sensitive credential field `Account.passwordHash` must be completely omitted from the API response payload and never transmitted to the client. |
| **BR-STF-05** | Employment & Account Status Mapping | Tình trạng công việc của nhân sự quầy được phản ánh trực tiếp từ trường `Account.status` với 3 giá trị Enum chuẩn: <br>• `ACTIVE`: Đang hoạt động, làm việc bình thường.<br>• `UNVERIFIED`: Chưa kích hoạt, chờ xác minh email.<br>• `LOCKED`: Đã khóa / Tạm dừng; tài khoản bị thu hồi phiên đăng nhập ngay lập tức (`BR-076`). | Staff employment status maps directly to `Account.status`: <br>• `ACTIVE`: Actively working.<br>• `UNVERIFIED`: Onboarded personnel awaiting initial email verification.<br>• `LOCKED`: Deactivated/suspended staff; login access is revoked immediately (`BR-076`). |
| **BR-STF-06** | Current Shift Schedule Display | Hệ thống xác định và hiển thị thông tin ca trực hiện tại của nhân viên quầy dựa trên cấu hình ca làm việc tiêu chuẩn của phòng gym (Ca Sáng: 05:30–13:30, Ca Chiều: 13:30–22:00, Ca Hành Chính: 08:00–17:00). Tuân thủ quy định chốt ca trước ít nhất 48 giờ (`BR-075`). | The system displays the current operational shift roster of each staff member according to standard facility shift windows (Morning, Afternoon, Administrative). Shift rosters are finalized at least 48 hours prior to the week (`BR-075`). |
| **BR-STF-07** | CheckInLog Operational Performance | Hệ thống thống kê số lượt điểm danh hội viên do nhân sự quầy trực tiếp ghi nhận thông qua bảng `CheckInLog` (`CheckInLog.staff_id`), giúp Quản lý và Admin đánh giá mức độ hoạt động của từng nhân viên. | The system computes the total count of member check-ins recorded by each staff member from `CheckInLog` (`CheckInLog.staff_id`), enabling Managers to monitor front-desk productivity. |
| **BR-STF-08** | Soft-Delete Exclusion Constraint | Áp dụng cơ chế xóa mềm (`BR-073`), danh sách nhân viên mặc định chỉ truy xuất các hồ sơ nhân sự còn hiệu lực (`is_deleted = false`); các tài khoản đã bị xóa mềm không hiển thị trong danh mục vận hành. | In adherence to `BR-073` (Soft-delete), queries for the staff roster must exclude records flagged as deleted (`is_deleted = false`) to ensure active operational integrity. |
| **BR-STF-09** | Safe Search, Filter & Pagination Limits | Tìm kiếm không phân biệt hoa thường theo `staffCode`, `fullName`, `email`, `phone`; lọc theo `status`; phân trang bắt buộc `page >= 1` và `limit` từ 1 đến 50 (mặc định 10 dòng/trang) để phòng chống DoS. | The list query provides case-insensitive search matching `staffCode`, `fullName`, `email`, or `phone`; status filtering; and mandatory server-side pagination with `limit` bounded between 1 and 50. |
| **BR-STF-10** | Manager Assignment Scope & Privilege Isolation | Theo `BR-080` và `BR-081`: Quản lý có thẩm quyền điều hành nhân sự quầy thuộc cơ sở; tuy nhiên Quản lý không có quyền sửa đổi cấu hình toàn cục hệ thống hay can thiệp vào tài khoản Super Admin. | In accordance with `BR-080` and `BR-081`, Managers oversee staff members but are strictly prohibited from altering global system parameters or modifying Administrator accounts. |
| **BR-STF-11** | Audit Trail Logging | Mọi hành động truy xuất danh mục nhân sự và thao tác khóa/mở khóa tài khoản bắt buộc phải được ghi nhật ký hệ thống bất biến theo `BR-072` (`actorId`, `timestamp`, `ipAddress`). | In compliance with `BR-072` (Audit Trail), requests querying or mutating staff roster data must record an append-only audit log with actor ID and IP address. |

---

## 4. Tham Chiếu Đến Toàn Bộ Quy Tắc Nghiệp Vụ Liên Quan

- **BR-074:** Quản lý và Admin phòng gym có quyền tạo, cập nhật, khóa/mở khóa và quản lý các tài khoản nhân viên lễ tân trong hệ thống.
- **BR-002:** Email và số điện thoại phải là duy nhất trên toàn bộ cơ sở dữ liệu người dùng.
- **BR-072:** Ghi nhật ký hệ thống bất biến kèm IP và User ID cho mọi thao tác.
- **BR-073:** Hồ sơ người dùng áp dụng cơ chế xóa mềm (`is_deleted = false`).
- **BR-075:** Lịch phân ca trực hàng tuần của nhân viên lễ tân phải được chốt trước thời điểm bắt đầu tuần mới ít nhất 48 giờ.
- **BR-076:** Khi tài khoản bị vô hiệu hóa (`LOCKED`), toàn bộ phiên đăng nhập (JWT token) bị thu hồi ngay lập tức.
- **BR-080:** Admin phân quyền cho Quản lý phòng gym; mỗi người dùng chỉ được thực hiện trong quyền hạn được cấp.
- **BR-081:** Quản lý phòng gym không có thẩm quyền sửa đổi cấu hình toàn cục hệ thống hay tài khoản của Super Admin.
- **BR-082:** Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống.
