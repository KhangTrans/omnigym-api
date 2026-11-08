# 3.58.2 Function: View Refund Request Detail (Manager)

## 3.58.2.1 Function Description

- **Interface:** Manager & Admin Portal - Refund Requests Management (`/admin/payments?tab=refunds`)
- **Data Processing Overview:**
  - Quản lý nhấn vào nút "Review" hoặc "Details" tại bất kỳ dòng nào trong bảng danh sách đơn hoàn tiền (`RefundsTab`).
  - Hộp thoại hồ sơ thẩm định đối soát `RefundDetailModal` mở ra và gửi yêu cầu `GET /api/payments/refund-requests/:id`.
  - Backend NestJS xác thực vai trò `MANAGER` hoặc `ADMIN`.
  - Backend nạp bản ghi đơn hoàn tiền từ bảng `refund_requests`, truy vấn thông tin hội viên (`Customer`), tài khoản (`accounts`), hợp đồng gói tập (`customer_packages`), hóa đơn thanh toán gốc (`payment_transactions`) và số ca tập thực tế (`workout_sessions`).
  - Backend tự động tính toán các tiêu chí đối soát: số ngày từ lúc thanh toán (`daysSincePurchase`), số buổi đã tập (`usedSessions`), số lượt check-in (`workoutSessionsCount`), kiểm tra trong hạn 30 ngày (`BR-063`) và cờ vượt qua đối soát (`isAuditPassed`).
  - Giao diện hiển thị đầy đủ thẻ hồ sơ thẩm định: Thẻ đối soát điều kiện tự động (Checklist), tóm tắt hội viên và gói tập, bảng khấu trừ tài chính 15% (`BR-064`), thông tin tài khoản ngân hàng thụ hưởng (có nút Copy), văn bản giải trình lý do của khách hàng và xem phóng to ảnh minh chứng bất khả kháng (Lightbox).

## 3.58.2.2 Screen Layout

_Figure 58.2: Manager Refund Request Audit & Detail Modal_

Giao diện là một hộp thoại Dialog modal chuyên nghiệp, bố cục chia thành 6 phân khu đối soát rõ ràng:

- **Modal Header & Code Tag:** Mã hoàn tiền `RF-YYMMDD-XXXX` (font monospace nổi bật), huy hiệu trạng thái có màu sắc và icon nhận diện (`PENDING`, `APPROVED`, `PROCESSED`, `REJECTED`), thời điểm hội viên gửi đơn.
- **Audit Verification Checklist (Thẻ đối soát điều kiện tự động):**
  - Tiêu chí 1: *30-Day Purchase Window (BR-063):* Hiển thị số ngày đã trôi qua kể từ ngày mua. Đánh dấu tích xanh nếu $\le 30$ ngày, cảnh báo đỏ nếu quá hạn.
  - Tiêu chí 2: *Unused Package Condition:* Hiển thị số buổi PT đã tập (`usedSessions / totalSessions`) hoặc số lần check-in tập luyện. Đánh dấu tích xanh nếu hoàn toàn bằng 0, cảnh báo đỏ nếu đã có dữ liệu sử dụng.
  - Huy hiệu kết luận: `Passed All Rules` (Xanh lá) hoặc `Requires Verification` (Vàng/Đỏ).
- **Member Profile & Package Summary:**
  - Khối hội viên: Họ tên, Mã khách hàng (`CUS-`), Số điện thoại, Email.
  - Khối gói tập: Tên gói, Phân loại (`1:1 PT` hoặc `Membership`), Ngày mua ban đầu.
- **Financial Settlement Card (Bảng khấu trừ dòng tiền BR-064):**
  - Giá mua thực tế ban đầu (`originalAmount`).
  - Khoản khấu trừ 15% phí quản lý và vận hành hợp đồng (`adminFeeAmount`).
  - Số tiền thực nhận hoàn về tài khoản khách hàng (`refundAmount`, in đậm nổi bật màu xanh).
- **Beneficiary Bank Account Box:**
  - Tên ngân hàng thụ hưởng.
  - Số tài khoản ngân hàng (kèm nút Copy một chạm).
  - Họ và tên chủ tài khoản thụ hưởng (in hoa, kèm nút Copy).
- **Customer Statement & Supporting Evidence:**
  - Đoạn văn giải trình hoàn cảnh bất khả kháng của hội viên.
  - Khung xem trước tài liệu/ảnh minh chứng đính kèm (chỉ định bác sĩ, giấy công tác...), cho phép click để phóng to toàn màn hình (Lightbox viewer).
- **Review & Audit History (Hiển thị khi đơn đã qua xử lý):**
  - Lý do từ chối cụ thể nếu đơn bị `REJECTED`.
  - Ghi chú nội bộ của Quản lý nếu có (`managerNote`).
  - Mã tham chiếu ngân hàng `bankRef` và thời điểm chi trả nếu đơn đã `PROCESSED`.
- **Close Button:** Nút đóng hộp thoại đối soát.

## 3.58.2.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID (string) | Khóa chính của đơn hoàn tiền cần xem chi tiết đối soát |

### Validation Rules

- Bắt buộc người dùng có phiên JWT hợp lệ thuộc vai trò `MANAGER` hoặc `ADMIN`.
- ID đơn hoàn tiền phải là chuỗi UUID v4 hợp lệ.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID | Khóa chính đơn hoàn tiền |
| `refundCode` | String | Mã đơn chuẩn hóa (`RF-YYMMDD-XXXX`) |
| `customerId` | UUID | Khóa chính của khách hàng |
| `customerName` | String | Họ và tên khách hàng |
| `customerCode` | String | Mã số hội viên (`CUS-XXXX`) |
| `customerPhone` | String? | Số điện thoại liên hệ |
| `customerEmail` | String? | Email tài khoản của hội viên |
| `packageName` | String | Tên gói dịch vụ yêu cầu hoàn tiền |
| `packageType` | Enum | Loại gói (`MEMBERSHIP` hoặc `PT`) |
| `originalAmount` | Number | Giá mua ban đầu của gói tập (VND) |
| `adminFeeAmount` | Number | Số tiền 15% phí hành chính quản trị khấu trừ (VND) |
| `refundAmount` | Number | Số tiền hoàn trả thực tế vào tài khoản (VND) |
| `reason` | String | Lý do bất khả kháng do khách hàng trình bày |
| `proofUrl` | String? | Đường dẫn ảnh/tài liệu minh chứng hoàn cảnh |
| `bankName` | String | Tên ngân hàng thụ hưởng |
| `bankAccountNumber` | String | Số tài khoản ngân hàng nhận tiền |
| `bankAccountHolder` | String | Tên chủ tài khoản nhận tiền |
| `status` | Enum | `PENDING`, `APPROVED`, `REJECTED`, `PROCESSED` |
| `managerNote` | String? | Ghi chú thẩm định nội bộ của Quản lý |
| `rejectionReason` | String? | Lý do từ chối nếu đơn bị từ chối |
| `reviewedAt` | DateTime? | Thời điểm Quản lý xét duyệt sơ bộ |
| `bankRef` | String? | Mã giao dịch ngân hàng do Admin nhập |
| `processedAt` | DateTime? | Thời điểm Admin giải ngân chuyển khoản |
| `createdAt` | DateTime | Thời điểm nộp đơn |
| `purchaseDate` | DateTime? | Ngày thanh toán mua gói ban đầu |
| `daysSincePurchase` | Integer | Số ngày dương lịch tính từ ngày mua đến nay |
| `usedSessions` | Integer | Số buổi tập PT đã hoàn thành |
| `totalSessions` | Integer | Tổng số buổi của gói PT |
| `workoutSessionsCount`| Integer | Số lần check-in tập luyện tại phòng gym |
| `isWithin30Days` | Boolean | Cờ đối soát còn trong hạn 30 ngày (BR-063) |
| `isUnused` | Boolean | Cờ đối soát gói tập hoàn toàn chưa sử dụng |
| `isAuditPassed` | Boolean | Cờ tổng hợp: Thỏa mãn đồng thời cả 2 quy tắc hoàn tiền |
