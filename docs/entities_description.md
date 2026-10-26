# Entities Description (Bảng Mô Tả Các Thực Thể)

Bảng mô tả chi tiết toàn bộ **37 thực thể (Entities)** trong hệ thống **OmniGym**, được chuẩn hóa đồng bộ 100% với Sơ đồ Mối quan hệ Thực thể (Peter Chen ERD) và Bản thiết kế Cơ sở Dữ liệu (Physical Database Design).

---

## 1. Entities Description (English Version - Chuẩn báo cáo Capstone / Thesis)

### Entities Description

| # | Entity | Description |
|---|--------|-------------|
| 1 | **Account** | Stores core login credentials and authentication data (email, hashed password, phone number, active status) for all system users across OmniGym. |
| 2 | **Role** | Defines access control roles (ADMIN, STAFF, TRAINER, CUSTOMER) within the system for Role-Based Access Control (RBAC). |
| 3 | **AccountRole** | Associative entity resolving many-to-many relationships between accounts and their assigned system roles. |
| 4 | **Customer** | Domain profile entity for gym members, recording full name, gender, date of birth, address, and unique customer code. |
| 5 | **Trainer** | Domain profile entity for personal trainers (PT), tracking coaching specialization, experience years, average rating, and assigned home branch. |
| 6 | **Staff** | Domain profile entity for receptionists and gym operational staff stationed at designated branches to verify check-ins. |
| 7 | **SystemAdmin** | Domain profile entity for gym system administrators with complete management privileges over the platform. |
| 8 | **Branch** | Physical gym center entity storing location address, operating hours, contact hotline, and branch facilities. |
| 9 | **Facility** | Master catalog entity defining gym amenities and specialized training areas (e.g., Sauna, Boxing Ring, Free Weight Zone). |
| 10 | **BranchFacility** | Associative entity mapping specific equipment and facilities installed at each physical gym branch. |
| 11 | **CheckInLog** | Records member gym entry events, tracking timestamps, verification methods (Azure Face API, QR Code, Manual), and supervising staff. |
| 12 | **UserAssessment** | Captures member fitness intake survey responses, workout goals, training experience level, and relevant medical conditions. |
| 13 | **BodyMetric** | Time-series biometric tracking entity recording weight, height, body fat percentage, muscle mass, and calculated BMI over time. |
| 14 | **CustomerAvailability** | Stores preferred recurring workout time slots (day of week, start/end time) of a customer to optimize PT session scheduling. |
| 15 | **Package** | Commercial service offering catalog, categorized into general gym memberships and 1-on-1 personal training packages. |
| 16 | **Order** | Purchase order record created when a customer buys gym memberships or personal training packages. |
| 17 | **PaymentTransaction** | Financial transaction log via online payment gateways (PayOS, VNPay, Stripe), capturing transaction IDs, amounts, and payment status. |
| 18 | **RefundRequest** | Formal order cancellation and refund claim submitted by a member, approved and processed directly to source payment by Admin. |
| 19 | **CustomerMembership** | Active gym access subscription owned by a customer, tracking valid date range, remaining check-in count, and subscription status. |
| 20 | **CustomerTrainerPackage** | Enrolled personal coaching package tracking total contracted sessions, completed session count, and assigned trainer. |
| 21 | **WorkoutSession** | Individual scheduled 1-on-1 training appointment between customer and trainer, with date/time, branch, attendance, and session status. |
| 22 | **RescheduleRequest** | Formal request submitted by customer or trainer to modify the schedule of an existing workout session. |
| 23 | **SessionFeedback** | Post-workout evaluation recording member qualitative comments, star ratings, and Rate of Perceived Exertion (RPE 1-10). |
| 24 | **BranchReview** | Member ratings and reviews evaluating the quality of facilities, cleanliness, and services at a specific branch. |
| 25 | **TrainerReview** | Member ratings and reviews evaluating the coaching quality, attitude, and professional guidance of a personal trainer. |
| 26 | **WorkoutPlan** | Structured training program designed by a trainer or generated via AI Copilot to achieve specific fitness goals. |
| 27 | **CustomerPlanAssignment** | Associative entity linking a customized workout plan to a specific member with start/end dates and coach instructions. |
| 28 | **WorkoutPlanDay** | Specific training day within a workout plan (e.g., Day 1: Chest & Triceps, Day 2: Back & Biceps). |
| 29 | **WorkoutPlanExercise** | Prescribes exercise details for a workout day, specifying target sets, rep ranges, suggested weights, rest intervals, and granular set-by-set parameters (set_details JSONB). |
| 30 | **Exercise** | Standardized exercise library entity storing exercise names, target muscle groups, required equipment, and video demonstration URLs. |
| 31 | **WorkoutLog** | Summary execution log recorded during a workout session, capturing duration, estimated calorie burn, and general feedback. |
| 32 | **WorkoutSetLog** | Granular set-by-set execution tracking, logging actual weight lifted, actual repetitions completed, RPE, and set completion status. |
| 33 | **PlateauAlert** | Automated performance alert triggered when a member fails to progress in load or volume across multiple consecutive weeks. |
| 34 | **Notification** | System notifications delivered to user accounts (schedule reminders, order status, plateau warnings, check-in updates). |
| 35 | **Conversation** | Bilateral direct messaging chat channel established between a customer and their assigned personal trainer. |
| 36 | **Message** | Individual message unit transmitted within a conversation, containing text content, timestamp, and read receipts. |
| 37 | **AiCopilotLog** | Audit log tracking user interaction prompts and AI responses generated by the OmniGym AI Health Copilot. |

---

## 2. Bảng Mô Tả Thực Thể (Phiên bản Tiếng Việt - Chuẩn báo cáo Đồ án tốt nghiệp)

### Bảng Mô Tả Các Thực Thể

| # | Thực thể (Entity) | Mô tả chi tiết (Description) |
|---|-------------------|------------------------------|
| 1 | **Account** | Lưu trữ thông tin tài khoản đăng nhập và bảo mật (email, mật khẩu đã băm bcrypt, số điện thoại, trạng thái kích hoạt) cho tất cả người dùng trong hệ thống. |
| 2 | **Role** | Định nghĩa các vai trò phân quyền (ADMIN, STAFF, TRAINER, CUSTOMER) để phục vụ cơ chế kiểm soát truy cập phân quyền RBAC. |
| 3 | **AccountRole** | Bảng liên kết trung gian thể hiện quan hệ nhiều - nhiều giữa tài khoản người dùng (Account) và vai trò (Role). |
| 4 | **Customer** | Hồ sơ thông tin cá nhân của học viên/hội viên (họ và tên, giới tính, ngày sinh, địa chỉ và mã hội viên duy nhất CUS-xxxxxx). |
| 5 | **Trainer** | Hồ sơ thông tin huấn luyện viên cá nhân (PT), theo dõi chuyên môn đào tạo, số năm kinh nghiệm, điểm đánh giá trung bình và chi nhánh trực thuộc. |
| 6 | **Staff** | Hồ sơ thông tin nhân viên lễ tân/vận hành chi nhánh, chịu trách nhiệm check-in và hỗ trợ hội viên tại phòng tập. |
| 7 | **SystemAdmin** | Hồ sơ thông tin quản trị viên hệ thống, sở hữu toàn quyền quản lý, cấu hình và phê duyệt các hoạt động của OmniGym. |
| 8 | **Branch** | Chi nhánh phòng tập thực tế, lưu trữ địa chỉ, số điện thoại hotline, khung giờ hoạt động mở/đóng cửa và tiện ích phòng tập. |
| 9 | **Facility** | Danh mục tiện ích cơ sở vật chất chuẩn hóa (ví dụ: Phòng xông hơi, Sàn Boxing, Khu tạ tự do, Hồ bơi bốn mùa). |
| 10 | **BranchFacility** | Bảng liên kết trung gian xác định các tiện ích cụ thể được trang bị tại từng chi nhánh phòng tập. |
| 11 | **CheckInLog** | Nhật ký điểm danh vào phòng tập của hội viên, lưu thời gian, phương thức nhận diện (Azure Face API, mã QR, thủ công) và nhân viên xác nhận. |
| 12 | **UserAssessment** | Ghi nhận khảo sát thể trạng ban đầu của học viên, bao gồm mục tiêu thể hình, mức độ kinh nghiệm tập luyện và bệnh lý nền. |
| 13 | **BodyMetric** | Nhật ký theo dõi các chỉ số sinh trắc học theo thời gian (cân nặng, chiều cao, tỉ lệ % mỡ cơ thể, khối lượng cơ, chỉ số BMI). |
| 14 | **CustomerAvailability** | Lưu trữ các khung giờ rảnh cố định trong tuần của học viên để giúp huấn luyện viên sắp xếp lịch tập chính xác, tránh trùng lặp. |
| 15 | **Package** | Danh mục các gói dịch vụ kinh doanh, bao gồm gói thẻ tập hội viên phòng gym và các gói thuê huấn luyện viên cá nhân kèm 1-1. |
| 16 | **Order** | Đơn hàng mua gói dịch vụ của học viên, theo dõi tổng tiền, trạng thái đơn hàng và thông tin khách hàng. |
| 17 | **PaymentTransaction** | Bản ghi giao dịch tài chính qua cổng thanh toán trực tuyến (PayOS, VNPay, Stripe), lưu mã giao dịch, số tiền và trạng thái thanh toán. |
| 18 | **RefundRequest** | Đơn yêu cầu hủy đơn và hoàn tiền của học viên, được Admin xem xét và xử lý hoàn tiền trực tiếp về tài khoản ban đầu. |
| 19 | **CustomerMembership** | Thẻ hội viên đang sở hữu của học viên, theo dõi thời hạn kích hoạt, ngày hết hạn và số lượt check-in còn lại. |
| 20 | **CustomerTrainerPackage** | Hợp đồng gói tập cùng PT của học viên, quản lý tổng số buổi tập đã mua, số buổi đã hoàn thành và PT phụ trách. |
| 21 | **WorkoutSession** | Lịch buổi tập cụ thể giữa học viên và HLV, lưu thời gian bắt đầu/kết thúc, chi nhánh, trạng thái buổi tập và điểm danh buổi học. |
| 22 | **RescheduleRequest** | Yêu cầu xin đổi lịch buổi tập do học viên hoặc HLV gửi, kèm lý do dời lịch và thời gian đề xuất mới. |
| 23 | **SessionFeedback** | Đánh giá sau buổi tập của học viên, gồm phản hồi chất lượng, điểm sao và chỉ số cảm nhận mệt mỏi RPE (1-10) để PT theo dõi thể lực. |
| 24 | **BranchReview** | Đánh giá và chấm điểm sao của hội viên về cơ sở vật chất, vệ sinh và chất lượng dịch vụ của từng chi nhánh phòng tập. |
| 25 | **TrainerReview** | Đánh giá và nhận xét của học viên về thái độ, kỹ năng sư phạm và độ tận tâm của huấn luyện viên cá nhân. |
| 26 | **WorkoutPlan** | Giáo án tập luyện tổng thể do HLV thiết kế hoặc sinh tự động bởi AI Copilot nhằm đạt được mục tiêu thể hình cụ thể. |
| 27 | **CustomerPlanAssignment** | Bảng phân bổ giáo án tập luyện riêng biệt cho học viên, quản lý thời gian áp dụng và lời dặn dò của HLV. |
| 28 | **WorkoutPlanDay** | Chi tiết phân chia ngày tập trong giáo án (ví dụ: Buổi 1: Ngực - Tay sau, Buổi 2: Lưng - Tay trước, Buổi 3: Chân - Bụng). |
| 29 | **WorkoutPlanExercise** | Chi tiết từng bài tập chỉ định trong ngày, quy định số hiệp (sets), số lần lặp (reps), mức tạ mục tiêu, thời gian nghỉ và cấu hình chi tiết từng hiệp riêng biệt (set_details JSONB hỗ trợ Pyramid / Drop set). |
| 30 | **Exercise** | Thư viện bài tập chuẩn hóa, lưu tên động tác, nhóm cơ tác động, dụng cụ hỗ trợ và đường dẫn video hướng dẫn kỹ thuật chuẩn. |
| 31 | **WorkoutLog** | Nhật ký tổng quan buổi tập thực tế do học viên ghi nhận, bao gồm tổng thời lượng tập, lượng calo tiêu thụ và đánh giá chung. |
| 32 | **WorkoutSetLog** | Dữ liệu chi tiết từng hiệp tập thực tế (mức tạ thực nâng, số lần lặp reps thực tế đạt được, điểm RPE và trạng thái hoàn thành). |
| 33 | **PlateauAlert** | Cảnh báo tự động phát hiện học viên bị chững tạ hoặc không tiến bộ trong nhiều tuần liên tiếp để HLV kịp thời điều chỉnh giáo án. |
| 34 | **Notification** | Thông báo hệ thống gửi đến tài khoản người dùng (lịch tập mới, thay đổi giờ tập, đơn hàng, nhắc nhở tập luyện, cảnh báo thể lực). |
| 35 | **Conversation** | Kênh trò chuyện nhắn tin trực tiếp hai chiều giữa một học viên và huấn luyện viên cá nhân được phân công. |
| 36 | **Message** | Từng tin nhắn văn bản hoặc tệp tin được gửi trong cuộc trò chuyện, kèm mốc thời gian và trạng thái đã đọc. |
| 37 | **AiCopilotLog** | Nhật ký lưu vết các câu hỏi (prompts) và nội dung phản hồi của Trợ lý thông minh AI OmniGym khi hỗ trợ học viên lên thực đơn và bài tập. |
