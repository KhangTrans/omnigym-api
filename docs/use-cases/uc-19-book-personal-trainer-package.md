**ID and Name:**  
UC-19 Book Personal Trainer Package

**Created By:**  
MinhNC

**Date Created:**  
2026-10-21

**Primary Actor:**  
Customer

**Secondary Actors:**  
PayOS Payment Gateway

**Description:**  
Enables an authenticated Customer to select, register, and purchase a 1-on-1 Personal Trainer (PT) coaching package online via the PayOS VietQR payment gateway. The customer selects a target PT package bundle and designates a preferred Trainer. Upon successful payment verification, the system provisions the contracted PT sessions, grants gym facility access privileges for the package validity duration, and queues renewal packages sequentially according to active package rules.

**Trigger:**  
Customer clicks the payment checkout button for a selected personal trainer package from the trainer profile or package catalog interface.

**Preconditions:**  
1. Customer has an active authenticated session in the gym management system.
2. The selected PT package exists, is classified under PT type, and is active for purchase.
3. The designated Trainer is active, verified, and has available client capacity (active clients under limit).
4. Customer does not exceed the maximum limit of 2 active concurrent PT packages.

**Postconditions:**  
1. A customer package record is created with ACTIVE status and provisioned with the contracted session balance.
2. A payment transaction record is persisted with PAID status and verified transaction reference.
3. The customer active PT package entitlement is established, enabling booking of workout sessions.
4. If the customer already holds an active membership, validity duration is accumulated or queued sequentially.

**Normal Flow:**  
1. Customer navigates to the personal trainer package checkout screen, selects a PT bundle, chooses a preferred Trainer, and clicks the proceed to payment button.
2. System validates input parameters, verifies package active status, checks the customer concurrent PT package count (maximum 2 packages), and confirms Trainer client capacity.
3. System creates pending customer package and payment transaction records, generating an immutable transaction order code.
4. System invokes the PayOS payment gateway API to register the checkout order and obtain a secure payment link.
5. System stores the gateway payment link reference and redirects Customer to the PayOS VietQR payment interface.
6. Customer scans the VietQR code via banking application and completes fund transfer.
7. PayOS verifies settlement and transmits a real-time webhook callback with payment success status to the system.
8. System validates webhook signature, transitions payment transaction status to PAID, and updates customer package status to ACTIVE.
9. System calculates package validity start and end dates, provisions total and remaining session quotas, and displays payment confirmation to Customer.

**Alternative Flows:**  
- AF-1. Direct Status Invalidation on Cancellation (Step 6):
Customer cancels the checkout transaction on the PayOS interface. PayOS notifies the system of checkout cancellation. System marks the pending transaction as CANCELLED, releases reserved package slots, and redirects Customer back to the package catalog.

**Exceptions:**  
- EX-01. Maximum Active Packages Exceeded (Step 2):
The customer already possesses 2 active PT packages concurrently. System halts checkout and displays an error message informing Customer that a maximum of 2 active packages is permitted.
- EX-02. Trainer Client Capacity Full (Step 2):
The designated Trainer has reached maximum active client capacity. System rejects the checkout request and prompts Customer to select another qualified Trainer or purchase an unassigned package.
- EX-03. Payment Gateway Communication Failure (Step 4):
The external PayOS gateway is unreachable or returns a creation error. System rolls back pending reservations and displays an error alert requesting Customer to retry later.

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
- Security: Payment request generation and webhook callbacks are secured with HMAC-SHA256 signature verification.
- Authorization: Restricted exclusively to authenticated Customer accounts; unauthorized access is denied.
- Data Integrity: Transactions and customer package records are executed within atomic database transactions.
- Notification: System dispatches automated payment receipt and package activation notifications to Customer.

**Assumptions:**  
1. All personal training sessions and facility access rights apply exclusively to the single standalone gym facility.
2. Customer possesses a valid banking application capable of scanning VietQR standards.
