# 3.58.4 Function: Process Refund Payment (Admin)

## 3.58.4.1 Function Description

- **Interface:** Admin Management Portal - Refund Request Audit Dossier (`/admin/payments?tab=refunds`)
- **Data Processing Overview:**
  - Admin mở hộp thoại thẩm định chi tiết đơn hoàn tiền `RefundDetailModal`.
  - Hệ thống kiểm tra vai trò người dùng: Nếu người dùng là `ADMIN` hoặc `SYSTEM_ADMIN` và đơn đang ở trạng thái `APPROVED`, giao diện mở cụm điều khiển giải ngân cấp 2 (Tier 2 Admin Disbursement) và các nút hành động tương ứng tại Footer.
  - Admin có thể nhấn nút "View VietQR" hoặc "VietQR Payout" để kích hoạt hộp thoại `VietQrModal`, hiển thị mã VietQR tiêu chuẩn Napas 24/7 với đầy đủ thông tin số tài khoản, tên người nhận, ngân hàng, số tiền hoàn và nội dung chuyển khoản tự động.
  - Khi thực hiện giải ngân thành công: Admin nhập mã tham chiếu chuyển khoản ngân hàng (`bankRef`, bắt buộc $\ge 3$ ký tự) và ghi chú nội bộ (tùy chọn), sau đó bấm "Disburse Payout".
  - Khi từ chối giải ngân: Admin nhập lý do từ chối chi trả (`rejectionReason`, bắt buộc $\ge 10$ ký tự), sau đó bấm "Reject Payout".
  - Client gửi yêu cầu HTTP `POST /api/payments/refund-requests/:id/process` kèm Bearer Token JWT.
  - Backend NestJS xác thực phân quyền `SYSTEM_ADMIN` / `ADMIN`, kiểm tra đơn tồn tại và đảm bảo trạng thái hiện tại là `APPROVED`.
  - Khi giải ngân (`action === "PROCESS"`): Backend mở transaction nguyên tử đồng thời cập nhật:
    - Bảng `refund_requests`: chuyển `status = PROCESSED`, ghi nhận `admin_id`, `bank_ref`, `processed_at`, `manager_note`.
    - Bảng `customer_packages`: chuyển hợp đồng gói tập sang `status = CANCELLED`.
    - Bảng `payment_transactions`: cập nhật hóa đơn thanh toán sang `status = REFUNDED` kèm lý do đối soát.
  - Khi từ chối (`action === "REJECT"`): Backend cập nhật bản ghi `refund_requests` sang `status = REJECTED` kèm `admin_id`, `processed_at`, `rejection_reason`.
  - Backend trả về dữ liệu hồ sơ đã cập nhật. Giao diện hiển thị thông báo toast thành công và tự động làm mới bảng danh sách `RefundsTab`.

---

## 3.58.4.2 Screen Layout

_Figure 58.4: Admin Disbursement Controls & VietQR Quick Payout Modal_

Giao diện bao gồm cụm điều khiển giải ngân cấp 2 trên hộp thoại hồ sơ `RefundDetailModal` và popup thanh toán nhanh `VietQrModal`:

- **Beneficiary Bank Account Card (Thẻ thông tin thụ hưởng):**
  - **VietQR Payout Button:** Nút bấm màu xanh Emerald với icon mã QR, click để mở popup `VietQrModal`.
  - **Bank Name:** Tên ngân hàng nhận tiền.
  - **Account Number:** Số tài khoản ngân hàng, kèm nút sao chép nhanh (Copy icon).
  - **Account Holder:** Họ và tên chủ tài khoản thụ hưởng viết in hoa.
- **VietQR Quick Payout Modal (Hộp thoại mã VietQR NAPAS 24/7):**
  - **QR Code Image:** Ảnh mã QR chuẩn NAPAS 24/7 được sinh tự động theo quy chuẩn VietQR Quick Link API.
  - **Payment Info Cards:** Tóm tắt Ngân hàng thụ hưởng, Số tài khoản (kèm nút sao chép), Tên chủ tài khoản, Số tiền giải ngân ròng, và Nội dung chuyển khoản chuẩn (kèm nút sao chép).
  - **Open QR in New Tab Link:** Liên kết mở ảnh QR kích thước lớn ở tab mới.
  - **Done Button:** Nút đóng hộp thoại mã QR.
- **Admin Disbursement Inputs (Khi người dùng là ADMIN xem đơn PENDING hoặc APPROVED):**
  - **Bank Reference Code Input:** Ô nhập mã giao dịch ngân hàng / mã biên lai chuyển khoản (bắt buộc khi giải ngân, ký hiệu hoa thị đỏ `*`, định dạng font monospace).
  - **Note / Rejection Reason Textarea:** Ô nhập ghi chú nghiệp vụ giải ngân (tùy chọn) hoặc lý do từ chối chi trả (bắt buộc $\ge 10$ ký tự khi từ chối).
- **Action Buttons in Footer (Khi người dùng là ADMIN):**
  - **Reject Button (Màu đỏ viền):** Icon `XCircle`, chữ "Reject", dùng để từ chối giải ngân tiền hoàn.
  - **Disburse Payout Button (Màu xanh Emerald):** Icon `CheckCircle2`, chữ "Disburse Payout", bấm vào để xác nhận đã giải ngân chuyển khoản thành công.
- **Awaiting Disbursement Notice (Khi status là APPROVED và Actor là MANAGER):**
  - Hộp thông báo màu vàng nhạt hiển thị dòng chữ: "This refund request has been pre-approved and is awaiting Admin disbursement (Tier 2 payout)."

---

## 3.58.4.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID (string) | Khóa chính của đơn hoàn tiền trên đường dẫn URL (`/api/payments/refund-requests/:id/process`) |
| `action` | Enum | Quyết định giải ngân của Admin: `"PROCESS"` (Đã giải ngân) hoặc `"REJECT"` (Từ chối chi trả) |
| `bankRef` | String (Conditional) | Mã giao dịch / mã tham chiếu chuyển khoản ngân hàng (Bắt buộc nếu `action === "PROCESS"`) |
| `rejectionReason` | String (Conditional) | Lý do từ chối giải ngân chi trả (Bắt buộc nếu `action === "REJECT"`) |
| `adminNote` | String (Optional) | Ghi chú nội bộ nghiệp vụ giải ngân của Admin |

### Validation Rules

- **Xác thực phân quyền:** Bắt buộc JWT token hợp lệ thuộc vai trò `SYSTEM_ADMIN` hoặc `ADMIN`. Quản lý (`MANAGER`) hoặc Lễ tân (`STAFF`) không có quyền thực thi endpoint này.
- **Tham số `action`:** Bắt buộc (`@IsNotEmpty`), giá trị phải là `"PROCESS"` hoặc `"REJECT"` (`@IsEnum`).
- **Tham số `bankRef`:**
  - Nếu `action === "PROCESS"`: Bắt buộc nhập (`@ValidateIf`), độ dài từ 3 đến 100 ký tự (`@MinLength(3)`, `@MaxLength(100)`).
  - Nếu `action === "REJECT"`: Không áp dụng.
- **Tham số `rejectionReason`:**
  - Nếu `action === "REJECT"`: Bắt buộc nhập (`@ValidateIf`), độ dài từ 10 đến 1000 ký tự (`@MinLength(10)`, `@MaxLength(1000)`).
  - Nếu `action === "PROCESS"`: Không áp dụng.
- **Tham số `adminNote`:** Tùy chọn, độ dài tối đa 1000 ký tự (`@MaxLength(1000)`).
- **Quy tắc trạng thái (State Machine):** Đơn hoàn tiền bắt buộc phải đang ở trạng thái `APPROVED` (Quản lý đã duyệt sơ bộ) hoặc `PENDING` (Admin trực tiếp xử lý giải ngân cấp tốc). Nếu đơn đã ở trạng thái `PROCESSED` hoặc `REJECTED`, hệ thống chặn thao tác và trả về lỗi `400 Bad Request`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID | Khóa chính của đơn hoàn tiền |
| `refundCode` | String | Mã tham chiếu đơn hoàn tiền (`RF-YYMMDD-XXXX`) |
| `status` | Enum | Trạng thái mới: `PROCESSED` hoặc `REJECTED` |
| `bankRef` | String? | Mã tham chiếu giao dịch ngân hàng đã ghi nhận |
| `managerNote` | String? | Toàn bộ chuỗi ghi chú thẩm định bao gồm cả `[Admin Note]` |
| `rejectionReason` | String? | Lý do từ chối chi trả (nếu trạng thái là `REJECTED`) |
| `processedAt` | DateTime | Thời điểm hoàn tất giải ngân hoặc từ chối chi trả |
| `isResubmittable` | Boolean | Cờ nộp lại đơn (False đối với đơn đã PROCESSED) |
