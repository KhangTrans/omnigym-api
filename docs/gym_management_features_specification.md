# Đặc Tả Tính Năng Chi Tiết Hệ Thống Quản Lý Phòng Gym (OmniGym)

Tài liệu này đặc tả chi tiết 28 tính năng của hệ thống OmniGym theo định dạng chuẩn hóa **FE-XX: Tên tính năng: Ai sử dụng và làm cái gì trên chức năng này**.

---

## 1. Nhóm Tính Năng: Quản lý Người dùng & Phân quyền (User & Role Management)

* **FE-01: Authentication & Profile Management (Xác thực & Quản lý Hồ sơ)**
  * **Ai sử dụng:** Admin, Staff, Trainer (PT), Customer.
  * **Làm cái gì:** Đăng nhập, đăng ký tài khoản (dành cho Customer), khôi phục mật khẩu qua mã OTP gửi về Email, đổi mật khẩu và cập nhật thông tin cá nhân (Ảnh đại diện, số điện thoại, ngày sinh, chiều cao, cân nặng). Token bảo mật RSA JWT được sử dụng để xác thực và phân quyền truy cập.
* **FE-02: Initial Assessment Quiz (Khảo sát Khởi động)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Nhập thông tin thể trạng đầu vào bao gồm: Chiều cao, cân nặng, tỷ lệ mỡ (% Body Fat / InBody), mục tiêu tập luyện chính (Tăng cơ, Giảm mỡ, Tăng sức mạnh) và đăng ký số buổi tập/tuần, các ngày rảnh và khoảng giờ tập mong muốn.
* **FE-03: Body Tracker (Theo dõi Chỉ số Cơ thể)**
  * **Ai sử dụng:** Customer, Trainer.
  * **Làm cái gì:** Customer cập nhật chỉ số cân nặng, InBody định kỳ. Hệ thống lưu trữ lịch sử và vẽ biểu đồ trực quan về sự biến động của các chỉ số cơ thể theo thời gian để cả học viên và PT cùng theo dõi sát sao.

---

## 2. Nhóm Tính Năng: Quản lý Chi nhánh & Tiện ích (Branch & Facility Management)

* **FE-04: Branch & Facility Admin Panel (Quản lý Chi nhánh & Tiện ích)**
  * **Ai sử dụng:** Admin.
  * **Làm cái gì:** Quản lý danh sách chi nhánh (Tên, địa chỉ, hotline, giờ mở cửa, hình ảnh), thiết lập danh sách tiện ích của phòng tập (sauna, bể bơi, khu vực boxing) và gán huấn luyện viên (PT) cố định làm việc tại từng chi nhánh qua Branch_ID.
* **FE-05: Branch Evaluation (Đánh giá Chi nhánh)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Gửi đánh giá số sao (Rating) kèm theo nhận xét, góp ý (Comments) về chất lượng dịch vụ, cơ sở vật chất và vệ sinh của chi nhánh phòng tập cụ thể mà mình đã trải nghiệm.

---

## 3. Nhóm Tính Năng: Bán Gói tập & QR Check-in (Membership & Package Sales)

* **FE-06: Membership & PT Package Catalog (Mua Gói thẻ & Gói tập PT)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Khách hàng xem danh mục và đăng ký mua thẻ hội viên (MembershipPackage - thời hạn 1, 3, 6, 12 tháng để vào phòng tự do) hoặc các gói tập huấn luyện viên cá nhân 1-1 (TrainerPackage - gói 12, 24, 36 buổi tập).
* **FE-07: PayOS Electronic Payment Integration (Thanh toán Điện tử PayOS)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Khi bấm mua gói, hệ thống gọi API cổng thanh toán PayOS để tạo mã VietQR động có sẵn số tiền cần thanh toán. Khách hàng thực hiện quét mã QR trên ứng dụng ngân hàng để chuyển khoản thanh toán trực tuyến.
* **FE-08: QR Code Check-in System (Check-in Hội viên tại quầy)**
  * **Ai sử dụng:** Customer, Staff (Lễ tân).
  * **Làm cái gì:** Sau khi mua gói thẻ tập thành công, Customer xuất trình mã QR động tự động sinh ra trên Mobile App. Staff tại quầy lễ tân chi nhánh dùng ứng dụng chuyên dụng quét mã QR này để xác thực thẻ tập và ghi nhận lịch sử vào/ra phòng tập tự động.

---

## 4. Nhóm Tính Năng: Sắp xếp Lịch tập & Quản lý Đổi lịch với PT (PT-Driven Scheduling & Reschedule Management)

* **FE-09: Preferred Time Window Registration (Đăng ký Khung giờ Ưu tiên)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Đăng ký số buổi tập mong muốn trong tuần và chọn các khung giờ rảnh cố định (Ví dụ: Thứ 2-4-6, từ 18:00 - 20:00) làm dữ liệu đầu vào để PT sắp xếp lịch.
* **FE-10: PT Weekly Schedule Builder (Công cụ PT xếp lịch tập tuần/định kỳ)**
  * **Ai sử dụng:** Trainer (PT).
  * **Làm cái gì:** PT truy cập xem khung giờ rảnh của học viên phụ trách và bấm tạo lịch lặp lại hàng tuần cho toàn bộ gói tập của học viên đó. Hệ thống tự động phân bổ các buổi tập vào Calendar của cả học viên và PT.
* **FE-11: Weekly Schedule Auto-Confirmation (Xác nhận Lịch tập Tuần Mới)**
  * **Ai sử dụng:** Customer, Hệ thống.
  * **Làm cái gì:** Hệ thống tự động gửi thông báo lịch tập dự kiến của tuần tiếp theo cho Customer vào ngày Chủ Nhật hàng tuần. Nếu Customer không có phản hồi đổi lịch, lịch tập này sẽ được hệ thống mặc định chốt và áp dụng.
* **FE-12: Reschedule Request Submission (Gửi Yêu cầu Đổi lịch)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Trường hợp bận đột xuất, Customer chọn buổi tập cụ thể trên app, bấm "Yêu cầu đổi buổi" (tối thiểu trước giờ tập 2-4 tiếng), nhập đề xuất ngày/giờ mới cùng lý do và gửi cho PT duyệt.
* **FE-13: PT Reschedule Approval & Adjustment (PT phê duyệt đổi lịch)**
  * **Ai sử dụng:** Trainer (PT).
  * **Làm cái gì:** Nhận thông báo yêu cầu đổi lịch của học viên, đối chiếu với lịch làm việc cá nhân tại chi nhánh và bấm Phê duyệt để hệ thống tự động cập nhật lịch tập mới.

---

## 5. Nhóm Tính Năng: Thư viện Bài tập & Công cụ Tạo Giáo án (Exercise Library & Plan Builder)

* **FE-14: Standard Exercise Library (Thư viện Bài tập Chuẩn hóa)**
  * **Ai sử dụng:** Admin, Trainer (PT).
  * **Làm cái gì:** Admin/Trainer quản lý kho bài tập dùng chung gồm tên bài tập, nhóm cơ tác động chính/phụ, loại thiết bị sử dụng (tạ đơn, tạ đòn, máy chuyên dụng) và đính kèm video/GIF mô tả động tác chuẩn form kỹ thuật.
* **FE-15: Workout Plan Builder (Công cụ Thiết kế Giáo án cá nhân hóa)**
  * **Ai sử dụng:** Trainer (PT).
  * **Làm cái gì:** PT thiết kế lộ trình tập luyện từ 4-12 tuần cho học viên, cấu trúc hóa giáo án tập (Push/Pull/Legs, Upper/Lower...), thiết lập số sets, reps mục tiêu, thời gian nghỉ (Rest Time) và mức tạ target cho từng bài tập.
* **FE-16: Auto-Assign Starter Plan (Tự động Gán giáo án mẫu)**
  * **Ai sử dụng:** Trainer (PT).
  * **Làm cái gì:** Trainer xem kết quả khảo sát đầu vào (Assessment Quiz) của các Customer chỉ mua thẻ hội viên tự tập và lựa chọn duyệt/gán một giáo án mẫu phù hợp (Starter Plan) từ thư viện hệ thống cho khách hàng để hỗ trợ họ định hình lộ trình tập luyện cơ bản ban đầu.
* **FE-17: New Student Intake Card (Thẻ Tiếp nhận Học viên Mới)**
  * **Ai sử dụng:** Trainer (PT), Hệ thống.
  * **Làm cái gì:** Ngay sau khi Customer thanh toán thành công gói tập PT 1-1, hệ thống tự động tạo và gửi "Thẻ Tiếp nhận" hiển thị đầy đủ thông số thể trạng và lịch rảnh của học viên mới tới PT được phân công phụ trách.

---

## 6. Nhóm Tính Năng: Chế độ Tập Realtime & Ghi nhận Nhật ký (Live Workout Execution & Logging)

* **FE-18: Live Workout Mode (Chế độ Tập luyện Trực tiếp)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Mở giao diện buổi tập của ngày hôm đó theo giáo án đã gán để bắt đầu tập luyện trực tiếp tại phòng gym, hiển thị danh sách bài tập cần thực hiện tuần tự.
* **FE-19: Auto Rest Timer (Đồng hồ Nghỉ Tự động)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Hệ thống kích hoạt đồng hồ đếm ngược thời gian nghỉ quy định giữa các sets ngay khi Customer nhấn hoàn thành một set tập để hướng dẫn thời gian hồi phục thể lực chuẩn khoa học.
* **FE-20: Workout Logging (Ghi Nhật ký Tập luyện)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Nhập số reps và mức tạ (kg) thực tế hoàn thành sau mỗi set tập. Giao diện tự động thu nhỏ video hướng dẫn khi tập 1-1 để tập trung tối đa vào bảng nhập tạ.
* **FE-21: Session Rating & Form Video Upload (Đánh giá Buổi tập & Tải video tư thế)**
  * **Ai sử dụng:** Customer.
  * **Làm cái gì:** Đánh giá mức độ mệt mỏi của buổi tập bằng chỉ số RPE (1-10) và tải video tự quay lại động tác tập của mình lên hệ thống để PT kiểm tra kỹ thuật.
* **FE-22: Session Completion Verification (Xác nhận Hoàn thành Buổi tập)**
  * **Ai sử dụng:** Customer, Trainer (PT).
  * **Làm cái gì:** Cả học viên và PT xác nhận đã hoàn thành buổi tập để hệ thống ghi nhận tiến độ vào giáo án và tự động trừ đi 1 buổi trong gói tập PT đã mua.

---

## 7. Nhóm Tính Năng: Phân tích Dữ liệu & Cảnh báo Chững tạ (Plateau Detection & Analytics Engine)

* **FE-23: Progress Dashboard (Biểu đồ Tiến độ tập luyện)**
  * **Ai sử dụng:** Customer, Trainer.
  * **Làm cái gì:** Theo dõi chỉ số phát triển sức mạnh thông qua biểu đồ tự động tính toán tổng khối lượng tạ tích lũy (Total Volume) và chỉ số sức mạnh ước tính 1RM (1-Rep Max) theo thời gian.
* **FE-24: Plan Effectiveness Score (Chấm điểm Hiệu quả Giáo án)**
  * **Ai sử dụng:** Trainer, Customer.
  * **Làm cái gì:** Xem điểm số hiệu quả giáo án (0-100%) được chấm tự động dựa trên: Tỷ lệ chuyên cần (Adherence Rate), tốc độ tăng volume tạ và các biến chuyển thực tế của chỉ số cơ thể học viên.
* **FE-25: Plateau Alert System (Phát Cảnh báo Chững tạ)**
  * **Ai sử dụng:** Hệ thống, Trainer (PT).
  * **Làm cái gì:** Thuật toán hệ thống tự động quét dữ liệu tập luyện hàng tuần. Nếu học viên đi tập đều (>85%), chỉ số mỏi RPE cao (8-10) nhưng chỉ số Volume/1RM không tăng trong 3 tuần liên tiếp, hệ thống gửi cảnh báo chững tạ tới PT.
* **FE-26: Quick Adjust Plan Panel (Điều chỉnh Nhanh Giáo án)**
  * **Ai sử dụng:** Trainer (PT).
  * **Làm cái gì:** Sử dụng các công cụ tinh chỉnh giáo án nhanh ngay khi nhận được cảnh báo chững tạ (thêm tuần tập nhẹ Deload, thay đổi bài tập tương đương hoặc tăng/giảm Volume) để giúp học viên vượt ngưỡng chững.

---

## 8. Nhóm Tính Năng: Thông báo Đẩy & Tích hợp (Push Notification & Webhooks)

* **FE-27: FCM Push Notifications (Hệ thống Thông báo Đẩy)**
  * **Ai sử dụng:** Hệ thống, Customer, Trainer, Staff.
  * **Làm cái gì:** Hệ thống gửi thông báo tức thì (Push Notification) qua Firebase Cloud Messaging đến thiết bị di động/trình duyệt của người dùng khi phát sinh sự kiện: Lịch tập tuần mới, nhắc lịch tập trước 1 tiếng, yêu cầu đổi lịch, học viên mới, phát cảnh báo chững tạ.
* **FE-28: PayOS Webhook Processing (Xử lý Webhook Thanh toán tự động)**
  * **Ai sử dụng:** Hệ thống.
  * **Làm cái gì:** Tự động lắng nghe tín hiệu Webhook từ cổng thanh toán PayOS gửi về khi giao dịch chuyển khoản thành công để cập nhật trạng thái hóa đơn và kích hoạt quyền lợi tập luyện cho Customer ngay lập tức (24/7).
