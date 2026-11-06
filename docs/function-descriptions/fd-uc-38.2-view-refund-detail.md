# 3.38.2 Function: View Refund Status & Detail (Customer)

## 3.38.2.1 Function Description

- **Interface:** Customer Web Portal - Purchased Packages & Transactions Tab (`/profile?tab=transactions`)
- **Data Processing Overview:**
  - Client hiển thị danh sách các gói tập đã mua kèm theo trạng thái đơn hoàn tiền nếu có (`PENDING`, `APPROVED`, `REJECTED`, `PROCESSED`).
  - Khi người dùng nhấn vào huy hiệu trạng thái hoàn tiền hoặc nút "View Details", modal chi tiết `ViewRefundModal` mở ra.
  - Client đọc dữ liệu `refundRequest` được liên kết từ đối tượng gói tập (hoặc gửi request `GET /api/payments/refund-requests/:id`).
  - Hệ thống kiểm tra quyền sở hữu (`customerId` trùng khớp với token xác thực JWT).
  - Giao diện hiển thị thanh tiến trình 3 bước (Submitted $\rightarrow$ Manager Review $\rightarrow$ Admin Disbursement), chi tiết tài chính, thông tin tài khoản ngân hàng và xem ảnh minh chứng bất khả kháng.
  - Trường hợp đơn bị từ chối (`REJECTED`), hiển thị lý do từ chối của ban quản lý và mở tùy chọn nộp lại đơn nếu còn trong hạn 30 ngày.

## 3.38.2.2 Screen Layout

_Figure 38.2: View Refund Status & Detail Modal_

Giao diện là một hộp thoại Modal (`ViewRefundModal`) nổi trên màn hình Lịch sử gói tập, hiển thị trực quan tiến trình hoàn tiền gồm 4 phân khu chính:

- **Refund Code & Header Tag:** Tiêu đề hộp thoại kèm mã hoàn tiền định dạng `RF-YYMMDD-XXXX` và huy hiệu trạng thái (Màu vàng: Chờ duyệt; Màu xanh lam: Quản lý đã duyệt; Màu xanh lá: Đã giải ngân thành công; Màu đỏ: Bị từ chối).
- **Process Stepper / Timeline:** Thanh tiến trình trực quan hóa 3 giai đoạn:
  1. *Request Submitted:* Đã gửi đơn thành công kèm thời gian nộp.
  2. *Manager Audit:* Quản lý thẩm định và phê duyệt sơ bộ (hiển thị trạng thái Pending, Approved hoặc Rejected).
  3. *Payment Disbursement:* Admin thực hiện lệnh chi tiền ngân hàng (hiển thị mã tham chiếu ngân hàng `bankRef` khi hoàn tất).
- **Financial Breakdown Card:** Thẻ tóm tắt dòng tiền hoàn trả:
  - Giá mua ban đầu của gói tập (`originalAmount`).
  - Khấu trừ 15% phí hành chính quản trị hợp đồng (`adminFeeAmount`).
  - Số tiền hoàn trả thực tế vào tài khoản (`refundAmount`).
- **Bank Information Box:** Khối hiển thị thông tin nhận tiền gồm: Tên ngân hàng, Số tài khoản thụ hưởng, Tên chủ tài khoản.
- **Supporting Evidence & Reason:** Khung hiển thị lý do bất khả kháng và ảnh minh chứng đã đính kèm (có nút mở xem ảnh phóng to / tài liệu đính kèm).
- **Rejection Notice (Hiển thị có điều kiện khi trạng thái là REJECTED):** Khung cảnh báo màu đỏ thể hiện lý do từ chối cụ thể do Quản lý nhập và thời gian từ chối.
- **Resubmit Button (Hiển thị có điều kiện khi bị từ chối và còn hạn $\le$ 30 ngày):** Nút mở lại cửa sổ nộp đơn hoàn tiền mới.
- **Close Button:** Nút đóng hộp thoại chi tiết.

## 3.38.2.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `refundId` | UUID (string) | Mã định danh duy nhất của đơn hoàn tiền cần xem chi tiết |

### Validation Rules

- Xác thực phiên làm việc: Token JWT hợp lệ thuộc vai trò `CUSTOMER`.
- Xác thực quyền sở hữu dữ liệu: Trường `customerId` của bản ghi `RefundRequest` phải trùng khớp tuyệt đối với `userId` trong JWT token của khách hàng.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID (string) | Khóa chính của đơn hoàn tiền |
| `refundCode` | String | Mã định danh đơn hoàn tiền độc nhất (`RF-YYMMDD-XXXX`) |
| `status` | Enum | Trạng thái hiện tại: `PENDING`, `APPROVED`, `REJECTED`, `PROCESSED` |
| `originalAmount` | Number | Giá mua ban đầu của gói tập (VND) |
| `adminFeeAmount` | Number | Khoản khấu trừ 15% phí hành chính quản trị (VND) |
| `refundAmount` | Number | Số tiền thực nhận sau khấu trừ (VND) |
| `reason` | String | Lý do bất khả kháng đã nộp |
| `proofUrl` | String (URL / Base64) | Đường dẫn tài liệu hoặc ảnh minh chứng bất khả kháng (nếu có) |
| `bankName` | String | Tên ngân hàng nhận tiền hoàn |
| `bankAccountNumber` | String | Số tài khoản ngân hàng thụ hưởng |
| `bankAccountHolder` | String | Tên chủ tài khoản ngân hàng thụ hưởng |
| `managerNote` | String (Nullable) | Ghi chú nội bộ của Quản lý |
| `rejectionReason` | String (Nullable) | Lý do từ chối hoàn tiền của Quản lý khi đơn bị từ chối |
| `reviewedAt` | DateTime (Nullable) | Thời điểm Quản lý thực hiện phê duyệt sơ bộ hoặc từ chối |
| `bankRef` | String (Nullable) | Mã giao dịch ngân hàng do Admin nhập khi giải ngân thành công |
| `processedAt` | DateTime (Nullable) | Thời điểm Admin hoàn tất giải ngân tiền cho khách hàng |
| `createdAt` | DateTime | Thời điểm khách hàng nộp đơn |
| `packageName` | String | Tên gói dịch vụ đã đề nghị hoàn tiền |
| `packageType` | Enum | Loại gói dịch vụ (`MEMBERSHIP` hoặc `PT`) |
| `isResubmittable` | Boolean | Cờ báo hiệu khách hàng có được phép nộp lại đơn mới hay không (True nếu REJECTED và còn trong hạn 30 ngày) |
