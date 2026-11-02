**ID and Name:**  
UC-18 Purchase Membership Package

**Created By:**  
Duy Khang / OmniGym Team

**Date Created:**  
2026-10-05

**Primary Actor:**  
Customer

**Secondary Actors:**  
PayOS Payment Gateway

**Description:**  
Allows an authenticated customer to select and purchase a membership package online via PayOS payment gateway (VietQR/Banking). Upon successful payment confirmation, the system activates the customer's gym membership contract and logs the transaction.

**Trigger:**  
Customer clicks "Đăng ký mua gói ngay" / "Tiến hành thanh toán" on the package detail or checkout interface.

**Preconditions:**  
1. Customer has an active, authenticated session (role: CUSTOMER).
2. The selected membership package exists, is of type MEMBERSHIP, and is active for sale (`isActive = true`).

**Postconditions:**  
1. A pending customer package record (`customer_packages`) and transaction record (`payment_transactions`) are created.
2. A payment link with VietQR is generated via PayOS.
3. Upon payment success (via PayOS webhook or return redirect), the customer package status is updated to `ACTIVE`, and the transaction status is updated to `PAID`.
4. Start date and end date of the membership are activated based on package duration days.

**Normal Flow:**  
1. Customer navigates to the membership package detail page (`/goi-tap/[id]`).
2. Customer clicks "Đăng ký mua gói ngay", reviewing price, duration, and benefits.
3. Customer confirms order and clicks "Tiến hành thanh toán".
4. System validates customer session and package eligibility.
5. System creates an order record in `customer_packages` with status `PENDING` and a corresponding `payment_transactions` record with status `PENDING`.
6. System requests PayOS API to generate a checkout payment link with a unique numeric `orderCode`.
7. System redirects customer to the PayOS checkout gateway displaying VietQR code and banking transfer details.
8. Customer completes the bank transfer using mobile banking.
9. PayOS sends a webhook notification with cryptographic signature to the backend.
10. System verifies webhook signature, marks `payment_transactions` as `PAID`, activates `customer_packages` to `ACTIVE`, and sets `start_date` and `end_date`.
11. Customer is redirected back to the success page (`/payment/success`) showing order details and membership activation status.

**Alternative Flows:**  
- AF-1. User Not Logged In (Step 3): If customer is not authenticated, system prompts customer to log in or register before completing the checkout.
- AF-2. Direct Status Verification (Step 11): When customer lands on the success page, if webhook has not arrived yet, frontend queries status endpoint to synchronize and confirm payment in real-time.

**Exceptions:**  
- EX-01. Package Inactive or Not Found (Step 4): Package was deactivated or deleted. System rejects checkout and notifies customer.
- EX-02. Payment Cancellation or Failure (Step 8): Customer cancels payment or timeout expires on PayOS. PayOS redirects customer to cancellation page (`/payment/cancel`), transaction remains `PENDING` or marked `CANCELLED`.
- EX-03. Invalid Webhook Signature (Step 10): System detects altered or unauthorized webhook data. Webhook request is rejected with 400 Bad Request.

**Priority:**  
High

**Frequency of Use:**  
Frequent

**Business Rules:**  
- **BR-024 (Package Duration):** Membership packages must specify validity duration in days (e.g., 30, 90, 365 days) and service benefits scope.  
- **BR-025 (Concurrent Package Limit):** A Member cannot hold more than 2 active concurrent membership packages of the identical package tier.  
- **BR-028 (Electronic Receipt & Monotonic Numbering):** All financial transactions must generate an immutable, monotonically increasing receipt number and digital invoice.  
- **BR-029 (Payment Gateway & IPN Webhook Verification):** Supported online payment gateway (PayOS / VietQR) must confirm IPN callbacks with cryptographic signature verification.  
- **BR-030 (Order Timeout & Cancellation):** Incomplete checkout orders are automatically cancelled and purged after 15 minutes of inactivity.

**Other Information:**  
- Security: Transaction integrity guaranteed via PayOS checksum signature (`PAYOS_CHECKSUM_KEY`).
- Notification: System logs transaction and displays real-time confirmation on frontend.
