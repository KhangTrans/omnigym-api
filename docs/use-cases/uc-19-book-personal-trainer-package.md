**ID and Name:**  
UC-19 Book Personal Trainer Package

**Created By:**  
Duy Khang / OmniGym Team

**Date Created:**  
2026-10-13

**Primary Actor:**  
Customer

**Secondary Actors:**  
PayOS Payment Gateway

**Description:**  
Allows an authenticated customer to select and purchase a Personal Trainer package (PT Package with 10, 20, 30 sessions...) assigned to a specific Personal Trainer online via PayOS payment gateway (VietQR/Banking). Upon successful payment confirmation, the system activates the customer's PT training contract, sets remaining training sessions, grants gym facility access privileges (BR-101), and automatically extends the overall membership access duration if the customer already possesses an active membership package (BR-102).

**Trigger:**  
Customer clicks "Đăng ký thuê HLV" / "Mua gói PT" on the trainer profile page (UC-06) or package selection screen, selects a PT package, and confirms checkout.

**Preconditions:**  
1. Customer has an active, authenticated session (role: CUSTOMER).
2. The selected PT package exists, is of type `PT`, and is active for sale (`isActive = true`).
3. The designated Personal Trainer exists, is in `APPROVED` and `ACTIVE` status, and has not exceeded their active client capacity limit (`active_clients < max_active_clients`) according to BR-097 and BR-098.

**Postconditions:**  
1. A pending customer package record (`customer_packages`) with `trn_id = trainerId`, `total_sessions = pkg.totalSessions`, and a corresponding `payment_transactions` record are created.
2. A payment link with VietQR is generated via PayOS.
3. Upon payment success (via PayOS webhook or return redirect), the customer package status is updated to `ACTIVE`, and the transaction status is updated to `PAID`.
4. The customer package's `total_sessions` and `remaining_sessions` are set to `pkg.totalSessions`.
5. If the customer currently has an active membership package, the end date is accumulated and appended to the active membership expiration date (BR-102).

**Normal Flow:**  
1. Customer navigates to the Personal Trainer profile (`/huan-luyen-vien/[id]`) or PT packages catalog.
2. Customer reviews trainer credentials, rating, availability, and selects a desired PT training bundle (10, 20, 30 sessions).
3. Customer clicks "Mua gói PT" / "Tiến hành thanh toán".
4. System validates customer session, package eligibility, designated trainer availability, and trainer capacity limit (BR-097, BR-098).
5. System creates an order record in `customer_packages` with status `PENDING`, assigned `trn_id`, and a corresponding `payment_transactions` record with status `PENDING`.
6. System requests PayOS API to generate a checkout payment link with a unique numeric `orderCode`.
7. System redirects customer to the PayOS checkout gateway displaying VietQR code and banking transfer details.
8. Customer completes the bank transfer using mobile banking.
9. PayOS sends a webhook notification with cryptographic signature to the backend.
10. System verifies webhook signature, marks `payment_transactions` as `PAID`, activates `customer_packages` to `ACTIVE`, sets remaining sessions, and calculates `end_date` (accumulating with any active membership contract per BR-102).
11. Customer is redirected back to the success page (`/payment/success`) showing order details, assigned trainer, and remaining sessions.

**Alternative Flows:**  
- AF-1. User Not Logged In (Step 3): If customer is not authenticated, system prompts customer to log in or register before completing the checkout.
- AF-2. Direct Status Verification (Step 11): When customer lands on the success page, if webhook has not arrived yet, frontend queries status endpoint to synchronize and confirm payment in real-time.

**Exceptions:**  
- EX-01. Package Inactive or Not Found (Step 4): Package was deactivated or deleted. System rejects checkout and notifies customer.
- EX-02. Trainer Reached Maximum Capacity (Step 4): Designated trainer has reached maximum concurrent active clients quota (BR-097, BR-098). System rejects checkout and notifies customer: "Huấn luyện viên hiện đã đạt giới hạn học viên tối đa, vui lòng chọn Huấn luyện viên khác."
- EX-03. Payment Cancellation or Failure (Step 8): Customer cancels payment or timeout expires on PayOS. Transaction remains `PENDING` or marked `CANCELLED`.
- EX-04. Invalid Webhook Signature (Step 10): System detects altered or unauthorized webhook data. Webhook request is rejected with 400 Bad Request.

**Priority:**  
High

**Frequency of Use:**  
Frequent

**Business Rules:**  
- **BR-025 (Concurrent Package Limit):** Ràng buộc tối đa 2 hợp đồng gói tập cùng phân hạng còn hiệu lực đồng thời.  
- **BR-026 (PT Session Bundles):** PT packages are sold in session bundles (10, 20, 30 sessions) with explicit maximum validity windows.  
- **BR-028 (Electronic Receipt):** Hóa đơn điện tử duy nhất và giao dịch tài chính bất biến.  
- **BR-029 (Payment Gateway Webhook):** Tiếp nhận và xác thực thông báo giao dịch an toàn qua webhook IPN PayOS.  
- **BR-030 (15-Minute Timeout):** Tự động hủy đơn hàng và giải phóng giữ chỗ nếu không thanh toán sau 15 phút.  
- **BR-096 (Schedule Compatibility Check):** Tự động đối chiếu lịch rảnh học viên với lịch HLV; cảnh báo nếu số khung giờ tương thích < 2 buổi/tuần.  
- **BR-097 (Trainer Active Client Limit):** Hạn mức số lượng học viên kèm cặp đồng thời theo cấp bậc HLV (Junior: 10, Senior: 14, Master: 18).  
- **BR-098 (Fully Booked Status):** Tự động chuyển HLV sang FULLY_BOOKED và khóa nút đăng ký mua gói khi đã đạt công suất tối đa.  
- **BR-101 (Package Entitlement):** Gói PT mặc định bao gồm quyền vào phòng gym và sử dụng tiện ích (Membership Access) trong suốt thời hạn gói.  
- **BR-102 (Package Extension):** Tự động cộng dồn thời hạn sử dụng nối tiếp nếu hội viên đang có thẻ hội viên còn hiệu lực.

**Other Information:**  
- Security: Transaction integrity guaranteed via PayOS checksum signature (`PAYOS_CHECKSUM_KEY`).
- Notification: System logs transaction and displays real-time confirmation on frontend.
