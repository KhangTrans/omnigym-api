# 3.38.1 Function: Submit Refund Request (Customer)

## 3.38.1.1 Function Description

- **Interface:** Customer Web Portal - Purchased Packages & Transactions Tab (`/profile?tab=transactions`)
- **Data Processing Overview:**
  - Client hiển thị nút "Refund" đối với các gói tập thỏa mãn điều kiện: đã thanh toán (`PAID`/`ACTIVE`), trong vòng 30 ngày từ lúc mua, chưa từng sử dụng buổi nào và chưa có đơn hoàn tiền đang xử lý.
  - Khi người dùng nhấn nút "Refund", modal `SubmitRefundModal` hiển thị tóm tắt chi phí, tự động tính trừ 15% phí hành chính quản lý theo quy định BR-064 và số tiền hoàn dự kiến.
  - Người dùng chọn danh mục lý do bất khả kháng, nhập mô tả chi tiết và cung cấp tài khoản ngân hàng thụ hưởng (Tên ngân hàng, Số tài khoản, Tên chủ tài khoản).
  - Client gửi HTTP POST request tới route proxy `/api/payments/refund-requests`, chuyển tiếp đến Backend NestJS `POST /api/payments/refund-requests`.
  - Backend xác thực token người dùng, kiểm tra gói tập hợp lệ, kiểm tra thời hạn 30 ngày (`BR-063`), kiểm tra số buổi đã tập = 0, kiểm tra trùng lặp yêu cầu hoàn tiền.
  - Backend sinh mã định danh hoàn tiền duy nhất `RF-YYMMDD-XXXX`, tính toán `adminFeeAmount` và `refundAmount`, lưu trữ bản ghi vào bảng `refund_requests` với trạng thái `PENDING`.
  - Backend trả về phản hồi thành công và giao diện tự động cập nhật huy hiệu trạng thái sang "Refund Pending".

## 3.38.1.2 Screen Layout

_Figure 38.1: Submit Refund Request Modal & Purchased Packages Table_

Giao diện gồm bảng lịch sử các gói tập đã mua kèm cột hành động. Khi gói tập đủ điều kiện hoàn tiền, xuất hiện nút "Refund" viền đỏ hồng. Nhấn vào sẽ mở Dialog Modal hiển thị 3 phần: (1) Bảng tóm tắt tài chính và khấu trừ phí, (2) Khung nhập lý do bất khả kháng, (3) Thông tin tài khoản ngân hàng thụ hưởng.

- **Package Summary Box:** Thẻ tóm tắt thông tin gói dịch vụ, giá trị thanh toán gốc, tỷ lệ khấu trừ phí hành chính 15% và số tiền thực nhận ước tính.
- **Primary Reason Category (Dropdown):** Danh sách chọn lý do bất khả kháng định sẵn (Chuyển nơi ở, Bệnh lý/chỉ định y tế, Chấn thương thể thao, Việc đột xuất gia đình, Khác).
- **Detailed Explanation (Textarea):** Ô nhập văn bản chi tiết mô tả hoàn cảnh của hội viên (tối thiểu 10 ký tự, tối đa 1000 ký tự).
- **Beneficiary Bank Name (Select/Input):** Danh sách ngân hàng thương mại Việt Nam (Vietcombank, MB Bank, Techcombank, BIDV, VietinBank, ACB...).
- **Bank Account Number (Input):** Ô nhập số tài khoản ngân hàng thụ hưởng (chỉ nhận số, tối thiểu 6 ký tự).
- **Bank Account Holder (Input):** Ô nhập họ và tên chủ tài khoản thụ hưởng (tự động chuyển thành chữ in hoa không dấu).
- **Cancel Button:** Nút đóng modal và hủy thao tác.
- **Submit Request Button:** Nút xác nhận gửi đơn hoàn tiền lên ban quản lý phòng gym kèm hiệu ứng loading khi đang xử lý.

## 3.38.1.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `cpkgId` | UUID (string) | Định danh duy nhất của gói tập đã mua trong bảng `customer_packages` |
| `reason` | String | Nhóm lý do bất khả kháng kết hợp mô tả chi tiết hoàn cảnh |
| `proofUrl` | String (URL / Base64) | Ảnh hoặc tài liệu minh chứng hoàn cảnh bất khả kháng (Tùy chọn) |
| `bankName` | String | Tên ngân hàng thụ hưởng số tiền hoàn trả |
| `bankAccountNumber` | String | Số tài khoản ngân hàng nhận tiền hoàn |
| `bankAccountHolder` | String | Họ tên đầy đủ của chủ tài khoản nhận tiền (in hoa) |

### Validation Rules

- `cpkgId`: Bắt buộc (`@IsNotEmpty`), định dạng chuẩn UUID (`@IsUUID`).
- `reason`: Bắt buộc (`@IsNotEmpty`), chuỗi văn bản tối thiểu 10 ký tự và tối đa 1000 ký tự (`@MinLength(10)`, `@MaxLength(1000)`).
- `bankName`: Bắt buộc (`@IsNotEmpty`), tối đa 100 ký tự (`@MaxLength(100)`).
- `bankAccountNumber`: Bắt buộc (`@IsNotEmpty`), độ dài từ 6 đến 50 ký tự (`@MinLength(6)`, `@MaxLength(50)`).
- `bankAccountHolder`: Bắt buộc (`@IsNotEmpty`), độ dài từ 3 đến 100 ký tự (`@MinLength(3)`, `@MaxLength(100)`).
- **Quy tắc thời hạn (BR-063):** Ngày nộp đơn không vượt quá 30 ngày dương lịch tính từ thời điểm thanh toán gói dịch vụ.
- **Quy tắc gói tập chưa dùng:** Số buổi tập đã dùng (`usedSessions`) phải bằng 0 đối với gói PT; số lần check-in (`workoutSessionsCount`) phải bằng 0 đối với gói Membership.
- **Quy tắc chống gửi trùng lặp:** Không có bản ghi `RefundRequest` nào của gói này đang ở trạng thái `PENDING` hoặc `APPROVED` / `PROCESSED`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `refundCode` | String | Mã số tham chiếu yêu cầu hoàn tiền độc nhất (định dạng `RF-YYMMDD-XXXX`) |
| `message` | String | Thông báo tiếp nhận thành công đơn hoàn tiền |
| `status` | String | Trạng thái ban đầu của yêu cầu (`PENDING`) |
| `refundAmount` | Number | Số tiền thực nhận sau khi khấu trừ 15% phí hành chính |
| `createdAt` | DateTime | Thời điểm nộp đơn đề nghị hoàn tiền |
