# Danh Sách Toàn Bộ Quy Tắc Nghiệp Vụ (Business Rules Specifications)

Tài liệu này tổng hợp và đặc tả toàn bộ **104 Quy tắc nghiệp vụ (Business Rules - BR-001 đến BR-104)** của Hệ thống Quản trị Phòng Gym & Đào tạo Huấn Luyện Viên Cá Nhân (Gym & Fitness Management Platform).

## Thông Tin Tài Liệu (Document Information)

| Thuộc tính | Giá trị chi tiết |
| :--- | :--- |
| **Tên hệ thống** | Gym & Personal Trainer Management Platform |
| **Tổng số Business Rules** | **104 Quy tắc** (Từ `BR-001` đến `BR-104`) |
| **Phân loại nhóm nghiệp vụ** | **12 Nhóm chức năng cốt lõi** |
| **Ngôn ngữ đặc tả** | Song ngữ: Tiếng Việt (Chi tiết quy định) & Tiếng Anh (Technical Constraints) |
| **Trạng thái phê duyệt** | Chính thức (Approved & Enforced) |
| **Ngày ban hành** | 2026-09-24 |

## Mục Lục Phân Nhóm Nghiệp Vụ (Table of Contents)

- [1. Xác Thực, Truy Cập & Quản Lý Phiên (Authentication & Access)](#module-1) *(10 quy tắc: `BR-001` - `BR-093`)*
- [2. Quản Lý Huấn Luyện Viên & Năng Lực Tiếp Nhận Học Viên (Trainer Management & Capacity)](#module-2) *(14 quy tắc: `BR-009` - `BR-100`)*
- [3. Hồ Sơ Hội Viên, Khảo Sát Sức Khỏe & Đo Chỉ Số Cơ Thể (Member Profile, Medical Survey & InBody)](#module-3) *(11 quy tắc: `BR-015` - `BR-083`)*
- [4. Quản Lý Gói Tập & Chính Sách Giá (Membership Packages & Pricing)](#module-4) *(8 quy tắc: `BR-024` - `BR-102`)*
- [5. Thanh Toán, Giao Dịch POS & Chính Sách Hoàn Tiền (Payment, POS & Refund Processing)](#module-5) *(9 quy tắc: `BR-028` - `BR-066`)*
- [6. Kiểm Soát Cửa Ra Vào & Tiện Ích Phòng Gym (Check-in Access & Facility Amenities)](#module-6) *(5 quy tắc: `BR-031` - `BR-071`)*
- [7. Đặt Lịch, Xác Nhận & Quản Lý Buổi Tập PT (PT Booking & Session Execution)](#module-7) *(7 quy tắc: `BR-040` - `BR-104`)*
- [8. Giáo Án Tập Luyện, Bài Tập Chuẩn & Trí Tuệ Nhân Tạo AI (Workouts, Exercises & AI Engine)](#module-8) *(15 quy tắc: `BR-034` - `BR-092`)*
- [9. Quản Trị Nội Dung, Đánh Giá & Truyền Thông (Content, Reviews & Communications)](#module-9) *(10 quy tắc: `BR-052` - `BR-087`)*
- [10. Vận Hành Cơ Sở, Quản Lý Ca Trực & Thiết Bị (Operations, Equipment & Staff Rostering)](#module-10) *(4 quy tắc: `BR-074` - `BR-079`)*
- [11. Kế Toán Kép, Báo Cáo Doanh Thu & Kiểm Toán Tài Chính (Accounting, Audit & Financial Reporting)](#module-11) *(5 quy tắc: `BR-067` - `BR-090`)*
- [12. Quản Trị Hệ Thống, Phân Quyền & Lưu Vết Nhật Ký (System Governance, RBAC & Audit Trail)](#module-12) *(6 quy tắc: `BR-072` - `BR-088`)*
- [13. Bảng Tra Cứu Toàn Bộ 104 Business Rules (Master Reference Table)](#master-reference-table) *(BR-001 đến BR-104)*

---

<a id="module-1"></a>
## 1. Xác Thực, Truy Cập & Quản Lý Phiên (Authentication & Access)

> **Mô tả phạm vi nghiệp vụ:** Quy định về quyền truy cập công khai, đăng ký tài khoản, chính sách mật khẩu, xác thực OTP, chống brute-force, quản lý phiên JWT và OAuth 2.0.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-001** | General Access | Khách vãng lai có quyền xem công khai thông tin phòng gym, giờ mở cửa, tiện ích và thông tin liên hệ mà không cần đăng nhập. | System must allow public read-only access to gym facility information, public amenities, operating hours, and contact details without authentication. |
| **BR-002** | Authentication | Email và số điện thoại phải là duy nhất trên toàn bộ cơ sở dữ liệu người dùng, không được phép trùng lặp giữa các tài khoản. | Email and phone number must be unique across all user records in the entire database. |
| **BR-003** | Authentication | Mật khẩu đăng ký phải có tối thiểu 8 ký tự, bao gồm ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số và 1 ký tự đặc biệt. | Registration password must contain at least 8 characters, including 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special symbol. |
| **BR-004** | Authentication | Kích hoạt tài khoản mới bắt buộc xác thực qua mã OTP 6 chữ số gửi qua email/SMS trong thời hạn hiệu lực tối đa 10 phút. | Account activation requires email/SMS 6-digit OTP verification within 10 minutes from issuance. |
| **BR-005** | Authentication | Tài khoản bị tạm khóa đăng nhập 30 phút nếu nhập sai mật khẩu liên tiếp 5 lần để phòng chống tấn công dò mật khẩu (brute-force). | Account must be locked for 30 minutes after 5 consecutive failed login attempts. |
| **BR-006** | Authentication | Phiên đăng nhập (JWT token) có thời hạn 7 ngày trên trình duyệt web. | JWT session token expires strictly after 7 days on web browsers. |
| **BR-007** | Authentication | Liên kết hoặc mã OTP đặt lại mật khẩu chỉ có giá trị sử dụng đúng 1 lần và tự động hủy sau 15 phút kể từ khi tạo. | Password reset link/token is valid for a single use only and expires strictly after 15 minutes. |
| **BR-008** | Authentication | Mật khẩu mới được đổi không được trùng với bất kỳ mật khẩu nào trong 3 lần thay đổi mật khẩu gần nhất của người dùng. | New password cannot match any of the previous 3 historical passwords of the user. |
| **BR-076** | Account Deactivation | Khi một tài khoản bị vô hiệu hóa, toàn bộ phiên đăng nhập (JWT token) sẽ bị thu hồi và đăng xuất khỏi mọi thiết bị ngay lập tức. | Deactivating a user account immediately revokes all active JWT tokens and terminates active mobile sessions. |
| **BR-093** | External OAuth | Đăng nhập qua bên thứ ba (chỉ duy nhất Google OAuth 2.0) bắt buộc phải giải mã và kiểm tra chữ ký điện tử của token trước khi cấp quyền truy cập vào hệ thống. | Third-party OAuth 2.0 authentication (Google OAuth only) must validate cryptographic token signature before user login. |

---

<a id="module-2"></a>
## 2. Quản Lý Huấn Luyện Viên & Năng Lực Tiếp Nhận Học Viên (Trainer Management & Capacity)

> **Mô tả phạm vi nghiệp vụ:** Quy định duyệt hồ sơ & bằng cấp PT, hiển thị danh bạ công khai, bảo mật thông tin liên lạc, đăng ký ngày nghỉ, kiểm tra độ tương thích lịch và hạn mức tiếp nhận học viên active.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-009** | Trainer Directory | Chỉ những Huấn luyện viên có trạng thái hoạt động (Active) và đã được Quản lý duyệt bằng cấp mới hiển thị trên danh mục công khai. | Only Trainers with active status and approved certifications are visible in public directory searches. |
| **BR-010** | Trainer Directory | Bộ lọc tìm kiếm PT phải hỗ trợ sắp xếp linh hoạt theo điểm đánh giá sao, đơn giá, chuyên môn bộ môn và khung giờ làm việc. | Trainer search filter results must support sorting by rating, hourly rate, specialty, and availability. |
| **BR-011** | Trainer Profile | Hồ sơ PT bắt buộc hiển thị huy hiệu xác thực bằng cấp, điểm đánh giá trung bình và tổng số buổi dạy thực tế đã hoàn thành. | Trainer profile must display verified badges for verified degrees, average review score, and total completed sessions. |
| **BR-012** | Trainer Profile | Số điện thoại cá nhân và địa chỉ riêng của Huấn luyện viên phải được che giấu, chỉ hiển thị kênh nhắn tin nội bộ của ứng dụng. | Phone numbers and private personal contact information of Trainers are masked from public/guest view. |
| **BR-013** | Trainer Onboarding | Ứng viên PT bắt buộc phải tải lên ít nhất một chứng chỉ thể hình hợp lệ do các tổ chức uy tín cấp (NASM, ACE, FISAF hoặc tương đương). | Trainer applicant must upload at least one valid nationally or internationally accredited fitness certificate (e.g., NASM, ACE, FISAF). |
| **BR-014** | Trainer Onboarding | Chứng chỉ tải lên luôn ở trạng thái 'Chờ duyệt', chỉ có hiệu lực khi Quản lý phòng gym trực tiếp kiểm tra và bấm phê duyệt. | Uploaded certificates remain in 'Pending Verification' until explicitly approved by Gym Manager. |
| **BR-077** | Trainer Commission Tier | Tỷ lệ hoa hồng ca dạy theo cấp bậc (Junior 30%, Senior 40%, Master 50%) chỉ được phép điều chỉnh bởi Quản lý phòng gym hoặc Admin. | Commission rate tiers (Junior: 30%, Senior: 40%, Master: 50%) can only be adjusted by Gym Manager or Super Admin. |
| **BR-094** | Work Schedule Management | Huấn luyện viên chỉ được phép đăng ký tối đa 1 ngày nghỉ trong một tuần và phải hoàn tất đăng ký trước ít nhất 7 ngày so với tuần áp dụng. | Trainers can register a maximum of 1 to 2 fixed days off per week, and registration must be submitted at least 7 days before the effective week. |
| **BR-095** | Personal Trainer Booking | Cho phép Customer xem biểu đồ lịch bận/rảnh trong 14 ngày tới của Trainer trước khi ấn nút thanh toán. | Customers are permitted to view the Trainer's 14-day busy/available schedule heatmap and booking availability before proceeding to payment. |
| **BR-096** | Schedule Compatibility | Tự động so sánh Member Availability của khách với Trainer Schedule. Nếu số ca trùng khớp < 2 ca/tuần, hiển thị màn hình cảnh báo mức độ tương thích lịch thấp. | System automatically cross-checks Customer's Member Availability against Trainer Schedule; if matching compatible slots are fewer than 2 slots/week, a low schedule compatibility warning modal is displayed. |
| **BR-097** | Trainer Capacity Limit | Một PT chỉ được phép kèm tối đa một số lượng học viên active cùng lúc (max_active_clients). Hạn mức mặc định theo cấp bậc: Junior PT: Tối đa 10 học viên; Senior PT: Tối đa 14 học viên; Master PT: Tối đa 18 học viên. Điều kiện Active: Học viên có hợp đồng gói PT còn hiệu lực và số buổi còn lại > 0. | Each Trainer is restricted to a maximum concurrent active client capacity (max_active_clients) based on rank: Junior PT: max 10 clients; Senior PT: max 14 clients; Master PT: max 18 clients. Active condition: Client possesses a valid PT contract and remaining sessions > 0. |
| **BR-098** | Booking Capacity Enforcement | Khi số lượng học viên active đạt mức tối đa (active_clients >= max_active_clients), hệ thống tự động chuyển trạng thái PT sang FULLY_BOOKED. Hệ thống vô hiệu hóa (disable) nút "Mua gói PT" trên trang cá nhân của PT (UC-06, UC-19). | When active clients reach maximum quota (active_clients >= max_active_clients), system automatically sets Trainer status to FULLY_BOOKED and disables the "Book Personal Trainer Package" button on PT profile and checkout screens (UC-06, UC-19). |
| **BR-099** | Schedule Saturation Warning | Nếu tổng số giờ đã được lên lịch cứng trong tuần của PT đạt >= 85% tổng số giờ làm việc đăng ký (UC-40.1), hệ thống sẽ hiển thị nhãn cảnh báo vàng: "Lịch tập tuần của HLV gần như đã kín, vui lòng cân nhắc trước khi mua". | If Trainer's committed weekly schedule hours reach >= 85% of registered available work hours (UC-40.1), system displays a yellow warning badge: "Trainer's weekly schedule is almost fully booked, please consider carefully before purchasing". |
| **BR-100** | Application Confirmation Notification | Ngay sau khi lưu đơn đăng ký thành công, hệ thống phải tự động gửi email xác nhận đến địa chỉ email của ứng viên HLV với nội dung thông báo hồ sơ đã được tiếp nhận và đang chờ Quản trị viên/Quản lý xét duyệt kèm thời gian phản hồi dự kiến. | Immediately upon successful trainer application creation, system must automatically dispatch a confirmation acknowledgment email to the applicant's email address indicating that the application has been received and is pending evaluation by Gym Management. |

---

<a id="module-3"></a>
## 3. Hồ Sơ Hội Viên, Khảo Sát Sức Khỏe & Đo Chỉ Số Cơ Thể (Member Profile, Medical Survey & InBody)

> **Mô tả phạm vi nghiệp vụ:** Quy định về cập nhật thông tin CCCD, ảnh đại diện, khảo sát tiền sử bệnh lý bắt buộc, cài đặt khung giờ rảnh, dashboard theo dõi tiến độ và bảo mật dữ liệu GDPR.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-015** | Member Profile | Hội viên được sửa thông tin liên hệ tự do, nhưng việc thay đổi số CCCD/CMND và Họ tên bắt buộc phải do Lễ tân quầy đối soát. | Member profiles can be updated at any time, but National ID/Citizen ID and Full Name changes require Staff audit. |
| **BR-016** | Member Profile | Ảnh đại diện tải lên bắt buộc phải có định dạng JPG hoặc PNG, dung lượng tối đa không vượt quá 5 MB. | Profile photo upload must be in JPG/PNG format and not exceed 5 MB in file size. |
| **BR-017** | Medical Survey | Bảng khảo sát sức khỏe là bắt buộc đối với hội viên trước khi mua gói tập đầu tiên hoặc đặt lịch tập buổi đầu tiên. | Health survey is mandatory prior to first-time package purchase or first training session booking. |
| **BR-018** | Medical Survey | Dữ liệu khảo sát y tế bắt buộc thu thập tiền sử bệnh tim mạch, hen suyễn, huyết áp và các chấn thương cột sống/xương khớp. | Survey data must record medical history, chronic cardiovascular conditions, asthma, and spinal/joint injuries. |
| **BR-019** | Medical Survey | Khách có tiền sử chấn thương nặng sẽ kích hoạt cơ chế loại trừ tự động các bài tập nguy hiểm (Squat/Deadlift nặng) trong thuật toán AI. | Severe injury flags trigger automatic exclusion of high-impact exercises (e.g., heavy Barbell Squats, Deadlifts) in AI workout engine. |
| **BR-020** | Member Availability | Hội viên được cài đặt tối đa 3 khung giờ rảnh ưu tiên trong tuần để hệ thống tự động gợi ý lịch tập phù hợp với PT. | Members can configure up to 3 preferred recurring weekly time slots for automated matchmaking and scheduling recommendations with PTs. |
| **BR-021** | Member Availability | Khung giờ rảnh thiết lập không được trùng lặp với các ca tập PT đã xác nhận trước đó hoặc các khung giờ trong quá khứ. | Availability slots cannot overlap with previously confirmed personal training sessions or past time blocks. |
| **BR-022** | Member Dashboard | Bảng điều khiển hội viên phải cập nhật thời gian đếm ngược hạn dùng gói tập và số buổi PT còn lại theo thời gian thực. | Dashboard must refresh active package expiration countdown and remaining PT session counter in real time. |
| **BR-023** | Member Dashboard | Chỉ số tiến độ hiển thị % thay đổi của BMI, khối lượng cơ xương và tỷ lệ mỡ cơ thể dựa trên các lần đo chỉ số InBody định kỳ. | Progress metrics display percentage change in BMI, skeletal muscle mass, and body fat percentage based on InBody logs. |
| **BR-049** | InBody Records | Dữ liệu đo máy InBody đồng bộ vào hệ thống phải có mã phần cứng máy đo và dấu thời gian hợp lệ để chống giả mạo số liệu. | InBody measurement sync requires unique device hardware ID and timestamp validation to prevent spoofing. |
| **BR-083** | Data Privacy (GDPR) | Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa. | Member personal data exports must comply with privacy mandates; passwords and sensitive payment credentials are redacted. |

---

<a id="module-4"></a>
## 4. Quản Lý Gói Tập & Chính Sách Giá (Membership Packages & Pricing)

> **Mô tả phạm vi nghiệp vụ:** Quy định về thời hạn hiệu lực của gói thẻ, giới hạn gói tập song song cùng phân hạng, gói buổi tập PT và chính sách điều chỉnh giá dịch vụ/giá sàn PT.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-024** | Package Management | Gói tập phòng gym phải quy định rõ thời hạn hiệu lực tính theo ngày (30, 90, 365 ngày) và phạm vi quyền lợi dịch vụ. | Membership packages must specify validity duration in days (e.g., 30, 90, 365 days) and service benefits scope. |
| **BR-025** | Package Management | Một hội viên không được sở hữu quá 2 gói tập gym cùng phân hạng dịch vụ có hiệu lực song song tại cùng một thời điểm. | A Member cannot hold more than 2 active concurrent membership packages of the identical package tier. |
| **BR-026** | Package Management | Gói thuê PT được bán theo số lượng buổi tập (10, 20, 30 buổi) kèm thời hạn sử dụng tối đa tương ứng (ví dụ: 60, 120 ngày). | PT packages are sold in session bundles (e.g., 10, 20, 30 sessions) with explicit maximum validity windows. |
| **BR-027** | Package Management | Các buổi tập PT chưa sử dụng sẽ tự động hết hạn và bị vô hiệu hóa khi thời hạn của gói tập kết thúc về 0 ngày. | Unused PT sessions automatically expire and become void once the package validity duration reaches zero. |
| **BR-084** | Membership Pricing | Việc điều chỉnh giá gói tập gym chỉ áp dụng cho các giao dịch mua mới; các gói hội viên đang chạy giữ nguyên theo giá hợp đồng cũ. | Changes to membership package pricing apply strictly to new purchases; existing active memberships honor contract terms. |
| **BR-085** | PT Bundle Pricing | Đơn giá các gói huấn luyện PT bắt buộc phải tuân thủ mức giá sàn quy định của phòng gym để đảm bảo chuẩn mực giá dịch vụ. | PT bundle rates must conform to gym minimum base price floors to maintain transparent pricing standards. |
| **BR-101** | Package Entitlement | Gói tập huấn luyện viên cá nhân (PT Package) mặc định bao gồm toàn quyền ra vào phòng gym và sử dụng tiện ích (Membership Access) trong suốt thời hạn hiệu lực của gói (durationDays). | Possession of an active Personal Trainer (PT) package automatically grants full gym entry and general facility access privileges (Membership Access) for the entire duration of the PT package (durationDays) without requiring a separate membership purchase. |
| **BR-102** | Package Extension | Trường hợp khách hàng đã sở hữu gói thẻ hội viên còn hiệu lực (status = ACTIVE), thời hạn của gói PT mua mới sẽ được tự động cộng dồn (gia hạn thêm) vào ngày kết thúc của hợp đồng thẻ hội viên hiện tại. | When a customer purchases a new PT package while an existing membership package is still active (status = ACTIVE), the validity duration of the new package is automatically accumulated and appended to the end date of the current active membership contract. |

---

<a id="module-5"></a>
## 5. Thanh Toán, Giao Dịch POS & Chính Sách Hoàn Tiền (Payment, POS & Refund Processing)

> **Mô tả phạm vi nghiệp vụ:** Ghi nhận mã hóa đơn bất biến, IPN webhook cổng thanh toán, timeout đơn hàng, đối soát két tiền ca POS, xuất hóa đơn VAT điện tử, quy trình hoàn tiền 2 cấp và thu hồi hoa hồng.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-028** | Payment Processing | Mọi giao dịch thanh toán phải sinh mã hóa đơn duy nhất tăng dần, không thể sửa/xóa và ghi nhận nhật ký thời gian đối soát. | All financial transactions must generate an immutable, monotonically increasing receipt number and timestamped audit log. |
| **BR-029** | Payment Processing | Cổng thanh toán trực tuyến bắt buộc phải trả về thông báo xác thực IPN thành công thì hệ thống mới kích hoạt gói dịch vụ. | Supported online payment gateways (VNPay, MoMo, ZaloPay, Credit Card) must confirm IPN callback before activating packages. |
| **BR-030** | Payment Processing | Đơn hàng thanh toán chưa hoàn tất sẽ tự động bị hủy và giải phóng khỏi hàng đợi sau 15 phút không có tương tác. | Incomplete checkout orders are automatically cancelled and purged from pending queue after 15 minutes of inactivity. |
| **BR-061** | POS Transactions | Hóa đơn điện tử hợp lệ theo quy định cơ quan thuế được hệ thống tự động xuất và gửi về email khách trong vòng 24 giờ. | POS cash transactions must balance with physical cash drawer at end-of-shift reconciliation before handover. |
| **BR-062** | Invoice Generation | Hóa đơn điện tử hợp lệ theo quy định cơ quan thuế được hệ thống tự động xuất và gửi về email khách trong vòng 24 giờ. | System generates electronic VAT invoice compliant with tax authority format within 24 hours of payment settlement. |
| **BR-063** | Refund Eligibility | Yêu cầu hoàn tiền chỉ hợp lệ khi được gửi trong vòng 30 ngày dương lịch kể từ ngày khách thanh toán mua gói tập. | Refund request is only eligible if submitted within 30 calendar days from original package purchase date. |
| **BR-064** | Refund Calculation | Số tiền hoàn lại = Giá trị gói mua - (Số buổi đã tập x Đơn giá buổi lẻ) - 15% Phí quản lý và vận hành hợp đồng. | Refund payout = Package Value - (Used Sessions x Single Session Base Price) - 15% Administrative Cancellation Fee. |
| **BR-065** | Refund Approval | Quy trình hoàn tiền 2 cấp: Quản lý phòng gym đối soát sơ duyệt hồ sơ; Admin / Chủ phòng gym phê duyệt lệnh chi tiền cuối cùng. | 2-Tier refund authorization: Gym Manager performs audit and pre-approval; Super Admin / Owner issues final disbursement. |
| **BR-066** | Commission Clawback | Khi đơn hoàn tiền gói PT được duyệt, toàn bộ số tiền hoa hồng đang ở trạng thái 'Pending' của gói đó sẽ bị thu hồi ngay lập tức. | When a PT package refund is approved, all unearned pending commission balances allocated to that package are revoked instantly. |

---

<a id="module-6"></a>
## 6. Kiểm Soát Cửa Ra Vào & Tiện Ích Phòng Gym (Check-in Access & Facility Amenities)

> **Mô tả phạm vi nghiệp vụ:** Mã QR động HMAC chống chụp màn hình, điều kiện mở cổng turnstile, thời gian giãn cách quét thẻ chống quét hộ, gán tủ locker thông minh và phân bổ khăn tập theo hạng thẻ.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-031** | Check-in Access | Mã QR vào cửa của hội viên không tự động đổi mới. | Member dynamic QR code must regenerate every 45 seconds using time-based HMAC encryption to prevent screenshot sharing. |
| **BR-032** | Check-in Access | Cửa kiểm soát ra vào chỉ mở khi hội viên sở hữu gói tập còn hạn và đúng khung giờ được phép tập. | Access turnstile only unlocks if the member possesses an active membership package valid for the current training time slot. |
| **BR-033** | Check-in Access | Hai lần quét mã liên tiếp của cùng một tài khoản tại phòng gym phải cách nhau tối thiểu 5 phút để tránh quét hộ người khác. | Consecutive QR check-ins with the same member account at the gym are subject to a minimum 5-minute cooldown to prevent proxy scanning. |
| **BR-070** | Facility Operations | Tủ đồ thông minh được gán trực tiếp theo phiên check-in của hội viên và tự động giải phóng khi hội viên quét mã check-out ra về. | Locker assignment is linked directly to active check-in session and automatically releases upon gym check-out. |
| **BR-071** | Amenity Allocation | Khăn tập và tiện ích miễn phí được phát theo đúng tiêu chuẩn hạng thẻ (ví dụ: Hạng VIP được 2 khăn, Hạng Thường được 1 khăn). | Complimentary towels and amenities are limited to package entitlement tiers (e.g., VIP: 2 towels, Standard: 1 towel). |

---

<a id="module-7"></a>
## 7. Đặt Lịch, Xác Nhận & Quản Lý Buổi Tập PT (PT Booking & Session Execution)

> **Mô tả phạm vi nghiệp vụ:** Quy định thời gian đặt trước tối thiểu 12h, xác thực hoàn thành ca tập bằng OTP/chữ ký kép, chính sách đổi lịch (tối đa 2 lần, trước 4h), xử lý hủy muộn và phiên theo dõi trực tiếp (Live Workout).

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-040** | Session Booking | Học viên phải đặt lịch hẹn buổi tập với Huấn luyện viên trước thời điểm bắt đầu tối thiểu 12 tiếng. | PT session booking requires at least 12 hours advance notice before session scheduled start time. |
| **BR-041** | Session Verification | Buổi tập chỉ được chuyển sang trạng thái 'Hoàn thành' khi cả Hội viên và PT cùng xác nhận qua mã OTP hoặc chữ ký điện tử kép. | Session is verified as 'Completed' only when both Member and PT confirm via OTP or dual electronic signature. |
| **BR-042** | Rescheduling | Cho phép đổi lịch hẹn buổi tập tối đa trước 4 tiếng; mỗi buổi hẹn chỉ được đổi lịch tối đa 1 lần duy nhất. Khung giờ đề xuất mới phải nằm trong thời hạn hiệu lực của gói PT và không trùng lịch bận/ngày nghỉ của PT. | Session rescheduling is permitted up to 4 hours prior to start time; strictly 1 reschedule allowed per booked session. Proposed slot must fall within active package validity window and avoid trainer schedule conflicts. |
| **BR-043** | Cancellation | Hủy hoặc đổi lịch hẹn dưới 4 tiếng trước giờ tập bị coi là 'Hủy muộn'. Nếu khách hàng hủy muộn, hệ thống trừ 1 buổi tập trong gói của hội viên; nếu PT hủy muộn, không trừ buổi của khách và hệ thống ghi nhận vi phạm ca trực của PT. | Cancellation or reschedule under 4 hours before session is classified as 'Late Cancellation'. Customer late cancellation forfeits 1 session entitlement; Trainer late cancellation does not deduct customer sessions and logs a operational infraction against the trainer. |
| **BR-048** | Live Tracking | Trong chế độ theo dõi trực tiếp (Live Workout), một PT chỉ được mở 1 phiên tập với đúng 1 học viên tại cùng một thời điểm. | Live workout session mode limits PT to managing exactly one active live workout tracker at any concurrent timestamp. |
| **BR-103** | Session Auto-Closure | Sau khi Huấn luyện viên gửi yêu cầu xác nhận hoàn thành buổi tập, nếu Học viên không xác nhận và không gửi khiếu nại trong vòng 24 giờ, hệ thống sẽ tự động chuyển buổi tập sang trạng thái 'Hoàn thành' (COMPLETED) và trừ 1 buổi tập trong gói của học viên. | Following a Trainer's completion verification submission, if the Customer neither confirms nor disputes within 24 hours, the system automatically transitions the workout session to 'COMPLETED' status and deducts 1 session from the customer's package balance. |
| **BR-104** | Reschedule Request Expiration | Yêu cầu đổi lịch tập nếu không được đối phương phản hồi chấp thuận trước thời điểm bắt đầu buổi tập tối thiểu 2 tiếng sẽ tự động hết hạn và bị hủy (EXPIRED); buổi tập giữ nguyên lịch ban đầu. | A pending session reschedule request that is not approved by the counterpart at least 2 hours prior to scheduled session start time automatically expires (EXPIRED); the original session schedule remains in effect. |

---

<a id="module-8"></a>
## 8. Giáo Án Tập Luyện, Bài Tập Chuẩn & Trí Tuệ Nhân Tạo AI (Workouts, Exercises & AI Engine)

> **Mô tả phạm vi nghiệp vụ:** Thư viện bài tập chuẩn, nhật ký buổi tập, giới hạn sinh lý 1RM/InBody, cơ chế kiểm duyệt giáo án AI, versioning giáo án, phạm vi bài tập tự tạo và hàng rào an toàn AI guardrails.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-034** | Workout Management | Mọi bài tập trong cơ sở dữ liệu chuẩn bắt buộc phải có đường dẫn video thị phạm chuẩn, hướng dẫn an toàn và mức độ khó (1-5 sao). | All exercises in standard database must have video demonstration URL, safety precautions, and difficulty rating. |
| **BR-035** | Workout Management | Video hướng dẫn bài tập phải được lưu trữ trên hạ tầng CDN tốc độ cao hoặc dịch vụ phát trực tuyến bảo mật có chứng chỉ SSL. | Exercise video URLs must be hosted on high-availability CDN or approved video streaming providers with SSL. |
| **BR-036** | Workout Logging | Nhật ký buổi tập của hội viên không được chỉnh sửa hoặc ghi lùi ngày quá 24 giờ sau khi buổi tập thực tế đã kết thúc. | Member workout logs cannot be modified or backdated more than 24 hours after session completion. |
| **BR-037** | Workout Logging | Hệ thống tự động tính toán tổng khối lượng vận động (Sets x Reps x Mức tạ) và ước tính lượng calo tiêu hao của từng buổi tập. | System automatically computes cumulative volume (Sets x Reps x Weight) and estimated calories burned per workout. |
| **BR-038** | Fitness Progress | Dữ liệu đo chỉ số cơ thể phải nằm trong khoảng sinh lý cho phép của con người (ví dụ: cân nặng từ 30 kg đến 250 kg). | Body measurement logs (weight, body fat %, muscle mass) must enforce realistic physical bounds (e.g., weight 30-250 kg). |
| **BR-039** | Fitness Progress | Kỷ lục nâng tạ cá nhân (1RM) chỉ được hệ thống ghi nhận khi mức tạ mới vượt mốc cũ với số rep thực hiện đúng chuẩn kỹ thuật. | Personal record (1RM) is only updated when logged weight exceeds previous maximum with verified completed repetitions. |
| **BR-044** | AI Workout Engine | Giáo án do AI đề xuất luôn mặc định ở trạng thái 'Bản nháp', bắt buộc phải được PT kiểm duyệt chuyên môn mới được kích hoạt. | AI-generated workout plans default to 'Draft' status and require mandatory review and approval by a certified PT. |
| **BR-045** | AI Workout Engine | Cấu hình prompt của AI bắt buộc phải truyền đủ thông tin chấn thương, trình độ tập, thiết bị sẵn có và tần suất tập của học viên. | AI system prompt must incorporate member injury profile, experience level, available equipment, and goal frequency. |
| **BR-046** | Plan Versioning | Khi chỉnh sửa giáo án đang kích hoạt, hệ thống tự động nhảy version (v1.0 -> v1.1) và lưu trữ bản cũ để đối chiếu lịch sử tập. | Modifying an active workout plan increments version number (e.g., v1.0 to v1.1) and archives previous configuration. |
| **BR-047** | Plan Publishing | Khi bấm kích hoạt giáo án mới, toàn bộ các giáo án đang hoạt động trước đó của học viên đó sẽ tự động chuyển sang lưu trữ (Archived). | Publishing a new workout plan automatically archives any prior active plan for that specific member. |
| **BR-050** | Custom Exercises | Bài tập do PT tự tạo chỉ hiển thị nội bộ cho các học viên của chính PT đó, trừ khi được Admin kiểm duyệt đưa vào thư viện chung. | Trainer-created custom exercises are scoped privately to that Trainer's assigned students unless approved by Admin. |
| **BR-051** | Workout Milestones | Huy hiệu thành tích (ví dụ: Hoàn thành 50 buổi tập, Đạt mốc Bench Press 100kg) là bất biến và không thể thu hồi sau khi đã trao. | Milestones badges (e.g., 50 Sessions Completed, 100 kg Bench Press) are permanently immutable once awarded. |
| **BR-086** | Standard Exercise DB | Chỉ có Admin, Quản lý hoặc huấn luyện viên được ủy quyền mới được thêm hoặc sửa các hướng dẫn kỹ thuật chuẩn trong thư viện bài tập. | Only Admins, Managers, or authorized trainers can create or modify standard technical guidelines in the exercise library. |
| **BR-091** | AI Safety Guardrails | Trợ lý AI bắt buộc phải từ chối tự động các yêu cầu tạo giáo án quá tải nguy hiểm (ví dụ: trên 30 hiệp nặng cho một nhóm cơ/ngày). | AI workout generator must reject prompts that request dangerous training volumes (e.g., > 30 heavy sets per muscle group). |
| **BR-092** | AI Prompt Versioning | Mọi thay đổi trong system prompt của AI, ví dụ mẫu và tham số nhiệt độ (temperature) đều phải gắn tag phiên bản và điểm kiểm thử. | Updates to AI system prompts, few-shot examples, and model temperature must be logged with version tags and test scores. |

---

<a id="module-9"></a>
## 9. Quản Trị Nội Dung, Đánh Giá & Truyền Thông (Content, Reviews & Communications)

> **Mô tả phạm vi nghiệp vụ:** Kiểm duyệt bài viết blog, bot lọc từ ngữ thô tục, điều kiện gửi đánh giá, tính điểm sao PT lăn lộn 12 tháng, phản hồi đánh giá, mã hóa tin nhắn chat và thông báo đẩy đa kênh.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-052** | Content Management | Bài viết blog cẩm nang phải qua kiểm duyệt nội dung, chỉ tài khoản có quyền Admin hoặc Manager mới được phép xuất bản. | Blog posts must undergo editorial review and can only be published by accounts with Admin or Manager privileges. |
| **BR-053** | Content Management | Bài viết bị xóa sẽ chuyển vào thùng rác (Soft-delete); việc xóa vĩnh viễn khỏi database yêu cầu quyền quản trị cơ sở dữ liệu cao nhất. | Blog articles support soft-delete; hard-delete from database requires super-admin database script execution. |
| **BR-054** | Review Moderation | Đánh giá chứa từ ngữ thô tục, công kích hoặc quảng cáo rác sẽ tự động bị bot lọc chặn lại và đưa vào danh sách kiểm duyệt. | Reviews containing profanity, hate speech, or competitor spam are automatically flagged and quarantined by filter bot. |
| **BR-055** | Review Moderation | Chỉ những hội viên đã check-in phòng gym tối thiểu 5 lần hoặc hoàn thành ít nhất 1 buổi PT mới được quyền viết đánh giá. | Only Members with at least 5 gym check-ins or 1 completed PT session are eligible to submit public reviews. |
| **BR-056** | Trainer Rating | Điểm đánh giá sao của PT được tính bằng trung bình trọng số của tất cả các đánh giá thực tế từ học viên trong 12 tháng gần nhất. | Trainer rating score is calculated as a rolling 12-month weighted average of all verified customer reviews. |
| **BR-057** | Review Reply | Huấn luyện viên chỉ được đăng duy nhất 1 phản hồi cho mỗi đánh giá của học viên; các lần chỉnh sửa phản hồi đều được lưu vết. | Trainers can post exactly one public response per member review; edited responses maintain revision history. |
| **BR-058** | Communications | Tin nhắn chat giữa Hội viên và PT được mã hóa đường truyền (TLS 1.3) và mã hóa lưu trữ cơ sở dữ liệu theo tiêu chuẩn AES-256. | Chat messages between Member and Trainer are encrypted in transit (TLS 1.3) and stored with AES-256 at rest. |
| **BR-059** | Communications | Thông báo đẩy (Push notification) phải được gửi qua FCM/APNs trong vòng 3 giây kể từ khi phát sinh sự kiện kích hoạt. | Push notifications are dispatched via FCM/APNs within 3 seconds of triggering event (booking, cancel, reminder). |
| **BR-060** | Expiration Alert | Hệ thống tự động gửi thông báo nhắc hạn gói tập theo các mốc: 14 ngày, 7 ngày, 3 ngày và 24 giờ trước khi hết hạn. | System triggers automatic package expiration notifications at 14 days, 7 days, 3 days, and 24 hours prior to expiry. |
| **BR-087** | Public Review Display | Đánh giá của hội viên chỉ được hiển thị công khai trên website sau khi vượt qua bộ lọc từ khóa tự động và kiểm duyệt của Admin. | Reviews are published publicly only after automated profanity screening and manual admin audit approval. |

---

<a id="module-10"></a>
## 10. Vận Hành Cơ Sở, Quản Lý Ca Trực & Thiết Bị (Operations, Equipment & Staff Rostering)

> **Mô tả phạm vi nghiệp vụ:** Quản lý tài khoản nhân viên lễ tân, chốt lịch trực 48h trước tuần mới, theo dõi máy tập và tự động ẩn máy đang bảo trì khỏi hệ thống tạo bài tập.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-074** | Staff Management | Quản lý phòng gym có quyền tạo và điều hành các tài khoản nhân viên lễ tân trực thuộc phòng gym phụ trách. | Gym Manager can only create and manage Staff accounts assigned exclusively to the gym facility. |
| **BR-075** | Staff Shift Roster | Lịch phân ca trực hàng tuần của nhân viên lễ tân phải được quản lý chốt và ban hành trước thời điểm bắt đầu tuần mới ít nhất 48 giờ. | Staff shift rosters must be finalized and published at least 48 hours prior to the start of the operational work week. |
| **BR-078** | Equipment Inventory | Hồ sơ máy tập phải ghi rõ số seri, ngày mua, hạn bảo hành và chu kỳ bảo trì định kỳ do nhà sản xuất quy định. | Gym equipment records must track serial number, purchase date, warranty expiration, and manufacturer maintenance interval. |
| **BR-079** | Equipment Safety | Thiết bị máy tập có trạng thái 'Đang bảo trì' sẽ tự động bị ẩn trên ứng dụng để PT và học viên không chọn vào bài tập hôm đó. | Machines marked 'Under Maintenance' are flagged in the workout engine to prevent inclusion in assigned training routines. |

---

<a id="module-11"></a>
## 11. Kế Toán Kép, Báo Cáo Doanh Thu & Kiểm Toán Tài Chính (Accounting, Audit & Financial Reporting)

> **Mô tả phạm vi nghiệp vụ:** Nguyên tắc kế toán kép cân bằng Nợ/Có, phân quyền xem doanh thu vận hành vs sổ sách P&L toàn diện, đóng dấu watermark chống chỉnh sửa file xuất báo cáo và tổng hợp EBITDA.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-067** | Financial Audit | Hệ thống kế toán kép bắt buộc phải cân bằng tuyệt đối giữa các tài khoản ghi nợ và ghi có (tạm giữ, doanh thu, hoàn tiền). | Double-entry bookkeeping ledger must balance all debits and credits across escrow, revenue, and refund accounts. |
| **BR-068** | Revenue Reporting | Quản lý phòng gym được xem doanh thu vận hành; xem toàn bộ sổ sách tài chính P&L là đặc quyền của Admin/Chủ sở hữu. | Gym Manager can view operational revenue data; full profit & loss (P&L) financial ledger is restricted to Admin / Owner. |
| **BR-069** | Financial Export | Báo cáo tài chính xuất ra (Excel/PDF) bắt buộc được đóng dấu chìm tên người xuất, thời gian và mã checksum chống sửa đổi. | Financial exports (Excel/PDF) are stamped with requesting user watermark, timestamp, and immutable export checksum. |
| **BR-089** | Financial Revenue Consolidation | Báo cáo tài chính tổng hợp phòng gym phải tự động tổng hợp nguồn thu thẻ, PT để phản ánh đúng lợi nhuận ròng (EBITDA). | Consolidated financial reports must automatically aggregate membership package and PT revenues to accurately reflect net operating profit (EBITDA). |
| **BR-090** | Revenue Stream Breakdown | Cơ cấu phân bổ doanh thu được hệ thống tính tự động dựa trên giao dịch thực tế của hội viên và buổi dạy của huấn luyện viên. | Revenue breakdown and commission formulas are computed automatically based on verified customer transactions and trainer sessions. |

---

<a id="module-12"></a>
## 12. Quản Trị Hệ Thống, Phân Quyền & Lưu Vết Nhật Ký (System Governance, RBAC & Audit Trail)

> **Mô tả phạm vi nghiệp vụ:** Ghi nhật ký hệ thống bất biến kèm IP và User ID, cơ chế xóa mềm (Soft-delete), phân quyền Admin/Manager, tra cứu tài khoản toàn diện và bảo vệ tham số cấu hình trọng yếu.

| Mã BR | Phân Nhóm Con | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt) | Conditions / Constraints (Tiếng Anh) |
| :---: | :--- | :--- | :--- |
| **BR-072** | Audit Trail | Toàn bộ các thao tác thay đổi dữ liệu trên hệ thống bắt buộc phải ghi nhật ký bất biến kèm mã định danh người dùng và địa chỉ IP. | All system mutations (create, update, delete, status change) must write an append-only log record with actor ID and IP. |
| **BR-073** | Soft Delete | Hồ sơ người dùng, gói tập và bài tập áp dụng cơ chế xóa mềm (is_deleted=true) để bảo toàn tính toàn vẹn liên kết dữ liệu cũ. | User accounts, packages, and exercises utilize soft-deletion (is_deleted flag) to maintain referential integrity. |
| **BR-080** | Manager Assignment | Admin phân quyền cho Quản lý phòng gym; mỗi người dùng chỉ được truy cập và thực hiện các chức năng phù hợp với quyền hạn được cấp. | Admin authorizes permissions for Gym Managers; each user is restricted to access and perform only functions corresponding to their assigned privilege scope. |
| **BR-081** | Manager Privileges | Quản lý phòng gym không có thẩm quyền sửa đổi cấu hình toàn cục hệ thống, khung hoa hồng chung hay tài khoản của Super Admin. | Gym Managers cannot modify system-wide global parameters, financial commission tiers, or super-admin accounts. |
| **BR-082** | User Administration | Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym. | Admin can search, filter, inspect, and export user profiles across all roles throughout the entire gym management system. |
| **BR-088** | System Configuration | Việc thay đổi các tham số hệ thống trọng yếu (chu kỳ đổi QR, hạn hoàn tiền) bắt buộc phải có sự xác nhận của Admin. | Modifying critical global system parameters (QR refresh interval, refund eligible window) strictly requires Admin confirmation. |

---

<a id="master-reference-table"></a>
## 13. Bảng Tra Cứu Toàn Bộ 100 Business Rules (Master Reference Table)

Bảng dưới đây tổng hợp tuần tự toàn bộ 100 quy tắc từ `BR-001` đến `BR-100` theo dữ liệu nguyên bản để thuận tiện tra cứu nhanh theo mã định danh:

| STT | Mã BR | Phân Nhóm Nghiệp Vụ | Điều Kiện & Ràng Buộc Nghiệp Vụ (Tiếng Việt Chi Tiết) | Conditions / Constraints (Tiếng Anh) |
| :---: | :---: | :--- | :--- | :--- |
| 01 | **BR-001** | General Access | Khách vãng lai có quyền xem công khai thông tin phòng gym, giờ mở cửa, tiện ích và thông tin liên hệ mà không cần đăng nhập. | System must allow public read-only access to gym facility information, public amenities, operating hours, and contact details without authentication. |
| 02 | **BR-002** | Authentication | Email và số điện thoại phải là duy nhất trên toàn bộ cơ sở dữ liệu người dùng, không được phép trùng lặp giữa các tài khoản. | Email and phone number must be unique across all user records in the entire database. |
| 03 | **BR-003** | Authentication | Mật khẩu đăng ký phải có tối thiểu 8 ký tự, bao gồm ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số và 1 ký tự đặc biệt. | Registration password must contain at least 8 characters, including 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special symbol. |
| 04 | **BR-004** | Authentication | Kích hoạt tài khoản mới bắt buộc xác thực qua mã OTP 6 chữ số gửi qua email/SMS trong thời hạn hiệu lực tối đa 10 phút. | Account activation requires email/SMS 6-digit OTP verification within 10 minutes from issuance. |
| 05 | **BR-005** | Authentication | Tài khoản bị tạm khóa đăng nhập 30 phút nếu nhập sai mật khẩu liên tiếp 5 lần để phòng chống tấn công dò mật khẩu (brute-force). | Account must be locked for 30 minutes after 5 consecutive failed login attempts. |
| 06 | **BR-006** | Authentication | Phiên đăng nhập (JWT token) có thời hạn 7 ngày trên trình duyệt web. | JWT session token expires strictly after 7 days on web browsers. |
| 07 | **BR-007** | Authentication | Liên kết hoặc mã OTP đặt lại mật khẩu chỉ có giá trị sử dụng đúng 1 lần và tự động hủy sau 15 phút kể từ khi tạo. | Password reset link/token is valid for a single use only and expires strictly after 15 minutes. |
| 08 | **BR-008** | Authentication | Mật khẩu mới được đổi không được trùng với bất kỳ mật khẩu nào trong 3 lần thay đổi mật khẩu gần nhất của người dùng. | New password cannot match any of the previous 3 historical passwords of the user. |
| 09 | **BR-009** | Trainer Directory | Chỉ những Huấn luyện viên có trạng thái hoạt động (Active) và đã được Quản lý duyệt bằng cấp mới hiển thị trên danh mục công khai. | Only Trainers with active status and approved certifications are visible in public directory searches. |
| 10 | **BR-010** | Trainer Directory | Bộ lọc tìm kiếm PT phải hỗ trợ sắp xếp linh hoạt theo điểm đánh giá sao, đơn giá, chuyên môn bộ môn và khung giờ làm việc. | Trainer search filter results must support sorting by rating, hourly rate, specialty, and availability. |
| 11 | **BR-011** | Trainer Profile | Hồ sơ PT bắt buộc hiển thị huy hiệu xác thực bằng cấp, điểm đánh giá trung bình và tổng số buổi dạy thực tế đã hoàn thành. | Trainer profile must display verified badges for verified degrees, average review score, and total completed sessions. |
| 12 | **BR-012** | Trainer Profile | Số điện thoại cá nhân và địa chỉ riêng của Huấn luyện viên phải được che giấu, chỉ hiển thị kênh nhắn tin nội bộ của ứng dụng. | Phone numbers and private personal contact information of Trainers are masked from public/guest view. |
| 13 | **BR-013** | Trainer Onboarding | Ứng viên PT bắt buộc phải tải lên ít nhất một chứng chỉ thể hình hợp lệ do các tổ chức uy tín cấp (NASM, ACE, FISAF hoặc tương đương). | Trainer applicant must upload at least one valid nationally or internationally accredited fitness certificate (e.g., NASM, ACE, FISAF). |
| 14 | **BR-014** | Trainer Onboarding | Chứng chỉ tải lên luôn ở trạng thái 'Chờ duyệt', chỉ có hiệu lực khi Quản lý phòng gym trực tiếp kiểm tra và bấm phê duyệt. | Uploaded certificates remain in 'Pending Verification' until explicitly approved by Gym Manager. |
| 15 | **BR-015** | Member Profile | Hội viên được sửa thông tin liên hệ tự do, nhưng việc thay đổi số CCCD/CMND và Họ tên bắt buộc phải do Lễ tân quầy đối soát. | Member profiles can be updated at any time, but National ID/Citizen ID and Full Name changes require Staff audit. |
| 16 | **BR-016** | Member Profile | Ảnh đại diện tải lên bắt buộc phải có định dạng JPG hoặc PNG, dung lượng tối đa không vượt quá 5 MB. | Profile photo upload must be in JPG/PNG format and not exceed 5 MB in file size. |
| 17 | **BR-017** | Medical Survey | Bảng khảo sát sức khỏe là bắt buộc đối với hội viên trước khi mua gói tập đầu tiên hoặc đặt lịch tập buổi đầu tiên. | Health survey is mandatory prior to first-time package purchase or first training session booking. |
| 18 | **BR-018** | Medical Survey | Dữ liệu khảo sát y tế bắt buộc thu thập tiền sử bệnh tim mạch, hen suyễn, huyết áp và các chấn thương cột sống/xương khớp. | Survey data must record medical history, chronic cardiovascular conditions, asthma, and spinal/joint injuries. |
| 19 | **BR-019** | Medical Survey | Khách có tiền sử chấn thương nặng sẽ kích hoạt cơ chế loại trừ tự động các bài tập nguy hiểm (Squat/Deadlift nặng) trong thuật toán AI. | Severe injury flags trigger automatic exclusion of high-impact exercises (e.g., heavy Barbell Squats, Deadlifts) in AI workout engine. |
| 20 | **BR-020** | Member Availability | Hội viên được cài đặt tối đa 3 khung giờ rảnh ưu tiên trong tuần để hệ thống tự động gợi ý lịch tập phù hợp với PT. | Members can configure up to 3 preferred recurring weekly time slots for automated matchmaking and scheduling recommendations with PTs. |
| 21 | **BR-021** | Member Availability | Khung giờ rảnh thiết lập không được trùng lặp với các ca tập PT đã xác nhận trước đó hoặc các khung giờ trong quá khứ. | Availability slots cannot overlap with previously confirmed personal training sessions or past time blocks. |
| 22 | **BR-022** | Member Dashboard | Bảng điều khiển hội viên phải cập nhật thời gian đếm ngược hạn dùng gói tập và số buổi PT còn lại theo thời gian thực. | Dashboard must refresh active package expiration countdown and remaining PT session counter in real time. |
| 23 | **BR-023** | Member Dashboard | Chỉ số tiến độ hiển thị % thay đổi của BMI, khối lượng cơ xương và tỷ lệ mỡ cơ thể dựa trên các lần đo chỉ số InBody định kỳ. | Progress metrics display percentage change in BMI, skeletal muscle mass, and body fat percentage based on InBody logs. |
| 24 | **BR-024** | Package Management | Gói tập phòng gym phải quy định rõ thời hạn hiệu lực tính theo ngày (30, 90, 365 ngày) và phạm vi quyền lợi dịch vụ. | Membership packages must specify validity duration in days (e.g., 30, 90, 365 days) and service benefits scope. |
| 25 | **BR-025** | Package Management | Một hội viên không được sở hữu quá 2 gói tập gym cùng phân hạng dịch vụ có hiệu lực song song tại cùng một thời điểm. | A Member cannot hold more than 2 active concurrent membership packages of the identical package tier. |
| 26 | **BR-026** | Package Management | Gói thuê PT được bán theo số lượng buổi tập (10, 20, 30 buổi) kèm thời hạn sử dụng tối đa tương ứng (ví dụ: 60, 120 ngày). | PT packages are sold in session bundles (e.g., 10, 20, 30 sessions) with explicit maximum validity windows. |
| 27 | **BR-027** | Package Management | Các buổi tập PT chưa sử dụng sẽ tự động hết hạn và bị vô hiệu hóa khi thời hạn của gói tập kết thúc về 0 ngày. | Unused PT sessions automatically expire and become void once the package validity duration reaches zero. |
| 28 | **BR-028** | Payment Processing | Mọi giao dịch thanh toán phải sinh mã hóa đơn duy nhất tăng dần, không thể sửa/xóa và ghi nhận nhật ký thời gian đối soát. | All financial transactions must generate an immutable, monotonically increasing receipt number and timestamped audit log. |
| 29 | **BR-029** | Payment Processing | Cổng thanh toán trực tuyến bắt buộc phải trả về thông báo xác thực IPN thành công thì hệ thống mới kích hoạt gói dịch vụ. | Supported online payment gateways (VNPay, MoMo, ZaloPay, Credit Card) must confirm IPN callback before activating packages. |
| 30 | **BR-030** | Payment Processing | Đơn hàng thanh toán chưa hoàn tất sẽ tự động bị hủy và giải phóng khỏi hàng đợi sau 15 phút không có tương tác. | Incomplete checkout orders are automatically cancelled and purged from pending queue after 15 minutes of inactivity. |
| 31 | **BR-031** | Check-in Access | Mã QR vào cửa của hội viên không tự động đổi mới. | Member dynamic QR code must regenerate every 45 seconds using time-based HMAC encryption to prevent screenshot sharing. |
| 32 | **BR-032** | Check-in Access | Cửa kiểm soát ra vào chỉ mở khi hội viên sở hữu gói tập còn hạn và đúng khung giờ được phép tập. | Access turnstile only unlocks if the member possesses an active membership package valid for the current training time slot. |
| 33 | **BR-033** | Check-in Access | Hai lần quét mã liên tiếp của cùng một tài khoản tại phòng gym phải cách nhau tối thiểu 5 phút để tránh quét hộ người khác. | Consecutive QR check-ins with the same member account at the gym are subject to a minimum 5-minute cooldown to prevent proxy scanning. |
| 34 | **BR-034** | Workout Management | Mọi bài tập trong cơ sở dữ liệu chuẩn bắt buộc phải có đường dẫn video thị phạm chuẩn, hướng dẫn an toàn và mức độ khó (1-5 sao). | All exercises in standard database must have video demonstration URL, safety precautions, and difficulty rating. |
| 35 | **BR-035** | Workout Management | Video hướng dẫn bài tập phải được lưu trữ trên hạ tầng CDN tốc độ cao hoặc dịch vụ phát trực tuyến bảo mật có chứng chỉ SSL. | Exercise video URLs must be hosted on high-availability CDN or approved video streaming providers with SSL. |
| 36 | **BR-036** | Workout Logging | Nhật ký buổi tập của hội viên không được chỉnh sửa hoặc ghi lùi ngày quá 24 giờ sau khi buổi tập thực tế đã kết thúc. | Member workout logs cannot be modified or backdated more than 24 hours after session completion. |
| 37 | **BR-037** | Workout Logging | Hệ thống tự động tính toán tổng khối lượng vận động (Sets x Reps x Mức tạ) và ước tính lượng calo tiêu hao của từng buổi tập. | System automatically computes cumulative volume (Sets x Reps x Weight) and estimated calories burned per workout. |
| 38 | **BR-038** | Fitness Progress | Dữ liệu đo chỉ số cơ thể phải nằm trong khoảng sinh lý cho phép của con người (ví dụ: cân nặng từ 30 kg đến 250 kg). | Body measurement logs (weight, body fat %, muscle mass) must enforce realistic physical bounds (e.g., weight 30-250 kg). |
| 39 | **BR-039** | Fitness Progress | Kỷ lục nâng tạ cá nhân (1RM) chỉ được hệ thống ghi nhận khi mức tạ mới vượt mốc cũ với số rep thực hiện đúng chuẩn kỹ thuật. | Personal record (1RM) is only updated when logged weight exceeds previous maximum with verified completed repetitions. |
| 40 | **BR-040** | Session Booking | Học viên phải đặt lịch hẹn buổi tập với Huấn luyện viên trước thời điểm bắt đầu tối thiểu 12 tiếng. | PT session booking requires at least 12 hours advance notice before session scheduled start time. |
| 41 | **BR-041** | Session Verification | Buổi tập chỉ được chuyển sang trạng thái 'Hoàn thành' khi cả Hội viên và PT cùng xác nhận qua mã OTP hoặc chữ ký điện tử kép. | Session is verified as 'Completed' only when both Member and PT confirm via OTP or dual electronic signature. |
| 42 | **BR-042** | Rescheduling | Cho phép đổi lịch hẹn buổi tập tối đa trước 4 tiếng; mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần. | Session rescheduling is permitted up to 4 hours prior to start time; max 2 reschedules allowed per booked session. |
| 43 | **BR-043** | Cancellation | Hủy lịch hẹn dưới 4 tiếng trước giờ tập bị coi là 'Hủy muộn' và bị trừ 1 buổi tập trong gói của hội viên. | Cancellation under 4 hours before session is classified as 'Late Cancellation' and forfeits 1 session entitlement. |
| 44 | **BR-044** | AI Workout Engine | Giáo án do AI đề xuất luôn mặc định ở trạng thái 'Bản nháp', bắt buộc phải được PT kiểm duyệt chuyên môn mới được kích hoạt. | AI-generated workout plans default to 'Draft' status and require mandatory review and approval by a certified PT. |
| 45 | **BR-045** | AI Workout Engine | Cấu hình prompt của AI bắt buộc phải truyền đủ thông tin chấn thương, trình độ tập, thiết bị sẵn có và tần suất tập của học viên. | AI system prompt must incorporate member injury profile, experience level, available equipment, and goal frequency. |
| 46 | **BR-046** | Plan Versioning | Khi chỉnh sửa giáo án đang kích hoạt, hệ thống tự động nhảy version (v1.0 -> v1.1) và lưu trữ bản cũ để đối chiếu lịch sử tập. | Modifying an active workout plan increments version number (e.g., v1.0 to v1.1) and archives previous configuration. |
| 47 | **BR-047** | Plan Publishing | Khi bấm kích hoạt giáo án mới, toàn bộ các giáo án đang hoạt động trước đó của học viên đó sẽ tự động chuyển sang lưu trữ (Archived). | Publishing a new workout plan automatically archives any prior active plan for that specific member. |
| 48 | **BR-048** | Live Tracking | Trong chế độ theo dõi trực tiếp (Live Workout), một PT chỉ được mở 1 phiên tập với đúng 1 học viên tại cùng một thời điểm. | Live workout session mode limits PT to managing exactly one active live workout tracker at any concurrent timestamp. |
| 49 | **BR-049** | InBody Records | Dữ liệu đo máy InBody đồng bộ vào hệ thống phải có mã phần cứng máy đo và dấu thời gian hợp lệ để chống giả mạo số liệu. | InBody measurement sync requires unique device hardware ID and timestamp validation to prevent spoofing. |
| 50 | **BR-050** | Custom Exercises | Bài tập do PT tự tạo chỉ hiển thị nội bộ cho các học viên của chính PT đó, trừ khi được Admin kiểm duyệt đưa vào thư viện chung. | Trainer-created custom exercises are scoped privately to that Trainer's assigned students unless approved by Admin. |
| 51 | **BR-051** | Workout Milestones | Huy hiệu thành tích (ví dụ: Hoàn thành 50 buổi tập, Đạt mốc Bench Press 100kg) là bất biến và không thể thu hồi sau khi đã trao. | Milestones badges (e.g., 50 Sessions Completed, 100 kg Bench Press) are permanently immutable once awarded. |
| 52 | **BR-052** | Content Management | Bài viết blog cẩm nang phải qua kiểm duyệt nội dung, chỉ tài khoản có quyền Admin hoặc Manager mới được phép xuất bản. | Blog posts must undergo editorial review and can only be published by accounts with Admin or Manager privileges. |
| 53 | **BR-053** | Content Management | Bài viết bị xóa sẽ chuyển vào thùng rác (Soft-delete); việc xóa vĩnh viễn khỏi database yêu cầu quyền quản trị cơ sở dữ liệu cao nhất. | Blog articles support soft-delete; hard-delete from database requires super-admin database script execution. |
| 54 | **BR-054** | Review Moderation | Đánh giá chứa từ ngữ thô tục, công kích hoặc quảng cáo rác sẽ tự động bị bot lọc chặn lại và đưa vào danh sách kiểm duyệt. | Reviews containing profanity, hate speech, or competitor spam are automatically flagged and quarantined by filter bot. |
| 55 | **BR-055** | Review Moderation | Chỉ những hội viên đã check-in phòng gym tối thiểu 5 lần hoặc hoàn thành ít nhất 1 buổi PT mới được quyền viết đánh giá. | Only Members with at least 5 gym check-ins or 1 completed PT session are eligible to submit public reviews. |
| 56 | **BR-056** | Trainer Rating | Điểm đánh giá sao của PT được tính bằng trung bình trọng số của tất cả các đánh giá thực tế từ học viên trong 12 tháng gần nhất. | Trainer rating score is calculated as a rolling 12-month weighted average of all verified customer reviews. |
| 57 | **BR-057** | Review Reply | Huấn luyện viên chỉ được đăng duy nhất 1 phản hồi cho mỗi đánh giá của học viên; các lần chỉnh sửa phản hồi đều được lưu vết. | Trainers can post exactly one public response per member review; edited responses maintain revision history. |
| 58 | **BR-058** | Communications | Tin nhắn chat giữa Hội viên và PT được mã hóa đường truyền (TLS 1.3) và mã hóa lưu trữ cơ sở dữ liệu theo tiêu chuẩn AES-256. | Chat messages between Member and Trainer are encrypted in transit (TLS 1.3) and stored with AES-256 at rest. |
| 59 | **BR-059** | Communications | Thông báo đẩy (Push notification) phải được gửi qua FCM/APNs trong vòng 3 giây kể từ khi phát sinh sự kiện kích hoạt. | Push notifications are dispatched via FCM/APNs within 3 seconds of triggering event (booking, cancel, reminder). |
| 60 | **BR-060** | Expiration Alert | Hệ thống tự động gửi thông báo nhắc hạn gói tập theo các mốc: 14 ngày, 7 ngày, 3 ngày và 24 giờ trước khi hết hạn. | System triggers automatic package expiration notifications at 14 days, 7 days, 3 days, and 24 hours prior to expiry. |
| 61 | **BR-061** | POS Transactions | Hóa đơn điện tử hợp lệ theo quy định cơ quan thuế được hệ thống tự động xuất và gửi về email khách trong vòng 24 giờ. | POS cash transactions must balance with physical cash drawer at end-of-shift reconciliation before handover. |
| 62 | **BR-062** | Invoice Generation | Hóa đơn điện tử hợp lệ theo quy định cơ quan thuế được hệ thống tự động xuất và gửi về email khách trong vòng 24 giờ. | System generates electronic VAT invoice compliant with tax authority format within 24 hours of payment settlement. |
| 63 | **BR-063** | Refund Eligibility | Yêu cầu hoàn tiền chỉ hợp lệ khi được gửi trong vòng 30 ngày dương lịch kể từ ngày khách thanh toán mua gói tập. | Refund request is only eligible if submitted within 30 calendar days from original package purchase date. |
| 64 | **BR-064** | Refund Calculation | Số tiền hoàn lại = Giá trị gói mua - (Số buổi đã tập x Đơn giá buổi lẻ) - 15% Phí quản lý và vận hành hợp đồng. | Refund payout = Package Value - (Used Sessions x Single Session Base Price) - 15% Administrative Cancellation Fee. |
| 65 | **BR-065** | Refund Approval | Quy trình hoàn tiền 2 cấp: Quản lý phòng gym đối soát sơ duyệt hồ sơ; Admin / Chủ phòng gym phê duyệt lệnh chi tiền cuối cùng. | 2-Tier refund authorization: Gym Manager performs audit and pre-approval; Super Admin / Owner issues final disbursement. |
| 66 | **BR-066** | Commission Clawback | Khi đơn hoàn tiền gói PT được duyệt, toàn bộ số tiền hoa hồng đang ở trạng thái 'Pending' của gói đó sẽ bị thu hồi ngay lập tức. | When a PT package refund is approved, all unearned pending commission balances allocated to that package are revoked instantly. |
| 67 | **BR-067** | Financial Audit | Hệ thống kế toán kép bắt buộc phải cân bằng tuyệt đối giữa các tài khoản ghi nợ và ghi có (tạm giữ, doanh thu, hoàn tiền). | Double-entry bookkeeping ledger must balance all debits and credits across escrow, revenue, and refund accounts. |
| 68 | **BR-068** | Revenue Reporting | Quản lý phòng gym được xem doanh thu vận hành; xem toàn bộ sổ sách tài chính P&L là đặc quyền của Admin/Chủ sở hữu. | Gym Manager can view operational revenue data; full profit & loss (P&L) financial ledger is restricted to Admin / Owner. |
| 69 | **BR-069** | Financial Export | Báo cáo tài chính xuất ra (Excel/PDF) bắt buộc được đóng dấu chìm tên người xuất, thời gian và mã checksum chống sửa đổi. | Financial exports (Excel/PDF) are stamped with requesting user watermark, timestamp, and immutable export checksum. |
| 70 | **BR-070** | Facility Operations | Tủ đồ thông minh được gán trực tiếp theo phiên check-in của hội viên và tự động giải phóng khi hội viên quét mã check-out ra về. | Locker assignment is linked directly to active check-in session and automatically releases upon gym check-out. |
| 71 | **BR-071** | Amenity Allocation | Khăn tập và tiện ích miễn phí được phát theo đúng tiêu chuẩn hạng thẻ (ví dụ: Hạng VIP được 2 khăn, Hạng Thường được 1 khăn). | Complimentary towels and amenities are limited to package entitlement tiers (e.g., VIP: 2 towels, Standard: 1 towel). |
| 72 | **BR-072** | Audit Trail | Toàn bộ các thao tác thay đổi dữ liệu trên hệ thống bắt buộc phải ghi nhật ký bất biến kèm mã định danh người dùng và địa chỉ IP. | All system mutations (create, update, delete, status change) must write an append-only log record with actor ID and IP. |
| 73 | **BR-073** | Soft Delete | Hồ sơ người dùng, gói tập và bài tập áp dụng cơ chế xóa mềm (is_deleted=true) để bảo toàn tính toàn vẹn liên kết dữ liệu cũ. | User accounts, packages, and exercises utilize soft-deletion (is_deleted flag) to maintain referential integrity. |
| 74 | **BR-074** | Staff Management | Quản lý phòng gym có quyền tạo và điều hành các tài khoản nhân viên lễ tân trực thuộc phòng gym phụ trách. | Gym Manager can only create and manage Staff accounts assigned exclusively to the gym facility. |
| 75 | **BR-075** | Staff Shift Roster | Lịch phân ca trực hàng tuần của nhân viên lễ tân phải được quản lý chốt và ban hành trước thời điểm bắt đầu tuần mới ít nhất 48 giờ. | Staff shift rosters must be finalized and published at least 48 hours prior to the start of the operational work week. |
| 76 | **BR-076** | Account Deactivation | Khi một tài khoản bị vô hiệu hóa, toàn bộ phiên đăng nhập (JWT token) sẽ bị thu hồi và đăng xuất khỏi mọi thiết bị ngay lập tức. | Deactivating a user account immediately revokes all active JWT tokens and terminates active mobile sessions. |
| 77 | **BR-077** | Trainer Commission Tier | Tỷ lệ hoa hồng ca dạy theo cấp bậc (Junior 30%, Senior 40%, Master 50%) chỉ được phép điều chỉnh bởi Quản lý phòng gym hoặc Admin. | Commission rate tiers (Junior: 30%, Senior: 40%, Master: 50%) can only be adjusted by Gym Manager or Super Admin. |
| 78 | **BR-078** | Equipment Inventory | Hồ sơ máy tập phải ghi rõ số seri, ngày mua, hạn bảo hành và chu kỳ bảo trì định kỳ do nhà sản xuất quy định. | Gym equipment records must track serial number, purchase date, warranty expiration, and manufacturer maintenance interval. |
| 79 | **BR-079** | Equipment Safety | Thiết bị máy tập có trạng thái 'Đang bảo trì' sẽ tự động bị ẩn trên ứng dụng để PT và học viên không chọn vào bài tập hôm đó. | Machines marked 'Under Maintenance' are flagged in the workout engine to prevent inclusion in assigned training routines. |
| 80 | **BR-080** | Manager Assignment | Admin phân quyền cho Quản lý phòng gym; mỗi người dùng chỉ được truy cập và thực hiện các chức năng phù hợp với quyền hạn được cấp. | Admin authorizes permissions for Gym Managers; each user is restricted to access and perform only functions corresponding to their assigned privilege scope. |
| 81 | **BR-081** | Manager Privileges | Quản lý phòng gym không có thẩm quyền sửa đổi cấu hình toàn cục hệ thống, khung hoa hồng chung hay tài khoản của Super Admin. | Gym Managers cannot modify system-wide global parameters, financial commission tiers, or super-admin accounts. |
| 82 | **BR-082** | User Administration | Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym. | Admin can search, filter, inspect, and export user profiles across all roles throughout the entire gym management system. |
| 83 | **BR-083** | Data Privacy (GDPR) | Việc kết xuất dữ liệu hội viên phải tuân thủ bảo mật dữ liệu; mật khẩu và thông tin thẻ thanh toán bắt buộc phải bị che/xóa. | Member personal data exports must comply with privacy mandates; passwords and sensitive payment credentials are redacted. |
| 84 | **BR-084** | Membership Pricing | Việc điều chỉnh giá gói tập gym chỉ áp dụng cho các giao dịch mua mới; các gói hội viên đang chạy giữ nguyên theo giá hợp đồng cũ. | Changes to membership package pricing apply strictly to new purchases; existing active memberships honor contract terms. |
| 85 | **BR-085** | PT Bundle Pricing | Đơn giá các gói huấn luyện PT bắt buộc phải tuân thủ mức giá sàn quy định của phòng gym để đảm bảo chuẩn mực giá dịch vụ. | PT bundle rates must conform to gym minimum base price floors to maintain transparent pricing standards. |
| 86 | **BR-086** | Standard Exercise DB | Chỉ có Admin, Quản lý hoặc huấn luyện viên được ủy quyền mới được thêm hoặc sửa các hướng dẫn kỹ thuật chuẩn trong thư viện bài tập. | Only Admins, Managers, or authorized trainers can create or modify standard technical guidelines in the exercise library. |
| 87 | **BR-087** | Public Review Display | Đánh giá của hội viên chỉ được hiển thị công khai trên website sau khi vượt qua bộ lọc từ khóa tự động và kiểm duyệt của Admin. | Reviews are published publicly only after automated profanity screening and manual admin audit approval. |
| 88 | **BR-088** | System Configuration | Việc thay đổi các tham số hệ thống trọng yếu (chu kỳ đổi QR, hạn hoàn tiền) bắt buộc phải có sự xác nhận của Admin. | Modifying critical global system parameters (QR refresh interval, refund eligible window) strictly requires Admin confirmation. |
| 89 | **BR-089** | Financial Revenue Consolidation | Báo cáo tài chính tổng hợp phòng gym phải tự động tổng hợp nguồn thu thẻ, PT để phản ánh đúng lợi nhuận ròng (EBITDA). | Consolidated financial reports must automatically aggregate membership package and PT revenues to accurately reflect net operating profit (EBITDA). |
| 90 | **BR-090** | Revenue Stream Breakdown | Cơ cấu phân bổ doanh thu được hệ thống tính tự động dựa trên giao dịch thực tế của hội viên và buổi dạy của huấn luyện viên. | Revenue breakdown and commission formulas are computed automatically based on verified customer transactions and trainer sessions. |
| 91 | **BR-091** | AI Safety Guardrails | Trợ lý AI bắt buộc phải từ chối tự động các yêu cầu tạo giáo án quá tải nguy hiểm (ví dụ: trên 30 hiệp nặng cho một nhóm cơ/ngày). | AI workout generator must reject prompts that request dangerous training volumes (e.g., > 30 heavy sets per muscle group). |
| 92 | **BR-092** | AI Prompt Versioning | Mọi thay đổi trong system prompt của AI, ví dụ mẫu và tham số nhiệt độ (temperature) đều phải gắn tag phiên bản và điểm kiểm thử. | Updates to AI system prompts, few-shot examples, and model temperature must be logged with version tags and test scores. |
| 93 | **BR-093** | External OAuth | Đăng nhập qua bên thứ ba (chỉ duy nhất Google OAuth 2.0) bắt buộc phải giải mã và kiểm tra chữ ký điện tử của token trước khi cấp quyền truy cập vào hệ thống. | Third-party OAuth 2.0 authentication (Google OAuth only) must validate cryptographic token signature before user login. |
| 94 | **BR-094** | Work Schedule Management | Huấn luyện viên chỉ được phép đăng ký tối đa 1 ngày nghỉ trong một tuần và phải hoàn tất đăng ký trước ít nhất 7 ngày so với tuần áp dụng. | Trainers can register a maximum of 1 to 2 fixed days off per week, and registration must be submitted at least 7 days before the effective week. |
| 95 | **BR-095** | Personal Trainer Booking | Cho phép Customer xem biểu đồ lịch bận/rảnh trong 14 ngày tới của Trainer trước khi ấn nút thanh toán. | Customers are permitted to view the Trainer's 14-day busy/available schedule heatmap and booking availability before proceeding to payment. |
| 96 | **BR-096** | Schedule Compatibility | Tự động so sánh Member Availability của khách với Trainer Schedule. Nếu số ca trùng khớp < 2 ca/tuần, hiển thị màn hình cảnh báo mức độ tương thích lịch thấp. | System automatically cross-checks Customer's Member Availability against Trainer Schedule; if matching compatible slots are fewer than 2 slots/week, a low schedule compatibility warning modal is displayed. |
| 97 | **BR-097** | Trainer Capacity Limit | Một PT chỉ được phép kèm tối đa một số lượng học viên active cùng lúc (max_active_clients). Hạn mức mặc định theo cấp bậc: Junior PT: Tối đa 10 học viên; Senior PT: Tối đa 14 học viên; Master PT: Tối đa 18 học viên. Điều kiện Active: Học viên có hợp đồng gói PT còn hiệu lực và số buổi còn lại > 0. | Each Trainer is restricted to a maximum concurrent active client capacity (max_active_clients) based on rank: Junior PT: max 10 clients; Senior PT: max 14 clients; Master PT: max 18 clients. Active condition: Client possesses a valid PT contract and remaining sessions > 0. |
| 98 | **BR-098** | Booking Capacity Enforcement | Khi số lượng học viên active đạt mức tối đa (active_clients >= max_active_clients), hệ thống tự động chuyển trạng thái PT sang FULLY_BOOKED. Hệ thống vô hiệu hóa (disable) nút "Mua gói PT" trên trang cá nhân của PT (UC-06, UC-19). | When active clients reach maximum quota (active_clients >= max_active_clients), system automatically sets Trainer status to FULLY_BOOKED and disables the "Book Personal Trainer Package" button on PT profile and checkout screens (UC-06, UC-19). |
| 99 | **BR-099** | Schedule Saturation Warning | Nếu tổng số giờ đã được lên lịch cứng trong tuần của PT đạt >= 85% tổng số giờ làm việc đăng ký (UC-40.1), hệ thống sẽ hiển thị nhãn cảnh báo vàng: "Lịch tập tuần của HLV gần như đã kín, vui lòng cân nhắc trước khi mua". | If Trainer's committed weekly schedule hours reach >= 85% of registered available work hours (UC-40.1), system displays a yellow warning badge: "Trainer's weekly schedule is almost fully booked, please consider carefully before purchasing". |
| 100 | **BR-100** | Application Confirmation Notification | Ngay sau khi lưu đơn đăng ký thành công, hệ thống phải tự động gửi email xác nhận đến địa chỉ email của ứng viên HLV với nội dung thông báo hồ sơ đã được tiếp nhận và đang chờ Quản trị viên/Quản lý xét duyệt kèm thời gian phản hồi dự kiến. | Immediately upon successful trainer application creation, system must automatically dispatch a confirmation acknowledgment email to the applicant's email address indicating that the application has been received and is pending evaluation by Gym Management. |
| 101 | **BR-101** | Package Entitlement | Gói tập huấn luyện viên cá nhân (PT Package) mặc định bao gồm toàn quyền ra vào phòng gym và sử dụng tiện ích (Membership Access) trong suốt thời hạn hiệu lực của gói (durationDays). | Possession of an active Personal Trainer (PT) package automatically grants full gym entry and general facility access privileges (Membership Access) for the entire duration of the PT package (durationDays) without requiring a separate membership purchase. |
| 102 | **BR-102** | Package Extension | Trường hợp khách hàng đã sở hữu gói thẻ hội viên còn hiệu lực (status = ACTIVE), thời hạn của gói PT mua mới sẽ được tự động cộng dồn (gia hạn thêm) vào ngày kết thúc của hợp đồng thẻ hội viên hiện tại. | When a customer purchases a new PT package while an existing membership package is still active (status = ACTIVE), the validity duration of the new package is automatically accumulated and appended to the end date of the current active membership contract. |
| 103 | **BR-103** | Session Auto-Closure | Sau khi Huấn luyện viên gửi yêu cầu xác nhận hoàn thành buổi tập, nếu Học viên không xác nhận và không gửi khiếu nại trong vòng 24 giờ, hệ thống sẽ tự động chuyển buổi tập sang trạng thái 'Hoàn thành' (COMPLETED) và trừ 1 buổi tập trong gói của học viên. | Following a Trainer's completion verification submission, if the Customer neither confirms nor disputes within 24 hours, the system automatically transitions the workout session to 'COMPLETED' status and deducts 1 session from the customer's package balance. |
| 104 | **BR-104** | Reschedule Request Expiration | Yêu cầu đổi lịch tập nếu không được đối phương phản hồi chấp thuận trước thời điểm bắt đầu buổi tập tối thiểu 2 tiếng sẽ tự động hết hạn và bị hủy (EXPIRED); buổi tập giữ nguyên lịch ban đầu. | A pending session reschedule request that is not approved by the counterpart at least 2 hours prior to scheduled session start time automatically expires (EXPIRED); the original session schedule remains in effect. |
