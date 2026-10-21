# 3.59.4 Function: View Manager Detail

## 3.59.4.1 Function Description

- **Primary Actor:** Admin (SystemAdmin)
- **Interface:** Web Management Interface (`/admin/managers` -> Modal Chi tiết tài khoản quản lý)
- **Data Processing Overview:**
  - Tiếp nhận và giải mã Access Token (JWT Bearer Token) trong `Authorization` header của yêu cầu thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` và `@Roles(Role.SYSTEM_ADMIN, 'ADMIN', Role.MANAGER)`: Kiểm tra vai trò của người thực hiện (`BR-081`, `BR-082`). Mọi vai trò khác bị từ chối với mã lỗi `403 Forbidden` (`EX-02`).
  - Kiểm tra tính hợp lệ của tham số đường dẫn `id` (UUID format) thông qua `ParseUUIDPipe`.
  - Truy vấn kiểm tra sự tồn tại của hồ sơ Quản lý trong cơ sở dữ liệu (`Manager.mgr_id = id`). Nếu không tìm thấy, hệ thống ném lỗi `404 Not Found` (`EX-01`).
  - Truy vấn dữ liệu chi tiết kết hợp giữa bảng `Manager` và bảng `Account` theo quan hệ kế thừa 1-1 ISA:
    - Bảng `Manager`: Họ và tên (`fullName`), Mã công vụ (`managerCode`), Giới tính (`gender`), Ngày sinh (`dob` được format chuỗi `YYYY-MM-DD`), Quê quán (`hometown`).
    - Bảng `Account`: Email công vụ (`email`), Số điện thoại (`phone`), Trạng thái tài khoản (`status`), Thời gian khởi tạo/bổ nhiệm (`createdAt`).
  - Che giấu tuyệt đối trường nhạy cảm `passwordHash` khỏi đối tượng dữ liệu trả về (`BR-083`, `BR-STF-04`).
  - Trả về mã phản hồi `200 OK` kèm thông báo thành công và toàn bộ dữ liệu hồ sơ chi tiết của Quản lý.

---

## 3.59.4.2 Screen Layout

*Figure 59.4: Màn hình Chi tiết tài khoản quản lý (Manager Detail Modal)*

Giao diện cửa sổ nổi (Modal Popup) căn giữa màn hình với nền mờ tối (`backdrop-blur`), tông màu Dark Theme đồng nhất toàn hệ thống (`#0b1329` card, `#0f172a` info box, `#1e293b` borders):

- **Tiêu đề Modal (Modal Header):**
  - **Tiêu đề chính:** *"Chi tiết quản lý"*.
  - **Tên quản lý phụ trợ:** Hiển thị họ tên đầy đủ của quản lý với màu ngọc lục bảo (`text-emerald-400 font-medium text-sm`).
  - **Nút Đóng (Close Button):** Biểu tượng chữ `X` ở góc trên bên phải để đóng modal.

- **Khu vực 1: Thông tin quản lý (Personal Information):**
  - **Họ và tên:** Ô hiển thị văn bản tĩnh nền tối (`bg-[#0f172a]`), chữ trắng.
  - **Mã quản lý:** Ô hiển thị mã định danh công vụ với font monospace, màu ngọc lục bảo (`text-emerald-400 font-mono`).
  - **Email:** Ô hiển thị địa chỉ email công vụ của quản lý.
  - **Số điện thoại:** Ô hiển thị số điện thoại liên lạc (font monospace).
  - **Giới tính:** Ô hiển thị giới tính (`Nam` hoặc `Nữ`).
  - **Ngày sinh:** Ô hiển thị ngày tháng năm sinh (định dạng `DD/MM/YYYY`).
  - **Quê quán:** Ô hiển thị tỉnh / thành phố quê quán của quản lý.

- **Khu vực 2: Quyền truy cập & Vận hành (Access & Operational Scope):**
  - **Phạm vi phụ trách:** Hiển thị phạm vi điều hành ("Vận hành chung, nhân sự và tài chính").
  - **Ngày tạo / Ngày bổ nhiệm:** Hiển thị thời điểm tài khoản được kích hoạt trên hệ thống (định dạng `DD/MM/YYYY`).
  - **Trạng thái tài khoản:** Huy hiệu trạng thái tròn có chấm sáng:
    - `Đang làm việc`: Chấm xanh ngọc, chữ xanh ngọc (`text-emerald-400`).
    - `Đã nghỉ`: Chấm xám, chữ xám (`text-zinc-400`).
    - `Chưa xác minh`: Chấm vàng hổ phách, chữ vàng (`text-amber-400`).

- **Cụm nút điều khiển hành động (Modal Actions Footer):**
  - **Nút "Đóng" (Close Button):** Nền viền xám tối, bấm để đóng modal.
  - **Nút "Chỉnh sửa thông tin" (Edit Button):** Nút màu xanh ngọc lục bảo nổi bật (`bg-emerald-500 hover:bg-emerald-600`), có biểu tượng cây bút chì (`Pencil`), bấm vào sẽ mở trực tiếp modal Cập nhật quản lý (`UpdateManagerModal`).

---

## 3.59.4.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Bắt buộc, định dạng UUID trên URL path | Khóa chính của quản lý mục tiêu (`mgr_id`) |

---

### Validation Rules

- **Quy tắc phân quyền truy cập (BR-081, BR-082):** Cho phép Quản trị viên (`SYSTEM_ADMIN`, `ADMIN`) và chính Quản lý (`MANAGER`) xem hồ sơ. Mọi vai trò khác bị từ chối với mã lỗi `403 Forbidden` (`EX-02`).
- **Quy tắc kiểm tra tồn tại (EX-01):** Nếu `id` không khớp với bất kỳ bản ghi Quản lý nào trong hệ thống, trả về mã lỗi `404 Not Found`.
- **Quy tắc bảo mật thông tin (BR-083, BR-STF-04):** Mật khẩu băm `passwordHash` tuyệt đối không bao giờ được xuất hiện trong đối tượng phản hồi.
- **Quy tắc mô hình Single Gym:** Quản lý chỉ quản lý duy nhất cơ sở phòng gym độc lập của OmniGym.

---

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Integer | Mã trạng thái HTTP phản hồi (chuẩn `200 OK`) |
| `message` | String | Thông báo kết quả truy xuất (ví dụ: *"Truy xuất thông tin chi tiết quản lý thành công."*) |
| `data.mgr_id` | UUID | Khóa chính của quản lý trong bảng `Manager` |
| `data.managerCode` | String | Mã công vụ định danh của Quản lý |
| `data.fullName` | String | Họ và tên đầy đủ của quản lý |
| `data.email` | String | Địa chỉ email công vụ của quản lý |
| `data.phone` | String / Null | Số điện thoại liên lạc của quản lý |
| `data.gender` | Enum / Null | Giới tính của quản lý (`MALE`, `FEMALE`) |
| `data.dob` | Date / String / Null | Ngày tháng năm sinh của quản lý |
| `data.hometown` | String / Null | Quê quán của quản lý |
| `data.avatarUrl` | String / Null | Đường dẫn ảnh đại diện của quản lý |
| `data.scope` | String | Phạm vi phụ trách ("Vận hành chung, nhân sự và tài chính") |
| `data.status` | Enum | Trạng thái hoạt động tài khoản (`ACTIVE`, `LOCKED`, `UNVERIFIED`) |
| `data.createdAt` | Date | Thời gian tạo tài khoản |

---

## Business Rules

**Applicable Business Rules:** BR-082, BR-083

- **BR-082 (User Administration):** Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym.

- **BR-083 (Data Privacy (GDPR)):** Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa.
