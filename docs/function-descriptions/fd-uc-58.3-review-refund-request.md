# 3.58.3 Function: Review Refund Request (Manager)

## 3.58.3.1 Function Description

- **Interface:** Manager & Admin Portal - Refund Request Audit Dossier (`/admin/payments?tab=refunds`)
- **Data Processing Overview:**
  - Quản lý mở hộp thoại thẩm định chi tiết đơn hoàn tiền `RefundDetailModal`.
  - Nếu đơn có trạng thái `PENDING`, giao diện hiển thị hai nút hành động: "Pre-Approve" và "Decline".
  - Khi Quản lý nhấn "Pre-Approve", mở khung xác nhận kèm ô nhập ghi chú nội bộ (`managerNote`, tùy chọn).
  - Khi Quản lý nhấn "Decline", mở khung yêu cầu nhập lý do từ chối (`rejectionReason`, bắt buộc tối thiểu 10 ký tự).
  - Client gửi yêu cầu HTTP `PATCH /api/payments/refund-requests/:id/review` kèm Bearer Token JWT.
  - Backend NestJS xác thực quyền `MANAGER` hoặc `ADMIN`, kiểm tra đơn tồn tại và đảm bảo trạng thái hiện tại là `PENDING`.
  - Backend cập nhật trạng thái bản ghi trong bảng `refund_requests` sang `APPROVED` hoặc `REJECTED`, đồng thời ghi nhận `mgr_id`, `reviewed_at`, `manager_note`, `rejection_reason`.
  - Backend trả về dữ liệu hồ sơ đã cập nhật. Giao diện hiển thị thông báo toast thành công và tự động làm mới danh sách `RefundsTab`.

## 3.58.3.2 Screen Layout

_Figure 58.3: Review Refund Request Actions inside RefundDetailModal_

Giao diện là cụm điều khiển xét duyệt tích hợp tại thanh Footer và khung tương tác Review Panel trong `RefundDetailModal`:

- **Action Buttons in Footer (Khi status là PENDING):**
  - **Decline Button (Màu đỏ viền):** Icon `XCircle`, chữ "Decline", bấm vào để mở khung từ chối.
  - **Pre-Approve Button (Màu xanh dương/sky):** Icon `CheckCircle2`, chữ "Pre-Approve", bấm vào để mở khung sơ duyệt.
  - **Close Dossier Button:** Nút đóng modal.
- **Review Confirmation Panel (Khung xác nhận hiện có điều kiện trong Modal):**
  - Tiêu đề khung: "Pre-Approve Refund Request" (Màu xanh) hoặc "Decline Refund Request" (Màu đỏ).
  - Dòng mô tả hướng dẫn nghiệp vụ.
  - **Rejection Reason Textarea (Chỉ hiện khi Decline):** Ô nhập văn bản lý do từ chối, kèm nhãn bắt buộc đỏ và bộ đếm ký tự (`length/1000`, cảnh báo nếu $< 10$ ký tự).
  - **Manager Note Textarea:** Ô nhập ghi chú nội bộ lưu chuyển hồ sơ (tùy chọn, tối đa 1000 ký tự).
  - **Action Controls:** Nút "Cancel" để hủy và nút "Confirm Pre-Approval" / "Confirm Decline" kèm hiệu ứng spinner loading khi đang gửi request.

## 3.58.3.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID (string) | Khóa chính của đơn hoàn tiền trên đường dẫn URL (`/api/payments/refund-requests/:id/review`) |
| `action` | Enum | Quyết định xử lý: `"APPROVE"` (Sơ duyệt) hoặc `"REJECT"` (Từ chối) |
| `managerNote` | String (Optional) | Ghi chú thẩm định nội bộ dành cho Quản lý và Admin |
| `rejectionReason` | String (Conditional) | Lý do từ chối chi tiết (Bắt buộc nếu `action === "REJECT"`) |

### Validation Rules

- Xác thực phân quyền: Bắt buộc phiên làm việc JWT hợp lệ với vai trò `MANAGER`, `SYSTEM_ADMIN` hoặc `ADMIN`.
- Tham số `action`: Bắt buộc (`@IsNotEmpty`), giá trị phải là `"APPROVE"` hoặc `"REJECT"`.
- Tham số `rejectionReason`:
  - Nếu `action === "REJECT"`: Bắt buộc nhập (`@ValidateIf`), độ dài từ 10 đến 1000 ký tự (`@MinLength(10)`, `@MaxLength(1000)`).
  - Nếu `action === "APPROVE"`: Không bắt buộc, có thể bỏ trống.
- Tham số `managerNote`: Tùy chọn, tối đa 1000 ký tự (`@MaxLength(1000)`).
- **Quy tắc trạng thái (State Machine):** Đơn hoàn tiền bắt buộc phải đang ở trạng thái `PENDING`. Nếu đơn đã ở trạng thái khác (`APPROVED`, `PROCESSED`, `REJECTED`), hệ thống chặn thao tác và trả về lỗi `400 Bad Request`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID | Khóa chính của đơn hoàn tiền |
| `refundCode` | String | Mã tham chiếu đơn (`RF-YYMMDD-XXXX`) |
| `status` | Enum | Trạng thái mới: `APPROVED` hoặc `REJECTED` |
| `managerNote` | String? | Ghi chú thẩm định nội bộ đã lưu |
| `rejectionReason` | String? | Lý do từ chối đã lưu (nếu REJECTED) |
| `reviewedAt` | DateTime | Thời điểm hoàn tất xét duyệt sơ bộ |
| `isResubmittable` | Boolean | Cờ cho phép hội viên nộp lại đơn (True nếu REJECTED và còn hạn $\le 30$ ngày) |
