# 3.60.2 Function: Lock/Unlock Account

## 3.60.2.1 Function Description

- **Primary Actor:** Admin (SystemAdmin, Admin)
- **Interface:** 
  - Giao diện Quản trị OmniGym Management (`/admin/customers`): Cột thao tác của từng tài khoản khách hàng trang bị nút hành động Khóa / Mở khóa với biểu tượng ổ khóa (`Lock` / `Unlock`). Khi Admin nhấn vào nút, hệ thống hiển thị hộp thoại xác nhận `CustomerStatusModal` theo đúng tiêu chuẩn giao diện OmniGym (tương đồng với `StaffStatusModal`).
- **Data Processing Overview:**
  - Tiếp nhận và xác thực mã JWT Access Token trong header `Authorization` thông qua `JwtAuthGuard`.
  - Phân quyền người dùng bằng `RolesGuard` với vai trò quản trị viên (`SYSTEM_ADMIN`, `ADMIN`). Nếu vai trò là `MANAGER`, `STAFF`, `TRAINER`, `CUSTOMER` hoặc `GUEST`, hệ thống từ chối yêu cầu và phản hồi `403 Forbidden` (`EX-03`).
  - Kiểm tra điều kiện ngăn chặn tự khóa tài khoản (`EX-02: Self-Lock Prevention`): So sánh ID tài khoản đích (`targetId`) với ID của Quản trị viên đang đăng nhập trích xuất từ JWT Payload (`adminId`). Nếu trùng khớp, hệ thống từ chối và ném mã lỗi `400 Bad Request`.
  - Tiếp nhận dữ liệu đầu vào:
    - Path parameter `id`: Mã định danh UUID duy nhất của tài khoản khách hàng.
    - Body JSON `UpdateCustomerStatusDto`: Tham số trạng thái mong muốn `status` (`ACTIVE` hoặc `LOCKED`) và lý do vận hành `reason` (tối đa 255 ký tự). Nếu trường `status` không được truyền, hệ thống tự động chuyển đổi đảo trạng thái hiện tại (`ACTIVE` -> `LOCKED` hoặc `LOCKED` -> `ACTIVE`).
  - Kiểm tra sự tồn tại của hồ sơ khách hàng trong cơ sở dữ liệu (`EX-01: User Account Not Found`): Nếu không tìm thấy bản ghi tương ứng trong bảng `Customer` hoặc `Account`, ném lỗi `404 Not Found`.
  - Cập nhật cờ trạng thái `status` và trường `lock_reason` trong bảng `Account` (`accounts.status`, `accounts.lock_reason`):
    - Khi Khóa: Lưu lý do do Admin nhập (hoặc lý do mặc định nếu để trống).
    - Khi Mở khóa: Tự động xóa sạch lý do khóa (`lock_reason = NULL`).
  - Thực thi quy tắc bảo mật thu hồi phiên truy cập tức thời (`BR-083`, Postconditions): Nếu chuyển sang trạng thái `LOCKED`, hệ thống tự động xóa khóa refresh token của người dùng trên Redis (`auth:refresh_token:${id}`), lập tức ngăn chặn người dùng làm mới phiên hoặc đăng nhập tiếp trên Web/Mobile App. Khi người dùng cố gắng đăng nhập lại, hệ thống trả về thông báo kèm lý do đã được lưu.
  - Ghi nhật ký vận hành (System Log): Ghi nhận hành động, mã Admin thực hiện, ID khách hàng, mã hội viên, trạng thái mới và lý do khóa.
  - Phản hồi mã HTTP 200 OK kèm thông điệp xác nhận và trạng thái đã cập nhật.

---

## 3.60.2.2 Screen Layout

*Figure 60.2: Hộp thoại xác nhận Khóa / Mở khóa tài khoản khách hàng (CustomerStatusModal)*

- **Tiêu đề hộp thoại:**
  - Khi khóa: Icon ổ khóa đỏ + Tiêu đề *"Khoá tài khoản khách hàng (LOCKED)?"*.
  - Khi mở khóa: Icon mở khóa xanh lá + Tiêu đề *"Mở khoá tài khoản (ACTIVE)?"*.
- **Thông tin tóm tắt tài khoản đối tượng:**
  - Avatar / Chữ cái viết tắt của khách hàng.
  - Họ và tên đầy đủ (`fullName`).
  - Mã hội viên (`customerCode`) và Email.
- **Nội dung cảnh báo nghiệp vụ:**
  - Cảnh báo rõ ràng việc khóa sẽ chặn khách hàng đăng nhập vào hệ thống OmniGym cho đến khi được mở khóa lại.
- **Ô nhập lý do khóa tài khoản:**
  - Hiển thị khi khóa tài khoản để Admin nhập lý do vi phạm (tùy chọn, tối đa 255 ký tự). Lý do này được lưu trực tiếp vào cơ sở dữ liệu (`accounts.lock_reason`) và hiển thị ngay trên bảng quản lý cũng như thông báo cho người dùng khi đăng nhập.
- **Nút hành động (Footer Actions):**
  - Nút **Huỷ**: Đóng hộp thoại mà không thực hiện thay đổi.
  - Nút **Khoá tài khoản** (màu đỏ nổi bật) hoặc **Mở khoá tài khoản** (màu xanh ngọc nổi bật) kèm hiệu ứng quay spinner (`Loader2`) khi đang xử lý.

- **Nút & Hộp thoại xem lý do khóa (ViewLockReasonModal):**
  - Tại cột **Trạng thái**, khi tài khoản mang trạng thái `Đã khóa`, xuất hiện nút bấm nhỏ nổi bật: **[ ⚠️ Xem lý do ]**.
  - Khi Admin bấm vào nút, hệ thống hiển thị modal pop-up `ViewLockReasonModal` trình bày chi tiết hồ sơ tài khoản (họ tên, mã hội viên, email) và khung viền đỏ chứa chính xác nội dung lý do vi phạm đã được lưu trong cơ sở dữ liệu (`accounts.lock_reason`).

---

## 3.60.2.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID String | Required, Path Param | Mã định danh duy nhất của tài khoản khách hàng |
| `status` | String Enum | Optional, Giá trị: `ACTIVE`, `LOCKED` | Trạng thái mới của tài khoản. Tự động đảo cờ nếu bỏ trống |
| `reason` | String | Optional, Max: 255 ký tự | Lý do thực hiện khóa tài khoản (lưu vào `accounts.lock_reason`) |

### Output Data

| Data Name | Type | Format/Example | Description |
| :--- | :--- | :--- | :--- |
| `statusCode` | Integer | `200` | Mã trạng thái phản hồi HTTP |
| `message` | String | `"Khóa tài khoản khách hàng thành công."` | Thông báo kết quả thực thi |
| `data.id` | UUID String | `"550e8400-e29b-41d4-a716-446655440000"` | ID của tài khoản khách hàng |
| `data.fullName` | String | `"Trần Duy Khang"` | Họ và tên khách hàng |
| `data.status` | String Enum | `"LOCKED"` | Trạng thái tài khoản sau khi cập nhật |
| `data.lockReason` | String | `"Vi phạm quy định nội quy phòng tập"` | Lý do khóa lưu trong DB |

---

## 3.60.2.4 Business Rules & Processing Logic

1. **BR-083: Chặn / Khôi phục quyền đăng nhập:**
   - Khi tài khoản mang trạng thái `LOCKED`, API đăng nhập (`AuthService.login` và `AuthService.googleLogin`) sẽ từ chối xác thực và trả về thông báo lỗi *"Tài khoản của bạn đã bị khóa hoặc vô hiệu hóa"*.
   - Khóa Refresh Token trong Redis bị xóa ngay tại thời điểm Admin nhấn Khóa, vô hiệu hóa khả năng cấp mới Access Token của phiên hiện tại.
2. **Ngăn chặn tự khóa (Self-Lock Prevention - EX-02):**
   - Admin không thể tự khóa chính tài khoản của mình.
3. **Cập nhật giao diện lạc quan (Optimistic UI Update):**
   - Bảng dữ liệu tại Frontend cập nhật huy hiệu trạng thái và số liệu thống kê KPI ngay khi Admin nhấn xác nhận, mang lại trải nghiệm phản hồi mượt mà và không giật lag.
