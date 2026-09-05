# Báo Cáo Đề Xuất Dự Án: Nền Tảng Quản Lý Phòng Gym (OmniGym)

---

## 1. Product Background (Bối Cảnh Sản Phẩm)

### 1.1. Ai sử dụng hệ thống (Who uses it)
Hệ thống OmniGym kết nối và phục vụ 3 nhóm đối tượng người dùng chính:
* **Khách hàng (Học viên - Client):** Người tập gym có nhu cầu cải thiện thể hình, sức khỏe, cần lộ trình bài tập khoa học và huấn luyện viên đồng hành.
* **Huấn luyện viên cá nhân (PT - Personal Trainer):** Người có chuyên môn, chịu trách nhiệm thiết kế bài tập, dinh dưỡng, theo dõi sát sao và lên lịch tập luyện cho học viên.
* **Quản trị viên (Admin - Chủ phòng gym):** Người quản lý kinh doanh, phê duyệt các giao dịch thanh toán, quản lý nhân sự PT, và giám sát vận hành phòng tập.

### 1.2. Họ làm gì trên hệ thống (What they do)
* **Khách hàng:**
  * Chọn mua các gói thành viên và gói tập luyện với PT.
  * Xem lịch tập do PT sắp xếp và chuẩn bị trước buổi tập.
  * Sử dụng **Workout Player** trong khi tập để xem video hướng dẫn động tác chuẩn, chạy bộ đếm thời gian nghỉ tự động.
  * Tự ghi nhận kết quả tập thực tế (số reps, sets, tạ thực tế) để đồng bộ dữ liệu cho PT.
  * Chat trao đổi trực tiếp với PT và nhận tư vấn tự động từ trợ lý ảo AI.
* **Huấn luyện viên (PT):**
  * Chủ động thiết lập lịch tập (ngày, giờ tập) cho học viên phụ trách dựa trên thỏa thuận trực tiếp (không cho học viên tự đặt lịch để tránh xung đột lịch làm việc).
  * Thiết kế giáo án tập luyện và thực đơn dinh dưỡng riêng biệt cho từng học viên.
  * Xem kết quả tập luyện thực tế và theo dõi biểu đồ các chỉ số cơ thể của học viên.
  * Sử dụng **AI Copilot** hỗ trợ sinh giáo án mẫu để rút ngắn thời gian làm việc.
* **Quản trị viên (Admin):**
  * Quản lý thông tin học viên, danh sách PT và phê duyệt ca làm việc.
  * Thiết lập và quản lý các gói dịch vụ thẻ tập, gói PT.
  * Theo dõi thống kê doanh thu, tự động tính toán hoa hồng cho PT dựa trên số ca đã dạy.
  * Kiểm soát quy trình check-in/out của hội viên tại phòng tập thông qua quét mã QR.
  * Phê duyệt yêu cầu hoàn tiền (Refund) và thực hiện trả tiền trực tiếp cho khách hàng.

### 1.3. Hệ thống giải quyết được vấn đề gì (What it solves)
* **Giải quyết vấn đề quản lý giáo án thủ công:** Thay thế hoàn toàn việc gửi bài tập qua tin nhắn Zalo, ghi chép sổ tay hay Excel rời rạc. Dữ liệu tập luyện được hệ thống hóa, lưu trữ tập trung và trực quan hóa qua biểu đồ tiến trình dài hạn.
* **Giải quyết xung đột lịch tập:** Giao quyền chủ động xếp lịch hoàn toàn cho PT. Điều này giúp PT kiểm soát tối ưu quỹ thời gian làm việc, tránh tình trạng bị học viên đặt trùng giờ, đồng thời thúc đẩy tính kỷ luật đi tập đều đặn của học viên.
* **Giải quyết bài toán tập sai tư thế khi tự tập:** Nhờ camera AI (AI Form Corrector) phân tích khớp xương thời gian thực, học viên có thể tự tập đúng kỹ thuật tại nhà hoặc khi không có PT đứng cạnh, hạn chế tối đa nguy cơ chấn thương.
* **Giải quyết sự bất tiện trong hoàn trả tài chính:** Hệ thống xử lý hoàn trả tiền trực tiếp về tài khoản ngân hàng hoặc ví thanh toán ban đầu của khách hàng, loại bỏ cơ chế "ví ảo" trung gian gây phiền hà cho người dùng.

---

## 2. Existing System Analysis (Phân Tích Hệ Thống Hiện Tại)

Dưới đây là phần khảo sát và phân tích chi tiết về 4 hệ thống quản lý phòng gym hiện trạng phổ biến trên thị trường quốc tế và Việt Nam, làm cơ sở thực tiễn để thiết kế nền tảng OmniGym.

### 2.1. GymMaster
GymMaster là một nền tảng quản lý phòng gym dựa trên đám mây, được thiết kế cho các câu lạc bộ thể hình, phòng tập gym và trung tâm chăm sóc sức khỏe. Hệ thống cung cấp giải pháp toàn diện bao gồm quản lý thành viên, xếp lịch học, thanh toán, kiểm soát ra vào, POS, tự động hóa tiếp thị và ứng dụng di động. Hệ thống này phù hợp cho các doanh nghiệp quy mô vừa và lớn cần quản lý vận hành chuyên sâu hàng ngày.

* **Đối tượng sử dụng (Actors):**
  * *Chủ phòng gym/Quản trị viên (Gym Owners/Admins):* Quản lý chi nhánh, gói thành viên, thanh toán, báo cáo doanh thu và cấu hình hệ thống.
  * *Nhân viên lễ tân (Front-desk Staff):* Hỗ trợ đăng ký thẻ hội viên mới, quét mã check-in, đặt lịch và thực hiện thanh toán tại quầy.
  * *Hội viên (Members):* Đăng ký thẻ, đặt lịch lớp học/giờ tập PT, thanh toán hóa đơn và quản lý hồ sơ qua ứng dụng di động.
  * *Huấn luyện viên (Trainers):* Quản lý lịch dạy cá nhân, ca hẹn tập với học viên.
  * *Nhân viên kinh doanh/Tiếp thị (Sales/Marketing Staff):* Quản lý leads khách hàng tiềm năng và chạy các chiến dịch tự động hóa.
* **Chức năng cốt lõi (Key Functionalities):**
  * *Quản lý thẻ thành viên:* Tạo mới, gia hạn, tạm khóa thẻ và theo dõi thời hạn thẻ.
  * *Đặt lịch trực tuyến:* Đăng ký lớp GroupX hoặc đặt lịch dạy của PT.
  * *POS & Hóa đơn:* Hỗ trợ thanh toán các gói tập và sản phẩm đi kèm.
  * *Kiểm soát ra vào (Access Control):* Tích hợp cổng từ quét thẻ, nhận diện vân tay để vào cửa tự động.
  * *Tự động hóa:* Tự động gửi email/SMS nhắc nhở lịch tập, hóa đơn gia hạn.
* **Ưu điểm (Strengths):**
  * Tính năng vô cùng toàn diện và đa dạng.
  * Khả năng tích hợp phần cứng kiểm soát ra vào 24/7 tốt.
  * Tự động hóa nhiều tác vụ lặp đi lặp lại giúp giảm tải cho lễ tân.
* **Nhược điểm (Weaknesses):**
  * Độ phức tạp cực kỳ cao, giao diện khó sử dụng đối với người mới bắt đầu.
  * Chi phí bản quyền đắt đỏ, không phù hợp với các phòng gym nhỏ lẻ.
  * Thiếu khả năng tích hợp linh hoạt với các phương thức thanh toán và ví điện tử nội địa của Việt Nam.
* **Kết luận:** GymMaster là một nguồn tham khảo tốt về cấu trúc quản trị đa chi nhánh và kiểm soát vào/ra. Tuy nhiên, đối với hệ thống OmniGym, cần hướng đến một giải pháp tinh gọn hơn, chi phí tối ưu hơn và tích hợp sâu sắc các cổng thanh toán nội địa.

### 2.2. WodGuru
WodGuru là một nền tảng quản lý phòng tập gym tập trung cao độ vào sự đơn giản, tự động hóa và tối giản hóa các tính năng thừa. Hệ thống này được thiết kế chuyên biệt cho mô hình CrossFit box, boutique fitness studio, võ đường và các câu lạc bộ thể hình độc lập.

* **Đối tượng sử dụng (Actors):** Chủ phòng gym/Box, Huấn luyện viên (Coach), Hội viên (Member), và Lễ tân (có thể vận hành trực tiếp hoặc quản lý từ xa).
* **Chức năng cốt lõi (Key Functionalities):**
  * Quản lý lịch học nhóm CrossFit trực quan.
  * Đặt lớp học, đăng ký thiết bị hoặc khung giờ tập mở (open gym).
  * Đồng bộ lịch dạy và lịch tập trực tiếp với Google Calendar của PT.
  * Tích hợp POS bán hàng và thanh toán định kỳ tự động.
* **Ưu điểm (Strengths):**
  * Giao diện tinh gọn, tốc độ xử lý nhanh và dễ tiếp cận.
  * Giảm tối đa chi phí nhân viên lễ tân nhờ ứng dụng tự vận hành hầu hết tác vụ đăng ký và check-in.
  * Chính sách giá rất tốt và minh bạch (miễn phí cho dưới 10 hội viên, sau đó tính phí 1$/hội viên/tháng, tối đa 149$).
* **Nhược điểm (Weaknesses):**
  * Module báo cáo tài chính và thống kê hiệu suất còn thô sơ.
  * Thiết kế tập trung quá sâu vào mô hình CrossFit, không phù hợp cho mô hình phòng tập truyền thống cần quản lý PT 1-1 chuyên sâu.
  * Tài liệu hướng dẫn công khai còn hạn chế.
* **Kết luận:** WodGuru là ví dụ điển hình về việc xây dựng hệ thống quản lý tinh gọn, tiết kiệm chi phí và tập trung vào tự động hóa vận hành lớp học. OmniGym có thể học hỏi triết lý đơn giản hóa quy trình đăng ký hội viên từ WodGuru.

### 2.3. CITIGYM
CITIGYM là một trong những chuỗi hệ thống phòng tập và chăm sóc sức khỏe hàng đầu tại Việt Nam. Nền tảng website và ứng dụng của CITIGYM phục vụ vận hành chuỗi đa chi nhánh lớn, đồng bộ hóa trải nghiệm tập luyện của khách hàng từ đặt lớp GroupX, Yoga đến quản lý thẻ tập.

* **Đối tượng sử dụng (Actors):** Quản trị viên hệ thống, Quản lý chi nhánh, Nhân viên lễ tân tại quầy, Hội viên và Huấn luyện viên cá nhân (PT).
* **Chức năng cốt lõi (Key Functionalities):**
  * *Đăng ký gói tập trực tuyến:* Chọn gói thẻ thành viên và gửi yêu cầu tư vấn.
  * *Quản lý thông tin thẻ:* Xem chi tiết hạn thẻ tập, loại thẻ và lịch sử gia hạn.
  * *Đặt lịch lớp học nhóm:* Duyệt danh sách lớp GroupX/Yoga sắp diễn ra và đặt chỗ trước.
  * *Thông tin chi nhánh:* Xem cơ sở vật chất, vị trí, giờ mở cửa từng chi nhánh.
  * *Check-in vào cửa:* Quét mã QR code trên điện thoại để xác thực thành viên khi đến phòng tập.
* **Ưu điểm (Strengths):**
  * Quản lý thẻ tập và phân quyền truy cập đa chi nhánh cực kỳ chuyên nghiệp.
  * Giao diện hiện đại, tối ưu hóa tốt cho hành vi của người tập gym tại thị trường Việt Nam.
  * Tự động hóa quy trình check-in ra/vào giúp phòng tập vận hành trơn tru vào giờ cao điểm.
* **Nhược điểm (Weaknesses):**
  * **Chưa hỗ trợ chọn và đặt lịch PT trực tuyến:** Học viên mua gói PT vẫn phải làm việc thủ công với PT để xếp ca tập.
  * **Tiến độ tập luyện bị cô lập:** Hệ thống không có chức năng thiết kế giáo án bài tập chi tiết cho từng cá nhân, không hỗ trợ theo dõi sự thay đổi của các chỉ số cơ thể (InBody) trực tiếp trên app.
  * Quy trình đăng ký ban đầu vẫn yêu cầu nhân viên gọi điện tư vấn xác nhận thủ công, chưa thể tự động thanh toán 100% online.
* **Kết luận:** Mô hình đa chi nhánh và hệ thống thẻ hội viên của CITIGYM là bài học thực tiễn giá trị cho thị trường Việt Nam. OmniGym sẽ áp dụng các thế mạnh này, đồng thời khắc phục các hạn chế bằng cách tích hợp chức năng cho PT chủ động lên lịch tập trực tiếp trên hệ thống và xây dựng công cụ quản lý giáo án tập luyện chuyên sâu.

### 2.4. PushPress
PushPress là nền tảng quản lý phòng tập hiện đại được xây dựng cho các doanh nghiệp thể hình độc lập (CrossFit, võ thuật, studio nhỏ). Điểm đặc biệt của PushPress là sự xuất hiện của các module hỗ trợ theo dõi tiến trình tập và trợ lý AI thông minh.

* **Đối tượng sử dụng (Actors):** Chủ phòng gym, Nhân viên lễ tân, Hội viên, Huấn luyện viên (Coach/Trainer), và Nhân viên kinh doanh.
* **Chức năng cốt lõi (Key Functionalities):**
  * *Thanh toán tự động:* Tích hợp sâu với Stripe xử lý hóa đơn định kỳ.
  * *Member Retention:* Hệ thống nhắn tin SMS hai chiều tự động chăm sóc và khảo sát ý kiến hội viên.
  * *Workout Tracking (Add-on Train):* Cho phép hội viên ghi nhật ký tập luyện và chia sẻ thành tích.
  * *AI Assistant:* Hỗ trợ PT lên khung giáo án mẫu và hỗ trợ chăm sóc khách hàng tự động.
* **Ưu điểm (Strengths):**
  * Tập trung tốt vào các phòng gym độc lập, tránh sự cồng kềnh dư thừa tính năng.
  * Giao diện ứng dụng di động hiện đại, kết nối cộng đồng người tập tốt.
  * Uy tín cao, được đánh giá 4.8/5 trên các trang xếp hạng công nghệ lớn.
* **Nhược điểm (Weaknesses):**
  * **Chi phí add-on lớn:** Module CRM (Grow) và module ghi nhật ký bài tập (Train) là các tiện ích trả phí riêng biệt.
  * Phụ thuộc độc quyền vào cổng thanh toán Stripe (khó tiếp cận tại Việt Nam).
* **Kết luận:** PushPress cung cấp mô hình Workout Tracking và ứng dụng trợ lý AI rất đáng học hỏi để đưa vào OmniGym. Tuy nhiên, OmniGym sẽ tích hợp sẵn các tính năng này trong một nền tảng duy nhất mà không yêu cầu mua thêm add-on, đồng thời sử dụng PayOS để phù hợp với thanh toán nội địa.

---

### 2.5. So Sánh và Đánh Giá Tổng Quan (Comparison Table)

Dưới đây là bảng so sánh tổng hợp hiện trạng giữa phương pháp truyền thống, các phần mềm quản lý gym hiện có và giải pháp OmniGym:

| Tiêu chí so sánh | Quản lý thủ công (Zalo/Excel/Sổ tay) | Phần mềm Gym hiện có (GymMaster, CITIGYM...) | Giải pháp OmniGym |
| :--- | :--- | :--- | :--- |
| **Xếp lịch tập PT** | Dễ quên lịch, dễ trùng ca, học viên tự đặt lịch lộn xộn. | Hỗ trợ đặt lịch lớp học nhóm; gói PT vẫn phải thỏa thuận thủ công bên ngoài hoặc học viên đặt lịch bị động. | **PT chủ động xếp lịch tập** lên lịch biểu của học viên sau khi thỏa thuận, tránh trùng ca. |
| **Quản lý & Thiết kế giáo án** | Soạn giáo án thủ công mất thời gian; học viên khó theo dõi lại lộ trình cũ. | Hầu như không hỗ trợ thiết kế giáo án tập luyện chi tiết cho từng cá nhân. | **Hệ thống tạo giáo án chuyên sâu**, hỗ trợ kéo thả bài tập và thư viện video chuẩn. |
| **Đồng bộ kết quả tập luyện** | Không đồng bộ, PT khó biết học viên tập thực tế thế nào nếu không đứng kèm. | Không có tính năng ghi nhận số reps, sets, mức tạ thực tế. | **Workout Player** cho phép học viên ghi log tập thời gian thực, tự động gửi dữ liệu cho PT. |
| **Ứng dụng công nghệ AI** | Không hỗ trợ. | Hầu như không hỗ trợ (hoặc dạng add-on đắt đỏ như PushPress). | Tích hợp sẵn **AI Copilot gợi ý giáo án, AI Form Corrector sửa tư thế** qua camera và cảnh báo chững tạ. |
| **Quy trình hoàn tiền (Refund)** | Thương lượng thủ công, dễ phát sinh tranh chấp. | Hoàn trả tiền vào tài khoản tích lũy (ví ảo) trên ứng dụng, khó rút tiền mặt. | **Xử lý trả thẳng** về tài khoản thanh toán ban đầu của khách hàng (PayOS API). |

---

## 3. Scope of the Platform (Phạm Vi Nền Tảng)

Dự án được định vị xây dựng dưới dạng một **Platform (Nền tảng kết nối đa bên)** thay vì một phần mềm quản lý nội bộ thông thường. Quy mô nền tảng bao gồm:
* **Giao diện đa nền tảng (Cross-platform UI):**
  * **Ứng dụng di động (Mobile App):** Tối ưu hóa trải nghiệm cho Khách hàng và PT, thuận tiện cho việc mang theo tập luyện tại phòng gym, check-in QR Code, xem Workout Player và chat trực tiếp.
  * **Trang Dashboard trên Web (Web Portal):** Dành cho Admin và PT sử dụng trên máy tính để quản trị dữ liệu quy mô lớn, thiết kế giáo án nhanh và xem các báo cáo doanh thu chi tiết.
* **Khả năng tích hợp mở rộng (Extensibility):** Nền tảng được xây dựng sẵn cấu trúc API để trong tương lai dễ dàng kết nối với các thiết bị phần cứng kiểm soát ra vào tại phòng tập (Turnstile gate) hoặc các thiết bị đeo thông minh (Smartwatch) theo dõi nhịp tim.

---

## 4. Project Objectives (Mục Tiêu Dự Án)

Mục tiêu của dự án OmniGym là xây dựng một nền tảng quản lý phòng tập thông minh kết nối ba bên (Khách hàng, Huấn luyện viên cá nhân PT và Quản trị viên), nhằm số hóa toàn diện quy trình vận hành và nâng cao trải nghiệm tập luyện. Hệ thống tập trung tối ưu hóa hoạt động huấn luyện 1-1 bằng cách giao quyền chủ động xếp lịch ca tập cho PT, đồng thời cung cấp công cụ Workout Player trực quan giúp học viên tự ghi nhật ký tập luyện và đếm giờ nghỉ tự động. Đặc biệt, dự án hướng tới việc ứng dụng công nghệ AI để hỗ trợ chỉnh sửa tư thế tập luyện cơ bản, đề xuất thực đơn dinh dưỡng cá nhân hóa dưới sự kiểm duyệt của PT, và tích hợp cổng thanh toán PayOS giúp tự động hóa giao dịch thanh toán VietQR cũng như xử lý hoàn tiền trực tiếp nhanh chóng.

---

## 5. Software Vision (Tầm Nhìn Phần Mềm)

### 5.1. End-to-End User Flow (Quy Trình Hoạt Động Từ Đầu Đến Cuối)

Tầm nhìn của OmniGym được thể hiện qua hành trình trải nghiệm xuyên suốt của người dùng từ lúc bắt đầu cho đến khi hoàn thành chương trình tập luyện:

```mermaid
flowchart TD
    A[Khách hàng đăng ký tài khoản] --> B[Mua gói thẻ thành viên & Gói tập PT]
    B --> C[Khách hàng tìm & Chọn PT phù hợp]
    C --> D[Hệ thống ghép cặp Khách hàng - PT]
    D --> E[PT liên hệ & chủ động xếp lịch tập lên lịch biểu học viên]
    E --> F[PT thiết kế lộ trình tập & thực đơn dinh dưỡng riêng biệt]
    F --> G[Học viên đến phòng quét QR check-in & mở Workout Player tập luyện]
    G --> H[Học viên tập luyện, dùng AI Form Corrector chỉnh tư thế]
    H --> I[Học viên ghi nhận kết quả tập thực tế sau mỗi set]
    I --> J[Hệ thống đồng bộ kết quả tập về Dashboard của PT]
    J --> K[PT theo dõi tiến độ, điều chỉnh giáo án tuần tiếp theo]
    K --> L[Hoàn thành khóa học - Hệ thống gợi ý gia hạn hoặc hoàn tiền nếu còn dư buổi]
```

1. **Khởi đầu (Onboarding & Match):** Khách hàng tạo tài khoản, mua gói PT. Khách hàng xem danh sách PT, chọn huấn luyện viên mong muốn. Hệ thống kích hoạt trạng thái ghép cặp.
2. **Lên kế hoạch (Plan & Schedule):** PT liên hệ với học viên để đánh giá thể trạng. PT **chủ động thiết lập lịch tập** cố định hoặc linh hoạt cho học viên. Sau đó, PT soạn giáo án tập luyện cá nhân hóa (sử dụng AI Copilot hỗ trợ lên khung).
3. **Thực thi tập luyện (Active Workout):** Đến buổi tập, học viên quét QR check-in vào phòng. Học viên mở Workout Player tập luyện theo chỉ dẫn trực quan, có âm thanh hướng dẫn tư thế từ AI Form Corrector và đồng hồ bấm giờ nghỉ tự động. Học viên nhập số reps/sets thực tế đạt được.
4. **Theo dõi & Tối ưu (Feedback & Progress):** Dữ liệu tập luyện được gửi ngay về tài khoản PT. PT đánh giá tiến trình, điều chỉnh giáo án tuần sau cho phù hợp hơn.
5. **Kết thúc & Gia hạn (Renewal & Close):** Khi gói tập kết thúc, hệ thống gửi báo cáo tổng kết thay đổi chỉ số cơ thể. PT đề xuất lộ trình mới, gợi ý khách hàng gia hạn gói tập.

### 5.2. Limitations & Exclusions (Hạn Chế & Phạm Vi Loại Trừ)

Để đảm bảo tính khả thi trong việc hoàn thành đồ án tốt nghiệp và tập trung tối đa nguồn lực vào việc tối ưu hóa giáo án tập luyện và tích hợp AI, hệ thống OmniGym thiết lập các giới hạn và phạm vi loại trừ cụ thể sau khi so sánh với các nền tảng thương mại lớn (như GymMaster, PushPress):

1. **Không tích hợp phần cứng ra vào:** Không kết nối khóa từ RFID, cổng xoay vật lý hay máy quét vân tay tại cửa phòng tập.
2. **Giới hạn AI chỉnh tư thế:** Độ chính xác phụ thuộc hoàn toàn vào camera đơn, góc quay, khoảng cách và ánh sáng thiết bị di động.
3. **Không quản lý lớp học nhóm:** Không xếp lịch lớp học nhóm lớn (Yoga, GroupX), quản lý sĩ số tối đa hay hàng đợi đăng ký.
4. **Hạn chế dữ liệu dinh dưỡng:** Thiếu cơ sở dữ liệu món ăn chi tiết toàn cầu, loại trừ tính năng quét mã vạch (barcode) và tự động đặt đồ ăn.
5. **Không thanh toán quốc tế & CRM:** Không tích hợp cổng thanh toán quốc tế (Stripe, PayPal) và loại trừ các tính năng tiếp thị tự động gửi email/SMS.

---

## 6. Refund Management (Quy Trình Hoàn Tiền Trả Thẳng)

Để bảo vệ quyền lợi người tiêu dùng và tăng tính minh bạch tài chính của nền tảng, OmniGym áp dụng quy trình **Hoàn tiền trả thẳng (Direct Refund)** không qua ví điện tử ảo:

```mermaid
sequenceDiagram
    autonumber
    actor KH as Khách hàng
    actor Admin as Quản trị viên
    participant Gate as Cổng thanh toán (Momo/ZaloPay/Bank)

    KH->>Admin: Gửi yêu cầu hoàn tiền (còn dư buổi tập PT hoặc sự cố dịch vụ)
    Admin->>Admin: Xác thực số buổi chưa tập & lý do hoàn trả
    Admin->>Gate: Thực hiện lệnh hoàn trả tiền trực tiếp (Direct Refund API)
    Gate->>KH: Hoàn tiền thẳng về tài khoản ngân hàng/ví điện tử gốc của Khách hàng
    Admin->>KH: Gửi thông báo xác nhận hoàn tất giao dịch và đóng gói tập
```

* **Nguyên tắc trả thẳng:** Khi học viên có nhu cầu hoàn trả tiền cho số buổi tập PT chưa sử dụng (do lý do chính đáng và được Admin phê duyệt), tiền sẽ được lệnh API gửi yêu cầu hoàn trả về cổng thanh toán tích hợp ban đầu.
* **Thời gian xử lý:** Tiền sẽ được cộng trực tiếp vào tài khoản ngân hàng hoặc ví điện tử (Momo, ZaloPay) ban đầu của khách hàng trong vòng 1-3 ngày làm việc (tùy thuộc đơn vị liên kết thanh toán), không phát sinh bất kỳ ví ảo trung gian nào của OmniGym.
