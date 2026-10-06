# 3.60.2 Function: Lock/Unlock Account

## 3.60.2.1 Function Description

- **Interface:** Web Page (/admin/customers) — Customer Management Screen (CustomerStatusModal dialog)
- **Data Processing Overview:**
  - Receive account identifier parameter (`id`) from route URL and status/reason payload from request body.
  - Verify admin credentials and check self-lock restriction (prevent admin from locking their own account).
  - Verify customer account existence in the database; return 404 Not Found if missing.
  - Update account status (`ACTIVE` or `LOCKED`) and record lock reason (`lock_reason`) in PostgreSQL.
  - Invalidate user session and active refresh tokens upon locking to prevent subsequent access.
  - Return HTTP 200 OK response confirming updated account status and reason.

---

## 3.60.2.2 Screen Layout

*Figure 60.2: Lock/Unlock Account Confirmation Modal Screen*

- **Header Panel:**
  - Tiêu đề modal: *"Khoá tài khoản khách hàng (LOCKED)?"* (kèm icon ổ khóa đỏ `Lock`) hoặc *"Mở khoá tài khoản (ACTIVE)?"* (kèm icon mở khóa xanh ngọc `Unlock`).
  - Nút đóng (`X`).
- **Account Summary Card:** Thẻ hiển thị avatar đại diện (hoặc 2 chữ cái viết tắt), Họ và tên đầy đủ (`customer.fullName`), Mã hội viên và Email (`{customerCode} • {email}`).
- **Warning Notice Paragraph:**
  - Khi khóa: *"Tài khoản của khách hàng {fullName} sẽ bị tạm khoá. Khách hàng sẽ không thể đăng nhập vào hệ thống OmniGym cho đến khi được mở khoá lại."*.
  - Khi mở khóa: *"Tài khoản của khách hàng {fullName} sẽ được mở khoá. Khách hàng có thể đăng nhập tiếp tục sử dụng dịch vụ bình thường."*.
- **Reason Input Box (Chỉ hiển thị khi khóa):**
  - Nhãn: Icon `AlertCircle` kèm nhãn *"Lý do khóa tài khoản (lưu vào hệ thống)"*.
  - Ô nhập lý do: Placeholder *"Ví dụ: Vi phạm quy định nội quy phòng tập..."*, tối đa 255 ký tự.
- **Footer Actions:** Nút **"Huỷ"** (Cancel) và nút **"Khoá tài khoản"** (màu đỏ) hoặc **"Mở khoá tài khoản"** (màu xanh ngọc) kèm spinner xoay khi đang xử lý.
- **View Lock Reason Modal (Hộp thoại xem lý do):** Khi tài khoản ở trạng thái `Đã khóa`, nút **[Xem lý do]** trên bảng cho phép mở modal `ViewLockReasonModal` hiển thị thông tin tài khoản và khung viền đỏ chứa chính xác nội dung lý do vi phạm đã lưu trong cơ sở dữ liệu (`accounts.lock_reason`).

---

## 3.60.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của tài khoản khách hàng (route parameter, UUID) |
| `status` | Trạng thái mới: `ACTIVE` hoặc `LOCKED` (request body, optional) |
| `reason` | Lý do thực hiện khóa tài khoản, tối đa 255 ký tự (request body, optional) |

### Validation Rules

- `id`: Bắt buộc hợp lệ và phải tồn tại trong cơ sở dữ liệu. Lỗi: 404 Not Found — *"Không tìm thấy tài khoản khách hàng với mã định danh \"{id}\".*".
- Self-lock prevention: ID tài khoản mục tiêu không được trùng với ID của Quản trị viên đang thực hiện. Lỗi: 400 Bad Request — *"Không thể tự khóa tài khoản của chính mình."*.
- `status`: Nếu được cung cấp, phải thuộc tập hợp `['ACTIVE', 'LOCKED']`. Lỗi: 400 Bad Request — *"Trạng thái tài khoản phải là ACTIVE hoặc LOCKED."*.
- `reason`: Chuỗi văn bản tối đa 255 ký tự. Lỗi: 400 Bad Request — *"Lý do khóa không được vượt quá 255 ký tự."*.
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `SYSTEM_ADMIN` hoặc `ADMIN`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Cập nhật trạng thái tài khoản khách hàng thành công."* |
| `data.id` | Mã định danh khách hàng (UUID) |
| `data.fullName` | Họ và tên khách hàng |
| `data.status` | Trạng thái tài khoản mới (`ACTIVE` / `LOCKED`) |
| `data.lockReason` | Lý do khóa lưu trong hệ thống |
