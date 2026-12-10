# Bảng BR đề xuất — bản nháp cần xác nhận

Giữ mã cũ để không làm hỏng truy vết; không tự khẳng định các quy tắc đã được triển khai. Nguồn: all-business-rules.md; BR-112 và BR-116 lấy từ bảng tra cứu. BR-064 nằm trong vùng xung đột Git, cần xác nhận. Nội dung gốc tiếng Anh được giữ để tránh tự thay đổi chính sách.

## Đề xuất loại khỏi bảng BR

Các mục chuyển FR/NFR vẫn phải giữ tại tài liệu tương ứng; BR-087 gộp vào BR-054.

| Mã | Xử lý |
|---|---|
| BR-010 | FR: tìm kiếm và sắp xếp |
| BR-011 | FR: hiển thị hồ sơ |
| BR-018 | FR: dữ liệu khảo sát |
| BR-022 | FR/NFR: dashboard |
| BR-023 | FR: hiển thị chỉ số |
| BR-035 | NFR: lưu trữ và truyền video |
| BR-058 | NFR: mã hóa |
| BR-059 | FR/NFR: thông báo và hiệu năng |
| BR-069 | FR/NFR: xuất và kiểm soát dữ liệu |
| BR-072 | NFR: audit log |
| BR-078 | FR: dữ liệu thiết bị |
| BR-082 | FR: chức năng quản trị |
| BR-087 | Trùng BR-054 |
| BR-092 | NFR: quản trị và log AI |
| BR-093 | NFR: bảo mật OAuth |
| BR-095 | FR: xem lịch |
| BR-100 | FR: gửi email |
| BR-122 | FR: danh sách thông báo |

## Bảng BR còn lại

| Mã | Nhóm | Quy định gốc tiếng Anh |
|---|---|---|
| BR-001 | General Access | System must allow public read-only access to gym facility information, public amenities, operating hours, and contact details without authentication. |
| BR-002 | Authentication | Email and phone number must be unique across all user records in the entire database. |
| BR-003 | Authentication | Registration password must contain at least 8 characters, including 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special symbol. |
| BR-004 | Authentication | Account activation requires email/SMS 6-digit OTP verification within 10 minutes from issuance. |
| BR-005 | Authentication | Account must be locked for 30 minutes after 5 consecutive failed login attempts. |
| BR-006 | Authentication | JWT session token expires strictly after 7 days on web browsers. |
| BR-007 | Authentication | Password reset link/token is valid for a single use only and expires strictly after 15 minutes. |
| BR-008 | Authentication | New password cannot match any of the previous 3 historical passwords of the user. |
| BR-009 | Trainer Directory | Only Trainers with active status and approved certifications are visible in public directory searches. |
| BR-012 | Trainer Profile | Phone numbers and private personal contact information of Trainers are masked from public/guest view. |
| BR-013 | Trainer Onboarding | Trainer applicant must upload at least one valid nationally or internationally accredited fitness certificate (e.g., NASM, ACE, FISAF). |
| BR-014 | Trainer Onboarding | Uploaded certificates remain in 'Pending Verification' until explicitly approved by Gym Manager. |
| BR-015 | Member Profile | Users may update their full name, contact details, and profile descriptions as permitted by their role. National ID numbers and related identity information cannot be edited by users themselves. |
| BR-016 | Member Profile | Profile photo upload must be in JPG, PNG, or WEBP format and not exceed 5 MB in file size. |
| BR-017 | Medical Survey | Health survey is mandatory prior to first-time package purchase or first training session booking. |
| BR-019 | Medical Survey | Severe injury flags trigger automatic exclusion of high-impact exercises (e.g., heavy Barbell Squats, Deadlifts) in AI workout engine. |
| BR-020 | Member Availability | Members can configure up to 3 preferred recurring weekly time slots for automated matchmaking and scheduling recommendations with PTs. |
| BR-021 | Member Availability | Availability slots cannot overlap with previously confirmed personal training sessions or past time blocks. |
| BR-024 | Package Management | Membership packages must specify validity duration in days (e.g., 30, 90, 365 days) and service benefits scope. |
| BR-025 | Package Management | A Member cannot hold more than 2 active concurrent membership packages of the identical package tier. |
| BR-026 | Package Management | PT packages are sold in session bundles (e.g., 10, 20, 30 sessions) with explicit maximum validity windows. |
| BR-027 | Package Management | Unused PT sessions automatically expire and become void once the package validity duration reaches zero. |
| BR-028 | Payment Processing | All financial transactions must generate an immutable, monotonically increasing receipt number and timestamped audit log. |
| BR-029 | Payment Processing | Supported online payment gateways (VNPay, MoMo, ZaloPay, Credit Card) must confirm IPN callback before activating packages. |
| BR-030 | Payment Processing | Incomplete checkout orders are automatically cancelled and purged from pending queue after 15 minutes of inactivity. |
| BR-031 | Check-in Access | Member dynamic QR code must regenerate every 45 seconds using time-based HMAC encryption to prevent screenshot sharing. |
| BR-032 | Check-in Access | Access turnstile only unlocks if the member possesses an active membership package valid for the current training time slot. |
| BR-033 | Check-in Access | Consecutive QR check-ins with the same member account at the gym are subject to a minimum 5-minute cooldown to prevent proxy scanning. |
| BR-034 | Workout Management | All exercises in standard database must have video demonstration URL, safety precautions, and difficulty rating. |
| BR-036 | Workout Logging | Member workout logs cannot be modified or backdated more than 24 hours after session completion. |
| BR-037 | Workout Logging | System automatically computes cumulative volume (Sets x Reps x Weight) and estimated calories burned per workout. |
| BR-038 | Fitness Progress | Body measurement logs (weight, body fat %, muscle mass) must enforce realistic physical bounds (e.g., weight 30-250 kg). |
| BR-039 | Fitness Progress | Personal record (1RM) is only updated when logged weight exceeds previous maximum with verified completed repetitions. |
| BR-040 | Session Booking | PT session booking requires at least 12 hours advance notice before session scheduled start time. |
| BR-041 | Session Verification | A workout session is verified as 'Completed' only when both Personal Trainer and Member confirm via a 6-digit OTP or dynamic QR code with a 10-minute expiration window. |
| BR-042 | Rescheduling | Reschedule requests must be submitted at least 4 hours before the workout session starts; each session may be rescheduled a maximum of 2 times. The new time slot must fall within the PT package validity period and must not conflict with another Trainer or customer session. When a Trainer submits a proposal, the new time slot must fall within the customer's registered availability. For reschedule requests that require the receiving party's consent, the original schedule remains unchanged until the receiving party accepts the request. |
| BR-043 | Post-Session Customer Feedback | Customers may submit feedback only for their own PT sessions after the system records the session as completed. Feedback must be submitted within 48 hours from the time the system records the session completion, and each session allows only one submission. Feedback includes satisfaction, fatigue, soreness, completion rate, and physical notes; the data is stored with the workout session for Trainer review and program adjustment. |
| BR-044 | AI Workout Engine | AI-generated workout plans default to 'Draft' status and require mandatory review and approval by a certified PT. |
| BR-045 | AI Workout Engine | AI system prompt must incorporate member injury profile, experience level, available equipment, and goal frequency. |
| BR-046 | Plan Versioning | Modifying an active workout plan increments version number (e.g., v1.0 to v1.1) and archives previous configuration. |
| BR-047 | Plan Publishing | Publishing a new workout plan automatically archives any prior active plan for that specific member. |
| BR-048 | Live Tracking | Live workout session mode limits PT to managing exactly one active live workout tracker at any concurrent timestamp. |
| BR-049 | InBody Records | InBody measurement sync requires unique device hardware ID and timestamp validation to prevent spoofing. |
| BR-050 | Custom Exercises | Trainer-created custom exercises are scoped privately to that Trainer's assigned students unless approved by Admin. |
| BR-051 | Plan Milestone Review Policy | Each body metric milestone check-in can only be evaluated once by the Trainer to preserve an authentic chronological progress record. Trainers are strictly permitted to edit their clinical feedback, evaluation notes, and next phase objectives within a maximum window of 24 hours from initial review creation; beyond 24 hours, the milestone review is locked to guarantee the audit integrity and immutability of the client's training dossier. |
| BR-052 | Content Management | Blog posts must undergo editorial review and can only be published by accounts with Admin or Manager privileges. |
| BR-053 | Content Management | Blog articles support soft-delete; hard-delete from database requires super-admin database script execution. |
| BR-054 | Review Moderation | When a member creates or edits a review, the system automatically checks its content against a configured list of inappropriate keywords. Content containing a listed keyword is rejected before it is saved. |
| BR-055 | Review Moderation | Members may review the gym only after at least one successful gym check-in, whether they use a self-training or PT package. Members may review a Trainer only after completing at least one PT session with that Trainer and while holding a valid PT package with that Trainer. Each review may be edited a maximum of two times per valid corresponding package cycle. When a member purchases or renews an eligible new package, the edit counter resets and the review may be edited up to two times during the new package cycle. Only the review owner may edit it, subject to the conditions for the applicable review type; all review-update paths must enforce this limit. |
| BR-056 | Trainer Rating | Trainer rating score is calculated as a rolling 12-month weighted average of all verified customer reviews. |
| BR-057 | Review Reply | Trainers can post exactly one public response per member review. When a response is edited, the system must record the edit count and edit timestamp. |
| BR-060 | Expiration Alert | System triggers automatic package expiration notifications at 14 days, 7 days, 3 days, and 24 hours prior to expiry. |
| BR-061 | POS Transactions | POS cash transactions must balance with physical cash drawer at end-of-shift reconciliation before handover. |
| BR-062 | Invoice Generation | System generates electronic VAT invoice compliant with tax authority format within 24 hours of payment settlement. |
| BR-063 | Refund Eligibility | Refund request is only eligible if submitted within 30 calendar days from original package purchase date. |
| BR-064 | Refund Calculation | Only unused packages are eligible for a refund: PT packages must have no used sessions, and Membership packages must have no check-ins since the package start date. Refund amount = actual purchase price minus a 15% administrative and operating fee based on that price. |
| BR-065 | Refund Approval | 2-Tier refund authorization: Gym Manager performs audit and pre-approval; Super Admin / Owner issues final disbursement. |
| BR-066 | Commission Clawback | When a PT package refund is approved, all unearned pending commission balances allocated to that package are revoked instantly. |
| BR-067 | Financial Audit | Double-entry bookkeeping ledger must balance all debits and credits across escrow, revenue, and refund accounts. |
| BR-068 | Revenue Reporting | Gym Manager can view operational revenue data; full profit & loss (P&L) financial ledger is restricted to Admin / Owner. |
| BR-070 | Facility Operations | Locker assignment is linked directly to active check-in session and automatically releases upon gym check-out. |
| BR-071 | Amenity Allocation | Complimentary towels and amenities are limited to package entitlement tiers (e.g., VIP: 2 towels, Standard: 1 towel). |
| BR-073 | Soft Delete | User accounts, packages, and exercises utilize soft-deletion (is_deleted flag) to maintain referential integrity. |
| BR-074 | Staff Management | Gym Manager can only create and manage Staff accounts assigned exclusively to the gym facility. |
| BR-075 | Staff, Manager send password | When registering an account or updating passwords for Staff and Manager, passwords are generated randomly and dispatched via email. |
| BR-076 | Account Deactivation | Deactivating a user account immediately revokes all active JWT tokens and terminates active mobile sessions. |
| BR-077 | Staff, Manager input validation | When creating an account or updating profile information for Staff and Manager, all mandatory fields must not be empty and must strictly conform to gym operational regulations. |
| BR-079 | Equipment Safety | Machines marked 'Under Maintenance' are flagged in the workout engine to prevent inclusion in assigned training routines. |
| BR-080 | Manager Assignment | Admin authorizes permissions for Gym Managers; each user is restricted to access and perform only functions corresponding to their assigned privilege scope. |
| BR-081 | Manager Privileges | Gym Managers cannot modify system-wide global parameters, financial commission tiers, or super-admin accounts. |
| BR-083 | Data Privacy (GDPR) | Viewing and exporting member data must comply with privacy and access controls; passwords, authentication tokens, and sensitive payment card information must not be displayed or must be masked or excluded from returned data. |
| BR-084 | Membership Pricing | Changes to membership package pricing apply strictly to new purchases; existing active memberships honor contract terms. |
| BR-085 | PT Bundle Pricing | PT bundle rates must conform to gym minimum base price floors to maintain transparent pricing standards. |
| BR-086 | Standard Exercise DB | Only Admins, Managers, or authorized trainers can create or modify standard technical guidelines in the exercise library. |
| BR-088 | System Configuration | Modifying critical global system parameters (QR refresh interval, refund eligible window) strictly requires Admin confirmation. |
| BR-089 | Financial Revenue Consolidation | Consolidated financial reports must automatically aggregate membership package and PT revenues to accurately reflect net operating profit (EBITDA). |
| BR-090 | Revenue Stream Breakdown | Revenue breakdown and commission formulas are computed automatically based on verified customer transactions and trainer sessions. |
| BR-091 | AI Safety Guardrails | AI workout generator must reject prompts that request dangerous training volumes (e.g., > 30 heavy sets per muscle group). |
| BR-094 | Work Schedule Management | Trainers can register a maximum of 1 to 2 fixed days off per week, and registration must be submitted at least 7 days before the effective week. |
| BR-096 | Schedule Compatibility | System automatically cross-checks Customer's Member Availability against Trainer Schedule; if matching compatible slots are fewer than 2 slots/week, a low schedule compatibility warning modal is displayed. |
| BR-097 | Trainer Capacity Limit | Each Trainer is restricted to a maximum concurrent active client capacity (max_active_clients) based on rank: Junior PT: max 10 clients; Senior PT: max 14 clients; Master PT: max 18 clients. Active condition: Client possesses a valid PT contract and remaining sessions > 0. |
| BR-098 | Booking Capacity Enforcement | When active clients reach maximum quota (active_clients >= max_active_clients), system automatically sets Trainer status to FULLY_BOOKED and disables the "Book Personal Trainer Package" button on PT profile and checkout screens (UC-06, UC-19). |
| BR-099 | Schedule Saturation Warning | If Trainer's committed weekly schedule hours reach >= 85% of registered available work hours (UC-40.1), system displays a yellow warning badge: "Trainer's weekly schedule is almost fully booked, please consider carefully before purchasing". |
| BR-101 | Package Entitlement | Possession of an active Personal Trainer (PT) package automatically grants full gym entry and general facility access privileges (Membership Access) for the entire duration of the PT package (durationDays) without requiring a separate membership purchase. |
| BR-102 | Package Extension | When a customer purchases a new PT package while an existing membership package is still active (status = ACTIVE), the validity duration of the new package is automatically accumulated and appended to the end date of the current active membership contract. |
| BR-103 | Session Auto-Closure | Following a Trainer's completion verification submission, if the Customer neither confirms nor disputes within 24 hours, the system automatically transitions the workout session to 'COMPLETED' status and deducts 1 session from the customer's package balance. |
| BR-104 | Reschedule Request Expiration | A pending session reschedule request that is not approved by the counterpart at least 2 hours prior to scheduled session start time automatically expires (EXPIRED); the original session schedule remains in effect. |
| BR-105 | Package Boundary & FIFO Queue | Scheduled session count must not exceed remaining package balance, and session date cannot exceed package end_date. Multiple packages of the same type automatically aggregate sessions into a sequential FIFO queue (earliest expiring package filled first). Different package tiers remain strictly segregated. |
| BR-106 | Trainer Double-Booking & Day-Off Prevention | System automatically prevents scheduling if proposed slot overlaps with another committed trainer session or falls on an approved trainer day-off. |
| BR-107 | Session Completion Boundary | Modifying workout details (exercises, sets, weight, notes) or deleting/canceling workout sessions in COMPLETED status is strictly prohibited. |
| BR-108 | 12-Hour Advance Notice Policy | New workout sessions must be scheduled at least 12 hours prior to start time. For sessions scheduled more than 12 hours in advance, Trainers may adjust appointments directly on their calendar/lesson plan. When the session is between 4 and 12 hours from start time, autonomous rescheduling and cancellation are locked to safeguard member arrangements; Trainers may only submit an emergency reschedule proposal awaiting customer approval. All rescheduling actions are strictly locked under 4 hours prior to start time. |
| BR-109 | Session Preservation & Cascading Cleanup | PT package balance is only deducted when a session transitions to COMPLETED; canceling a scheduled session preserves student sessions for rescheduling. Deleting custom sessions automatically cascades deletion of ephemeral workout plans and incomplete workout logs to prevent database bloat. |
| BR-110 | Member Availability & PT Schedule Lock | When a member holds an active Personal Trainer (PT) package (status = ACTIVE, remaining_sessions > 0, and end_date >= current_date) and already has configured availability slots, the system automatically locks the member's weekly availability slots against any modification, addition, or deletion to prevent scheduling collisions with the trainer's committed timetable and ensure reliable slot booking. Availability modifications are automatically unlocked only after the PT package expires (end_date < current_date) or all sessions are fully consumed (remaining_sessions = 0). |
| BR-111 | Session Verification Window | Trainers are permitted to initiate workout session completion verification within a maximum window of 24 hours following scheduled session end time. Beyond 24 hours, trainer self-verification is locked, requiring Gym Management manual audit to prevent payroll discrepancies and unauthorized backdating. |
| BR-112 | Post-Session Feedback Policy | Trainers may only create and update professional evaluations for workout sessions within a maximum window of 24 hours following the scheduled session end time. Evaluations strictly require two primary feedback fields (Member Performance & Attitude, Technical Errors & Form Correction) to be non-empty, while Additional Notes is optional. All quantitative metrics (Technique, Focus, Endurance, RPE) and narrative evaluations are stored in the dedicated trainer_feedback column of the session. |
| BR-113 | Biometric Record Ownership & Single Record Per Day Policy | Trainers may only record and update biometric metrics for members who hold an active personal training package with them. Weight and height are mandatory; BMI must be automatically computed by the system and cannot be manually overridden. Only one valid biometric record is permitted per measurement day to preserve timeline analytics integrity. |
| BR-114 | PT Chat Eligibility | Members are only permitted to initiate conversations and send direct 1-1 messages to a Personal Trainer (PT) if they hold an active personal training package (`customer_packages`) satisfying three concurrent criteria: (1) Package status is `ACTIVE`, (2) Package expiration date has not passed (`end_date >= current_date`), and (3) Remaining session count is greater than zero (`remaining_sessions > 0`). Otherwise, new message dispatch is strictly rejected with 403 Forbidden. |
| BR-115 | Expired Package Chat Behavior & Read-Only Policy | When a personal training package between a Member and Trainer expires (`end_date < current_date`) or exhausts all session credits (`remaining_sessions = 0`), the corresponding conversation automatically transitions to **Read-Only Mode**. The system permanently preserves all historical messages, media attachments, and shared logs for reference, while disabling the message composer and sending controls on the UI and displaying a prompt directing the member to renew or purchase a new package to resume active communication. |
| BR-116 | Training Plateau Detection | Analyze completed sessions in the last 21 days, requiring at least three sessions and completed exercise logs in each week. Trigger when week-three volume or estimated 1RM is at most 102% of week one and average trainer RPE is at least 7.5; absent valid RPE, the implementation defaults to 8.0. Suppress active/acknowledged duplicates and alerts resolved or dismissed within 14 days. |
| BR-117 | Refund Package Lock & PT Schedule | While a refund request is `PENDING` or `APPROVED`, the associated package cannot be used. Upon successful submission of a PT refund request, future unstarted sessions for that package are cancelled without deducting sessions. If rejected, the package may be used again if eligible, but cancelled sessions and time slots are not restored or reserved; the customer and trainer must schedule new sessions. |
| BR-118 | Training Roadmap Access | A customer may view only their own assigned active training roadmap. If no active roadmap is assigned, the system displays an empty state and must not disclose another customer's training data. |
| BR-119 | Staff Gym Review Response | Authorized Staff may post and update an official response under a gym review. The response is stored in the system and displayed publicly under the corresponding review. |
| BR-120 | Nutrition Plan Publishing | When a nutrition plan is created with ACTIVE status, the system archives existing ACTIVE nutrition plans for the same customer; creating a plan with another status does not archive active plans. |
| BR-121 | Nutrition Plan Access | A customer views their own ACTIVE nutrition plan; if several exist, the most recently created is returned. Plan history contains only their own plans, newest first. |
| BR-123 | Notification Detail and Read Status | An account may view only its own notification. Viewing an unread notification marks it as read and records the read time; a missing notification or one belonging to another account is reported as not found. |
| BR-124 | Notification Deletion | An account may delete only its own notifications. Bulk deletion is limited to the current account; when the read-only option is selected, only read notifications are deleted. |
| BR-125 | Session Feedback Access | A customer may view trainer feedback only for their own workout session; access to feedback for another customer’s session is denied. |
| BR-126 | Check-in Traffic Analytics | Check-in traffic analytics must bucket attendance data into 24 fixed hourly intervals (00:00–23:00). Traffic density is dynamically classified against average hourly volume (LOW < 40%, NORMAL: 40%–100%, HIGH: 100%–150%, PEAK >= 150%), automatically pinpointing the peak rush hour for operational staff and equipment coordination. |

## Các điểm phải xác nhận trước khi chốt

- BR-041 và BR-103: điều kiện hoàn thành có ngoại lệ tự động sau 24 giờ.
- BR-094: file gốc và bản backlog được cung cấp có nội dung khác nhau.
- BR-064: bản nguồn nằm trong conflict; đối chiếu BR-063 và chính sách hoàn tiền.
- BR-031: HMAC là xác thực thông điệp, không phải mã hóa; cần kiểm chứng luồng QR.
- BR-039: làm rõ 1RM ước tính hay mức tạ lớn nhất.
- BR-056: định nghĩa trọng số đánh giá.
- BR-049, 061, 062, 066, 067, 070, 071, 089: chưa đủ bằng chứng kết luận có hay không trong phạm vi; không tự xóa.

## Truy vết UC

Chưa hoàn tất bảng gán lại toàn bộ UC. Không dùng bảng này làm bản chốt cho đến khi rà soát từng UC và các tham chiếu BR.


## Bằng chứng code đã kiểm tra bổ sung

- **BR-031 — sửa, không giữ mô tả QR động:** `src/check-in/check-in.service.ts:150-166` tạo QR từ `customer.customerCode` và trả `isStatic`; `src/check-in/check-in.constants.ts:9` đặt `IS_QR_STATIC = true`. Mô tả controller về 45 giây/HMAC mâu thuẫn implementation. UC-20.2 mô tả QR tĩnh phù hợp đoạn code này. Chưa xác minh toàn bộ luồng quét.
- **BR-052 — giữ giới hạn xuất bản:** `src/blogs/blogs.service.ts:324-325,376-400` gọi `determineBlogStatus`; Staff yêu cầu PUBLISHED được chuyển sang PENDING_REVIEW; Manager/Admin có thể chọn PUBLISHED. Sửa UC-51.2: Staff gửi duyệt, không khẳng định xuất bản trực tiếp. Không suy ra mọi đường sửa bài đã được kiểm tra.
- **BR-064 — giữ quy tắc hoàn tiền 15%:** `src/payment/payment.service.ts:2725-2736,2747-2752` kiểm tra check-in và tính 15% giá thực trả. Chưa xác minh toàn bộ điều kiện từng loại gói.
- **BR-065 — giữ quy trình duyệt/ghi nhận giải ngân:** `src/payment/payment.controller.ts:257-302,306-350` có endpoint xét duyệt và xử lý; service `src/payment/payment.service.ts:3204-3226` yêu cầu trạng thái APPROVED và lưu bankRef. Không khẳng định có tích hợp chuyển khoản tự động.
- **BR-117 — có bằng chứng một phần:** `src/check-in/check-in.service.ts:74-81` loại gói có đơn PENDING/APPROVED khi chọn gói check-in; chưa chứng minh tất cả các đường sử dụng gói hoặc hủy lịch.
- **BR-089 — nên loại mô tả EBITDA:** `src/payment/payment.service.ts:1832-1841` tính dòng tiền thuần = doanh thu tổng - hoàn tiền, không đủ cơ sở gọi là EBITDA. UC-57.2 nên nói thống kê doanh thu/dòng tiền theo định nghĩa thực tế.
- **BR-049/061/062/066/067/070/071:** chưa có đủ bằng chứng để khẳng định tồn tại hay không; tên tiện ích locker hoặc thiết bị InBody trong dữ liệu mẫu không chứng minh tích hợp tự động. Cần kiểm tra tiếp trước khi loại khỏi phạm vi.

- **BR-004 và BR-007 — thời hạn thực tế khác tài liệu:** `src/auth/auth.service.ts:645-660` lưu OTP đăng ký với TTL 300 giây; `src/auth/auth.service.ts:807-812` lưu OTP quên mật khẩu TTL 300 giây. UC-01/UC-30 và UC-02 cần đối chiếu 5 phút so với 10/15 phút; nếu yêu cầu 10/15 phút mới là chuẩn thì sửa code thay vì tự sửa yêu cầu.
- **BR-006:** `src/auth/auth.service.ts:97-104` mặc định access token 10 phút, refresh token 7 ngày; có thể thay đổi bằng cấu hình.
- **BR-110:** `src/customer-availabilities/customer-availabilities.service.ts:60-69,217-225` kiểm tra gói PT active, còn buổi, chưa hết hạn và đã có lịch rảnh; đề xuất gắn UC-14.2. Chưa khẳng định mọi endpoint đều chặn.
- **BR-114/115:** `src/chat/services/chat.service.ts:74-98,560-575` đối chiếu gói theo cặp khách/PT và chặn gửi nếu không đủ điều kiện. Đề xuất gắn UC-29; lưu trữ vĩnh viễn và giao diện chưa được xác minh.
- **UC-58.4:** Không khẳng định có tích hợp lệnh chuyển khoản tự động chỉ dựa trên `bankRef` và thay đổi trạng thái.
